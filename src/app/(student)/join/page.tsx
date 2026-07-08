"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export default function JoinCoursePage() {
  const [accessCode, setAccessCode] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await fetch("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessCode: accessCode.trim(),
        email: email.trim(),
        displayName: displayName.trim(),
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      setError(data.error ?? "Something went wrong. Try again.");
      setLoading(false);
      return;
    }

    router.push(`/chat/${data.courseId}?session=${data.sessionId}`);
  }

  return (
    <div className="flex items-center justify-center min-h-screen">
      <Card className="p-8 w-full max-w-sm">
        <h1 className="text-xl font-semibold mb-2">Join your course</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Enter the access code your instructor shared with you.
        </p>
        <form onSubmit={handleJoin} className="space-y-4">
          <Input
            placeholder="Access code (e.g. PHYS101)"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            required
          />
          <Input
            type="email"
            placeholder="Your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            placeholder="Your name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Joining..." : "Join course"}
          </Button>
        </form>
      </Card>
    </div>
  );
}