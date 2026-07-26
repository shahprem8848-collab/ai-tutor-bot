import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CreateCourseDialog } from "@/components/CreateCourseDialog";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookOpen, LogOut, BarChart3, CreditCard, ArrowRight, Users, MessageSquare } from "lucide-react";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch courses
  const { data: courses } = await supabase
    .from("courses")
    .select("id, title, description, access_code, created_at")
    .eq("creator_id", user.id)
    .order("created_at", { ascending: false });

  // Fetch basic stats (using simple queries for now)
  const { count: totalStudents } = courses
    ? await supabase
        .from("course_enrollments")
        .select("*", { count: "exact", head: true })
        .in(
          "course_id",
          courses.map((c) => c.id)
        )
    : { count: 0 };

  const { count: totalQuestions } = courses
    ? await supabase
        .from("messages")
        .select("*", { count: "exact", head: true })
        .in(
          "session_id",
          (
            await supabase
              .from("chat_sessions")
              .select("id")
              .in(
                "course_id",
                courses.map((c) => c.id)
              )
          ).data?.map((s) => s.id) ?? []
        )
    : { count: 0 };

  // Sign out action
  const signOut = async () => {
    "use server";
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/");
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      {/* Header */}
      <header className="border-b bg-white dark:bg-zinc-900">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            <span className="font-semibold text-lg">AI Tutor Bot</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-zinc-600 dark:text-zinc-400 hidden sm:block">
              {user.email}
            </span>
            <form action={signOut}>
              <Button type="submit" variant="ghost" size="sm" className="gap-2">
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Log out</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="border-b bg-white dark:bg-zinc-900">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex gap-6">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 py-4 border-b-2 border-primary text-primary font-medium text-sm"
            >
              <BookOpen className="w-4 h-4" />
              Courses
            </Link>
            <Link
              href="/analytics"
              className="flex items-center gap-2 py-4 border-b-2 border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 text-sm"
            >
              <BarChart3 className="w-4 h-4" />
              Analytics
            </Link>
            <Link
              href="/billing"
              className="flex items-center gap-2 py-4 border-b-2 border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 text-sm"
            >
              <CreditCard className="w-4 h-4" />
              Billing
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Page Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-semibold">Your Courses</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              Create and manage your course materials
            </p>
          </div>
          <CreateCourseDialog creatorId={user.id} />
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{courses?.length ?? 0}</p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">Courses</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalStudents ?? 0}</p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">Students</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalQuestions ?? 0}</p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">Questions</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <Link href="/analytics" className="flex items-center gap-3">
              <div className="w-10 h-10 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-zinc-600 dark:text-zinc-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-primary">View all</p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">Analytics</p>
              </div>
              <ArrowRight className="w-4 h-4 ml-auto text-zinc-400" />
            </Link>
          </Card>
        </div>

        {/* Courses Grid */}
        {!courses || courses.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="max-w-md mx-auto">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <BookOpen className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-semibold mb-2">No courses yet</h2>
              <p className="text-zinc-600 dark:text-zinc-400 mb-6">
                Create your first course to get started. Upload PDFs, lecture notes,
                or any text documents and let students chat with an AI that knows your content.
              </p>
              <CreateCourseDialog creatorId={user.id} />
            </div>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <Link key={course.id} href={`/courses/${course.id}`}>
                <Card className="p-5 hover:border-primary transition-colors cursor-pointer h-full group">
                  <div className="flex items-start justify-between mb-3">
                    <h2 className="font-semibold line-clamp-1 group-hover:text-primary transition-colors">
                      {course.title}
                    </h2>
                    <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-primary transition-colors opacity-0 group-hover:opacity-100" />
                  </div>
                  {course.description && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2 mb-4">
                      {course.description}
                    </p>
                  )}
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className="font-mono">
                      {course.access_code}
                    </Badge>
                    <span className="text-xs text-zinc-500">
                      {new Date(course.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}