import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CreateCourseDialog } from "@/components/CreateCourseDialog";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: courses } = await supabase
    .from("courses")
    .select("id, title, description, access_code, created_at")
    .eq("creator_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold">Your courses</h1>
          <p className="text-muted-foreground text-sm">{user.email}</p>
        </div>
        <CreateCourseDialog creatorId={user.id} />
      </div>

      {!courses || courses.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">
          No courses yet — click "New course" to create your first one.
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {courses.map((course) => (
            <Link key={course.id} href={`/courses/${course.id}`}>
              <Card className="p-5 hover:border-primary transition-colors cursor-pointer h-full">
                <h2 className="font-medium">{course.title}</h2>
                {course.description && (
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                    {course.description}
                  </p>
                )}
                <Badge variant="outline" className="mt-3">
                  {course.access_code}
                </Badge>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}