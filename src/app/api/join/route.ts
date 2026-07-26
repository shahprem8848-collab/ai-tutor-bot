import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  const { accessCode, email, displayName } = await req.json();

  if (!accessCode || !email || !displayName) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  try {
    // 1. Find the course by access code
    const { data: course, error: courseErr } = await supabaseAdmin
      .from("courses")
      .select("id, title")
      .eq("access_code", accessCode.trim())
      .single();

    if (courseErr || !course) {
      return NextResponse.json(
        { error: "That access code doesn't match any course." },
        { status: 404 }
      );
    }

    // 2. Find an existing student by email, or create a new one
    let studentId: string;
    const { data: existingStudent } = await supabaseAdmin
      .from("students")
      .select("id")
      .eq("email", email.trim())
      .maybeSingle();

    if (existingStudent) {
      studentId = existingStudent.id;
    } else {
      const { data: newStudent, error: studentErr } = await supabaseAdmin
        .from("students")
        .insert({ email: email.trim(), display_name: displayName.trim() })
        .select("id")
        .single();

      if (studentErr || !newStudent) {
        return NextResponse.json(
          { error: "Couldn't create student profile." },
          { status: 500 }
        );
      }
      studentId = newStudent.id;
    }

    // 3. Create the enrollment if it doesn't already exist
    await supabaseAdmin
      .from("course_enrollments")
      .upsert(
        { student_id: studentId, course_id: course.id },
        { onConflict: "student_id,course_id", ignoreDuplicates: true }
      );

    // 4. Create a new chat session
    const { data: session, error: sessionErr } = await supabaseAdmin
      .from("chat_sessions")
      .insert({ course_id: course.id, student_id: studentId })
      .select("id")
      .single();

    if (sessionErr || !session) {
      return NextResponse.json(
        { error: "Couldn't start a chat session." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      courseId: course.id,
      sessionId: session.id,
    });
  } catch (err) {
    console.error("Join error:", err);
    return NextResponse.json(
      { error: `Join failed: ${String(err)}` },
      { status: 500 }
    );
  }
}