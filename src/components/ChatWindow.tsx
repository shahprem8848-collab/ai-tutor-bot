"use client";

import { useState, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Message = {
  role: "student" | "bot"; // matches instructor's schema (messages.role)
  content: string;
  sources?: { document_id: string; label: string }[];
};

export function ChatWindow({ courseId, sessionId }: { courseId: string; sessionId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage() {
    if (!input.trim()) return;
    const question = input;
    setInput("");
    setMessages((prev) => [...prev, { role: "student", content: question }]);
    setLoading(true);

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/ask`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ course_id: courseId, question, session_id: sessionId }),
      }
    );
    const data = await res.json();
    setMessages((prev) => [
      ...prev,
      { role: "bot", content: data.answer, sources: data.sources },
    ]);
    setLoading(false);
  }

  return (
    <div className="flex flex-col h-[600px] max-w-2xl mx-auto">
      <div className="flex-1 overflow-y-auto space-y-3 p-4">
        {messages.map((m, i) => (
          <Card
            key={i}
            className={`p-3 max-w-[80%] ${m.role === "student" ? "ml-auto bg-primary text-primary-foreground" : ""}`}
          >
            <p className="text-sm whitespace-pre-wrap">{m.content}</p>
            {m.sources && m.sources.length > 0 && (
              <p className="text-xs mt-2 opacity-70">
                Sources: {m.sources.map((s) => s.label).join(", ")}
              </p>
            )}
          </Card>
        ))}
        {loading && <p className="text-sm text-muted-foreground">Thinking...</p>}
        <div ref={bottomRef} />
      </div>
      <div className="flex gap-2 p-4 border-t">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          placeholder="Ask a question about this course..."
        />
        <Button onClick={sendMessage}>Send</Button>
      </div>
    </div>
  );
}
