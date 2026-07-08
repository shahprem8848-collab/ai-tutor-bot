import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const OPENAI_KEY = Deno.env.get("OPENAI_API_KEY")!;
const ANTHROPIC_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;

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

Deno.serve(async (req) => {
  try {
    const { course_id, question, session_id } = await req.json();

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
        role: "assistant",
        content: answer,
        was_unanswered: true,
      });
      return new Response(JSON.stringify({ answer, sources: [] }), {
        headers: { "Content-Type": "application/json" },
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

    // Fetch document labels for citation display
    const docIds = [...new Set(goodMatches.map((m: any) => m.document_id))];
    const { data: docs } = await supabase
      .from("documents")
      .select("id, module_label, file_name")
      .in("id", docIds);

    const sources = goodMatches.map((m: any) => {
      const doc = docs?.find((d) => d.id === m.document_id);
      return { document_id: m.document_id, label: doc?.module_label || doc?.file_name };
    });

    await supabase.from("messages").insert({
      session_id,
      role: "assistant",
      content: answer,
      sources,
      was_unanswered: false,
    });

    return new Response(JSON.stringify({ answer, sources }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
