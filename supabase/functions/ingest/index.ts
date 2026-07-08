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
  return data.data[0].embedding;
}

Deno.serve(async (req) => {
  try {
    const { document_id } = await req.json();

    const { data: doc, error: docErr } = await supabase
      .from("documents")
      .select("*")
      .eq("id", document_id)
      .single();
    if (docErr || !doc) throw new Error("Document not found");

    // Download the file from storage
    const { data: fileData, error: dlErr } = await supabase.storage
      .from("course-materials")
      .download(doc.storage_path);
    if (dlErr) throw dlErr;

    // Extract text — plain text handled directly; PDFs need pdf-parse,
    // which is Node-only. For PDFs, run extraction in a Node API route
    // (see Section 8) and call this function with pre-extracted text instead,
    // or use a Deno-compatible PDF text extractor.
    const rawText = await fileData.text();

    const pieces = chunkText(rawText, 500, 50);

    for (let i = 0; i < pieces.length; i++) {
      const embedding = await embed(pieces[i]);
      await supabase.from("chunks").insert({
        document_id: doc.id,
        course_id: doc.course_id,
        content: pieces[i],
        embedding,
        chunk_index: i,
      });
    }

    await supabase
      .from("documents")
      .update({ status: "ready" })
      .eq("id", document_id);

    return new Response(JSON.stringify({ success: true, chunks: pieces.length }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ success: false, error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
