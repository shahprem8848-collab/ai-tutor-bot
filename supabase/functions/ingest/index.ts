import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encode } from "https://esm.sh/gpt-tokenizer@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const OPENAI_KEY = Deno.env.get("OPENAI_API_KEY")!;

function chunkText(text: string, chunkSize = 500, overlap = 50): string[] {
  const tokens = encode(text);
  const chunks: string[] = [];
  let start = 0;
  while (start < tokens.length) {
    const end = Math.min(start + chunkSize, tokens.length);
    // gpt-tokenizer doesn't decode a slice directly here, so we approximate
    // by re-splitting the raw text proportionally. In production, swap in
    // a decode(tokens.slice(start,end)) call if your tokenizer supports it.
    const ratio = tokens.length / text.length;
    const charStart = Math.floor(start / ratio);
    const charEnd = Math.floor(end / ratio);
    chunks.push(text.slice(charStart, charEnd));
    start += chunkSize - overlap;
  }
  return chunks;
}

async function embed(text: string): Promise<number[]> {
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "text-embedding-3-small",
      input: text,
    }),
  });

  const data = await res.json();

  if (!res.ok || !data.data || !data.data[0]) {
    // Surface OpenAI's actual error message instead of crashing blindly
    throw new Error(
      `OpenAI embeddings request failed: ${data.error?.message ?? JSON.stringify(data)}`
    );
  }

  return data.data[0].embedding;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Captured once, outside try/catch, so we can safely use it in the
  // catch block without re-reading the request body (which throws if
  // you try to read it twice)
  let document_id: string | undefined;

  try {
    const body = await req.json();
    document_id = body.document_id;
    const text = body.text;

    if (!document_id) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing document_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: doc, error: docErr } = await supabase
      .from("documents")
      .select("*")
      .eq("id", document_id)
      .single();
    if (docErr || !doc) throw new Error("Document not found");

    // Use pre-extracted text if provided (from the Node.js API route),
    // otherwise fall back to downloading and extracting from storage
    let rawText: string;

    if (typeof text === "string" && text.length > 0) {
  rawText = text;
} else {
  const { data: fileData, error: dlErr } = await supabase.storage
    .from("course-documents")
    .download(doc.storage_path);
  if (dlErr) throw dlErr;
  rawText = await fileData.text();
}

    if (!rawText || rawText.trim().length === 0) {
      throw new Error("Extracted text is empty — nothing to chunk or embed");
    }

    const pieces = chunkText(rawText, 500, 50);

    for (let i = 0; i < pieces.length; i++) {
      const embedding = await embed(pieces[i]);
      const { error: insertErr } = await supabase.from("chunks").insert({
        document_id: doc.id,
        course_id: doc.course_id,
        content: pieces[i],
        embedding,
        chunk_index: i,
      });
      if (insertErr) throw insertErr;
    }

    await supabase
      .from("documents")
      .update({ status: "ready" })
      .eq("id", document_id);

    return new Response(JSON.stringify({ success: true, chunks: pieces.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);

    if (document_id) {
      await supabase
        .from("documents")
        .update({ status: "failed" })
        .eq("id", document_id);
    }

    return new Response(JSON.stringify({ success: false, error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});