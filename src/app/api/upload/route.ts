import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { uploadRateLimiter, getRateLimitHeaders } from "@/lib/rate-limiter";

export const runtime = "nodejs";

// Dynamically import pdf-parse for PDF handling
async function extractPdfText(buffer: Buffer): Promise<string> {
  const pdf = (await import("pdf-parse/lib/pdf-parse.js")).default;
  const parsed = await pdf(buffer);
  return parsed.text;
}

let currentDocumentId: string | null = null;

export async function POST(req: NextRequest) {
  // Rate limiting - use IP or a fallback identifier
  const identifier =
    req.headers.get("x-forwarded-for")?.split(",")[0] ??
    req.headers.get("x-real-ip") ??
    "unknown";

  const rateLimit = uploadRateLimiter(identifier);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many upload requests. Please wait before trying again." },
      {
        status: 429,
        headers: getRateLimitHeaders(rateLimit.retryAfter),
      },
    );
  }

  const formData = await req.formData();
  const file = formData.get("file") as File;
  const courseId = formData.get("courseId") as string;

  if (!file || !courseId) {
    return NextResponse.json(
      { error: "Missing file or courseId" },
      { status: 400 },
    );
  }

  try {
    // 1. Upload file to Supabase Storage
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const fileName = file.name;
    const storagePath = `${courseId}/${Date.now()}-${fileName}`;

    const { error: storageErr } = await supabaseAdmin.storage
      .from("course-documents")
      .upload(storagePath, fileBuffer, {
        contentType: file.type,
        duplex: "half",
      });

    if (storageErr) throw storageErr;

    // 2. Create document row in database
    const { data: document, error: docErr } = await supabaseAdmin
      .from("documents")
      .insert({
        course_id: courseId,
        file_name: fileName,
        storage_path: storagePath,
        status: "processing",
      })
      .select("id")
      .single();

    if (docErr || !document) throw docErr;

    currentDocumentId = document.id;

    // 3. Extract text from file
    let extractedText: string;

    if (file.type === "application/pdf") {
      extractedText = await extractPdfText(fileBuffer);
    } else {
      extractedText = fileBuffer.toString("utf-8");
    }

    // 4. Call ingest Edge Function to chunk, embed, and store
    const { error: ingestErr } = await supabaseAdmin.functions.invoke(
  "ingest",
  {
    body: {
      document_id: document.id,
      text: extractedText,
    },
  },
);

if (ingestErr) {
  // Try to read the actual error message the Edge Function returned,
  // since ingestErr itself only says "non-2xx status code"
  let detailedMessage = ingestErr.message;
  if ("context" in ingestErr && ingestErr.context instanceof Response) {
    try {
      const body = await ingestErr.context.json();
      detailedMessage = body.error ?? detailedMessage;
    } catch {
      // response body wasn't JSON or already consumed — fall back to default message
    }
  }
  throw new Error(detailedMessage);
}

    return NextResponse.json({
      success: true,
      documentId: document.id,
      fileName,
    });
  } catch (err) {
    console.error("Upload error:", err);

    // Mark document as failed if we created it
    if (currentDocumentId) {
      await supabaseAdmin
        .from("documents")
        .update({ status: "failed" })
        .eq("id", currentDocumentId);
    }

    return NextResponse.json(
      { error: `Upload failed: ${String(err)}` },
      { status: 500 },
    );
  }
}
