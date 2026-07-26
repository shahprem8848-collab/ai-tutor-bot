import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const courseId = searchParams.get("courseId");

  try {
    // Get courses for this creator
    let coursesQuery = supabase
      .from("courses")
      .select("id, title, access_code")
      .eq("creator_id", user.id);

    if (courseId) {
      coursesQuery = coursesQuery.eq("id", courseId);
    }

    const { data: courses, error: coursesErr } = await coursesQuery;

    if (coursesErr) throw coursesErr;

    if (!courses || courses.length === 0) {
      return NextResponse.json({ courses: [], summary: null });
    }

    const courseIds = courses.map((c) => c.id);

    // Get total students per course
    const { data: enrollments, error: enrollmentErr } = await supabase
      .from("course_enrollments")
      .select("course_id, student_id")
      .in("course_id", courseIds);

    if (enrollmentErr) throw enrollmentErr;

    // Get chat sessions per course
    const { data: sessions, error: sessionsErr } = await supabase
      .from("chat_sessions")
      .select("id, course_id")
      .in("course_id", courseIds);

    if (sessionsErr) throw sessionsErr;

    const sessionIds = sessions?.map((s) => s.id) ?? [];

    // Get messages per session
    const { data: messages, error: messagesErr } = await supabase
      .from("messages")
      .select("session_id, role, content, sources, created_at")
      .in("session_id", sessionIds);

    if (messagesErr) throw messagesErr;

    type Message = {
      session_id: string;
      role: string;
      content: string;
      sources: unknown;
      created_at: string;
    };

    const messagesList: Message[] = (messages as Message[]) ?? [];

    // Build analytics per course
    const analytics = courses.map((course) => {
      const courseSessions = sessions?.filter((s) => s.course_id === course.id) ?? [];
      const courseSessionIds = courseSessions.map((s: { id: string }) => s.id);
      const courseMessages = messagesList.filter((m: Message) => courseSessionIds.includes(m.session_id));
      const studentCount = new Set(
        enrollments?.filter((e) => e.course_id === course.id).map((e) => e.student_id) ?? []
      ).size;

      const studentMessages = courseMessages.filter((m) => m.role === "student");
      const botMessages = courseMessages.filter((m) => m.role === "bot");
      const totalQuestions = studentMessages.length;
      const botResponseCount = botMessages.length;

      // Unanswered = bot responses with empty sources array
      const unansweredBotMessages = botMessages.filter((m: Message) => {
        const sources = m.sources as unknown[] | null;
        return !sources || sources.length === 0;
      });
      const unansweredQuestions = unansweredBotMessages.length;

      // Top unanswered questions (student questions that led to "I don't know" responses)
      const topUnanswered: { question: string; count: number }[] = [];
      const unansweredMap = new Map<string, number>();

      // For each bot response with no sources, find the preceding student question
      for (const session of courseSessions) {
        const sessionMessages = courseMessages
          .filter((m) => m.session_id === session.id)
          .sort((a, b) => new Date(a.created_at!).getTime() - new Date(b.created_at!).getTime());

        for (let i = 0; i < sessionMessages.length; i++) {
          const msg = sessionMessages[i];
          if (msg.role === "bot") {
            const sources = msg.sources as unknown[] | null;
            if (!sources || sources.length === 0) {
              // Find the previous student message
              for (let j = i - 1; j >= 0; j--) {
                if (sessionMessages[j].role === "student") {
                  const question = sessionMessages[j].content;
                  unansweredMap.set(question, (unansweredMap.get(question) ?? 0) + 1);
                  break;
                }
              }
            }
          }
        }
      }

      unansweredMap.forEach((count, question) => {
        topUnanswered.push({ question, count });
      });
      topUnanswered.sort((a, b) => b.count - a.count);

      return {
        courseId: course.id,
        title: course.title,
        accessCode: course.access_code,
        studentCount,
        totalQuestions,
        botResponses: botResponseCount,
        unansweredQuestions,
        topUnanswered: topUnanswered.slice(0, 10),
      };
    });

    // Summary across all courses
    const summary = {
      totalCourses: courses.length,
      totalStudents: new Set(enrollments?.map((e) => e.student_id) ?? []).size,
      totalQuestions: analytics.reduce((sum, a) => sum + a.totalQuestions, 0),
      totalUnanswered: analytics.reduce((sum, a) => sum + a.unansweredQuestions, 0),
    };

    return NextResponse.json({ analytics, summary });
  } catch (err) {
    console.error("Analytics error:", err);
    return NextResponse.json(
      { error: `Failed to load analytics: ${String(err)}` },
      { status: 500 }
    );
  }
}