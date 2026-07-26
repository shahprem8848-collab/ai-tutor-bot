"use client";

import { useState, useEffect, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type CourseAnalytics = {
  courseId: string;
  title: string;
  accessCode: string;
  studentCount: number;
  totalQuestions: number;
  botResponses: number;
  unansweredQuestions: number;
  topUnanswered: { question: string; count: number }[];
};

type Summary = {
  totalCourses: number;
  totalStudents: number;
  totalQuestions: number;
  totalUnanswered: number;
};

type AnalyticsData = {
  analytics: CourseAnalytics[];
  summary: Summary | null;
};

export function AnalyticsClient() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);

  const fetchData = useCallback(async (courseId?: string) => {
    try {
      const url = courseId ? `/api/analytics?courseId=${courseId}` : "/api/analytics";
      const res = await fetch(url);
      const result = await res.json();
      setData(result);
      if (result.analytics?.length === 1) {
        setSelectedCourse(result.analytics[0].courseId);
      }
    } catch (err) {
      console.error("Failed to fetch analytics:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="p-8 max-w-6xl mx-auto">
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (!data?.analytics || data.analytics.length === 0) {
    return (
      <div className="p-8 max-w-6xl mx-auto">
        <h1 className="text-2xl font-semibold mb-6">Analytics</h1>
        <Card className="p-8 text-center text-muted-foreground">
          <p>No analytics data available yet.</p>
          <a
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 mt-4"
          >
            Go to Dashboard
          </a>
        </Card>
      </div>
    );
  }

  const { analytics, summary } = data;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Analytics</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Track student engagement and identify knowledge gaps
        </p>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-5">
            <p className="text-sm text-muted-foreground">Total Courses</p>
            <p className="text-3xl font-bold mt-1">{summary.totalCourses}</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-muted-foreground">Total Students</p>
            <p className="text-3xl font-bold mt-1">{summary.totalStudents}</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-muted-foreground">Total Questions</p>
            <p className="text-3xl font-bold mt-1">{summary.totalQuestions}</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-muted-foreground">Unanswered</p>
            <p className="text-3xl font-bold mt-1 text-amber-600">{summary.totalUnanswered}</p>
          </Card>
        </div>
      )}

      {/* Course Tabs */}
      {analytics.length > 1 ? (
        <Tabs value={selectedCourse ?? undefined} onValueChange={setSelectedCourse}>
          <TabsList className="flex-wrap">
            {analytics.map((course) => (
              <TabsTrigger key={course.courseId} value={course.courseId}>
                {course.title}
              </TabsTrigger>
            ))}
          </TabsList>

          {analytics.map((course) => (
            <TabsContent key={course.courseId} value={course.courseId}>
              <CourseAnalyticsCard course={course} />
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        analytics.map((course) => <CourseAnalyticsCard key={course.courseId} course={course} />)
      )}
    </div>
  );
}

function CourseAnalyticsCard({ course }: { course: CourseAnalytics }) {
  return (
    <div className="space-y-6 mt-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Students Enrolled</p>
          <p className="text-2xl font-bold mt-1">{course.studentCount}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Questions Asked</p>
          <p className="text-2xl font-bold mt-1">{course.totalQuestions}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Unanswered Questions</p>
          <p className="text-2xl font-bold mt-1 text-amber-600">{course.unansweredQuestions}</p>
        </Card>
      </div>

      {course.topUnanswered.length > 0 && (
        <Card className="p-5">
          <h3 className="font-medium mb-4">Top Unanswered Questions</h3>
          <div className="space-y-3">
            {course.topUnanswered.map((item, index) => (
              <div key={index} className="flex items-center justify-between py-2 border-b last:border-0">
                <span className="text-sm flex-1 pr-4">{item.question}</span>
                <Badge variant="secondary">{item.count}x</Badge>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            These questions appeared frequently but the bot couldn't find answers in the course materials.
            Consider adding more content to cover these topics.
          </p>
        </Card>
      )}

      {course.topUnanswered.length === 0 && course.totalQuestions > 0 && (
        <Card className="p-5">
          <p className="text-sm text-muted-foreground text-center">
            All student questions have been answered. Great job covering the material!
          </p>
        </Card>
      )}

      {course.totalQuestions === 0 && (
        <Card className="p-5 text-center text-muted-foreground">
          <p>No questions asked yet. Share the access code with students to get started.</p>
        </Card>
      )}
    </div>
  );
}