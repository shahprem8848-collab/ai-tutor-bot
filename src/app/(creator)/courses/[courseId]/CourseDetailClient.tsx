"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { FileUpload } from "@/components/FileUpload";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Course = {
  id: string;
  title: string;
  description: string | null;
  access_code: string;
};

type Document = {
  id: string;
  file_name: string;
  status: string;
  uploaded_at: string;
};

export function CourseDetailClient({
  course,
  initialDocuments,
}: {
  course: Course;
  initialDocuments: Document[];
}) {
  const [documents, setDocuments] = useState<Document[]>(initialDocuments);
  const [copied, setCopied] = useState(false);
  const supabase = createClient();

  const refreshDocuments = useCallback(async () => {
    const { data } = await supabase
      .from("documents")
      .select("id, file_name, status, uploaded_at")
      .eq("course_id", course.id)
      .order("uploaded_at", { ascending: false });
    if (data) setDocuments(data);
  }, [course.id, supabase]);

  // Poll every 4s while any document is still "processing"
  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === "processing");
    if (!hasProcessing) return;
    const interval = setInterval(refreshDocuments, 4000);
    return () => clearInterval(interval);
  }, [documents, refreshDocuments]);

  function copyAccessCode() {
    navigator.clipboard.writeText(course.access_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">{course.title}</h1>
        {course.description && (
          <p className="text-muted-foreground mt-1">{course.description}</p>
        )}
      </div>

      <Card className="p-5 flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Share this access code with students</p>
          <p className="text-lg font-mono font-semibold mt-1">{course.access_code}</p>
        </div>
        <Button variant="outline" onClick={copyAccessCode}>
          {copied ? "Copied!" : "Copy code"}
        </Button>
      </Card>

      <div>
        <h2 className="font-medium mb-3">Upload course materials</h2>
        <FileUpload courseId={course.id} onUploaded={refreshDocuments} />
      </div>

      <div>
        <h2 className="font-medium mb-3">Documents</h2>
        {documents.length === 0 ? (
          <p className="text-sm text-muted-foreground">No files uploaded yet.</p>
        ) : (
          <div className="space-y-2">
            {documents.map((doc) => (
              <Card key={doc.id} className="p-3 flex items-center justify-between">
                <span className="text-sm">{doc.file_name}</span>
                <Badge
                  variant={
                    doc.status === "ready"
                      ? "default"
                      : doc.status === "failed"
                      ? "destructive"
                      : "secondary"
                  }
                >
                  {doc.status}
                </Badge>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}