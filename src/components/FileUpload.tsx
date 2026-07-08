"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function FileUpload({ courseId, onUploaded }: { courseId: string; onUploaded: () => void }) {
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function handleFiles(files: FileList) {
    setUploading(true);
    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("courseId", courseId);
      await fetch("/api/upload", { method: "POST", body: formData });
    }
    setUploading(false);
    onUploaded();
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
      }}
      className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
        dragOver ? "border-primary bg-primary/5" : "border-muted-foreground/30"
      }`}
    >
      <p className="text-sm text-muted-foreground mb-3">
        {uploading ? "Uploading..." : "Drag & drop PDF or text files here"}
      </p>
      <input
        type="file"
        multiple
        accept=".pdf,.txt"
        className="hidden"
        id="file-input"
        onChange={(e) => e.target.files && handleFiles(e.target.files)}
      />
      <Button variant="outline" onClick={() => document.getElementById("file-input")?.click()}>
        Or browse files
      </Button>
    </div>
  );
}
