"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { buttonVariants } from "@/components/ui/button";

function generateAccessCode() {
  // Simple readable code, e.g. "X7K2P9"
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export function CreateCourseDialog({ creatorId }: { creatorId: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { data, error: insertErr } = await supabase
      .from("courses")
      .insert({
        creator_id: creatorId,
        title: title.trim(),
        description: description.trim() || null,
        access_code: generateAccessCode(),
      })
      .select("id")
      .single();

    if (insertErr || !data) {
      setError(insertErr?.message ?? "Couldn't create course.");
      setLoading(false);
      return;
    }

    setOpen(false);
    setTitle("");
    setDescription("");
    setLoading(false);
    router.push(`/courses/${data.id}`);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
     <DialogTrigger className={buttonVariants({ variant: "default" })}>
  New course
</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a new course</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            placeholder="Course title (e.g. Intro to React)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Textarea
            placeholder="Short description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Creating..." : "Create course"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}