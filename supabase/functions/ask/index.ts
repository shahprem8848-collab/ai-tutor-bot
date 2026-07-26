import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const OPENAI_KEY = Deno.env.get("OPENAI_API_KEY")!;
const ANTHROPIC_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;

// Rate limiting configuration
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 30; // 30 requests per minute

async function checkRateLimit(sessionId: string): Promise<{ allowed: boolean; retryAfter?: number }> {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  const { data: recentMessages, error: countErr } = await supabase
    .from("messages")
    .select("created_at", { count: "exact", head: false })
    .eq("session_id", sessionId)
    .eq("role", "bot")
    .gte("created_at", new Date(windowStart).toISOString());

  if (countErr) {
    console.error("Rate limit check error:", countErr);
    return { allowed: true }; // Fail open
  }

  const requestCount = recentMessages?.length ?? 0;

  if (requestCount >= RATE_LIMIT_MAX_REQUESTS) {
    const { data: oldestMessage } = await supabase
      .from("messages")
      .select("created_at")
      .eq("session_id", sessionId)
      .eq("role", "bot")
      .gte("created_at", new Date(windowStart).toISOString())
      .order("created_at", { ascending: true })
      .limit(1)
      .single();

    if (oldestMessage) {
      const oldestTime = new Date(oldestMessage.created_at).getTime();
      const retryAfter = Math.ceil((oldestTime + RATE_LIMIT_WINDOW_MS - now) / 1000);
      return { allowed: false, retryAfter: Math.max(retryAfter, 1) };
    }

    return { allowed: false, retryAfter: 60 };
  }

  return { allowed: true };
}

async function embed(text: string): Promise<number[]> {
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "text-embedding-3-small", input: text }),
  });
  const data = await res.json();
  return data.data[0].embedding;
}

// CORS headers moved outside the handler — same object reused everywhere,
// and Access-Control-Allow-Methods added (this was the missing piece)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { course_id, question, session_id } = await req.json();

    if (!course_id || !question || !session_id) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: course_id, question, session_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const rateLimit = await checkRateLimit(session_id);
    if (!rateLimit.allowed) {
      return new Response(
        JSON.stringify({
          error: "Too many requests. Please wait before asking another question.",
        }),
        {
          status: 429,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
            "Retry-After": String(rateLimit.retryAfter ?? 60),
          },
        }
      );
    }

    const questionEmbedding = await embed(question);

    const { data: matches, error: matchErr } = await supabase.rpc("match_chunks", {
      query_embedding: questionEmbedding,
      match_course_id: course_id,
      match_count: 5,
    });
    if (matchErr) throw matchErr;

    const SIMILARITY_THRESHOLD = 0.72;
    const goodMatches = (matches ?? []).filter((m: any) => m.similarity > SIMILARITY_THRESHOLD);

    if (goodMatches.length === 0) {
      const answer =
        "I don't have information about that in this course's materials. Try rephrasing, or check with your instructor.";
      await supabase.from("messages").insert({
        session_id,
        role: "bot",
        content: answer,
        sources: [],
      });
      return new Response(JSON.stringify({ answer, sources: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const context = goodMatches
      .map((m: any, i: number) => `[Source ${i + 1}]\n${m.content}`)
      .join("\n\n");

    const claudeRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": ANTHROPIC_KEY,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-5",
        max_tokens: 500,
        system:
          "You are a course tutor bot. Answer ONLY using the provided source excerpts. " +
          "If the excerpts don't contain the answer, say you don't know — never invent information. " +
          "Be concise and reference which source number you used.",
        messages: [
          {
            role: "user",
            content: `Course materials:\n\n${context}\n\nStudent question: ${question}`,
          },
        ],
      }),
    });
    const claudeData = await claudeRes.json();
    const answer = claudeData.content?.[0]?.text ?? "Sorry, I couldn't generate an answer.";

    const docIds = [...new Set(goodMatches.map((m: any) => m.document_id))];
    const { data: docs } = await supabase
      .from("documents")
      .select("id, file_name")
      .in("id", docIds);

    const sources = goodMatches.map((m: any) => {
      const doc = docs?.find((d) => d.id === m.document_id);
      return { document_id: m.document_id, label: doc?.file_name ?? "Unknown" };
    });

    await supabase.from("messages").insert({
      session_id,
      role: "bot",
      content: answer,
      sources,
    });

    return new Response(JSON.stringify({ answer, sources }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});