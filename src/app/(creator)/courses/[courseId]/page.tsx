import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CourseDetailClient } from "./CourseDetailClient";

export default async function CoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: course } = await supabase
    .from("courses")
    .select("id, title, description, access_code")
    .eq("id", courseId)
    .eq("creator_id", user.id)
    .single();

  if (!course) notFound();

  const { data: documents } = await supabase
    .from("documents")
    .select("id, file_name, status, uploaded_at")
    .eq("course_id", courseId)
    .order("uploaded_at", { ascending: false });

  return <CourseDetailClient course={course} initialDocuments={documents ?? []} />;
}