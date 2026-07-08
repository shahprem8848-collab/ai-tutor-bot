"use client";

import { useSearchParams, useParams } from "next/navigation";
import { ChatWindow } from "@/components/ChatWindow";

export default function ChatPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const courseId = params.courseId as string;
  const sessionId = searchParams.get("session") ?? "";

  if (!sessionId) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Missing session — please join the course again from your access code link.
      </div>
    );
  }

  return (
    <div className="py-8">
      <ChatWindow courseId={courseId} sessionId={sessionId} />
    </div>
  );
}