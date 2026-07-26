import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowRight, BookOpen, MessageCircle, Quote, Sparkles, Clock } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950">
      {/* Header */}
      <header className="border-b">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            <span className="font-semibold text-lg">AI Tutor Bot</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/join">
              <Button variant="ghost">I'm a Student</Button>
            </Link>
            <Link href="/login">
              <Button>I'm a Creator</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-24 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-6">
            <Sparkles className="w-4 h-4" />
            AI-powered course assistant
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-zinc-900 dark:text-white mb-6">
            Upload your course. Students chat with a bot
            <br />
            that only knows your content.
          </h1>
          <p className="text-xl text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto mb-10">
            Transform your course materials into an intelligent Q&A experience.
            Students get instant, accurate answers with citations — so they always
            know exactly where the information came from.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/login">
              <Button size="lg" className="gap-2">
                Get Started
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link href="/join">
              <Button variant="outline" size="lg">
                Join a Course
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-6 bg-zinc-50 dark:bg-zinc-900">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white mb-4">
              Why course creators love AI Tutor Bot
            </h2>
            <p className="text-lg text-zinc-600 dark:text-zinc-400">
              Give your students a 24/7 study companion that actually knows your material.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <Card className="p-6">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                <Quote className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Always Cites Sources</h3>
              <p className="text-zinc-600 dark:text-zinc-400 text-sm">
                Every answer includes a citation showing which document it came from.
                Students can verify information and dive deeper into the source material.
              </p>
            </Card>

            <Card className="p-6">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                <MessageCircle className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Course-Specific Knowledge</h3>
              <p className="text-zinc-600 dark:text-zinc-400 text-sm">
                The bot only answers from your uploaded materials — no hallucinations,
                no off-topic responses. It's like having a TA who's read every page.
              </p>
            </Card>

            <Card className="p-6">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                <Clock className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Available 24/7</h3>
              <p className="text-zinc-600 dark:text-zinc-400 text-sm">
                Students get instant answers anytime, anywhere. No waiting for office hours
                or email replies. Perfect for last-minute study sessions.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white mb-4">
              How it works
            </h2>
          </div>

          <div className="space-y-8">
            <div className="flex gap-6 items-start">
              <div className="w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold flex-shrink-0">
                1
              </div>
              <div>
                <h3 className="text-lg font-semibold mb-2">Upload your materials</h3>
                <p className="text-zinc-600 dark:text-zinc-400">
                  Drag and drop PDFs, lecture notes, or any text documents. We handle the
                  parsing and organization automatically.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold flex-shrink-0">
                2
              </div>
              <div>
                <h3 className="text-lg font-semibold mb-2">Share the access code</h3>
                <p className="text-zinc-600 dark:text-zinc-400">
                  Each course gets a unique access code. Share it with your students via
                  email, LMS, or your preferred communication channel.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold flex-shrink-0">
                3
              </div>
              <div>
                <h3 className="text-lg font-semibold mb-2">Students start chatting</h3>
                <p className="text-zinc-600 dark:text-zinc-400">
                  Students enter the access code and can immediately start asking questions.
                  The bot answers using only your course content, with citations.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-6 bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold tracking-tight mb-4">
            Ready to transform your course?
          </h2>
          <p className="text-lg opacity-90 mb-8 max-w-2xl mx-auto">
            Join educators who are already using AI Tutor Bot to provide
            better support for their students.
          </p>
          <Link href="/login">
            <Button size="lg" variant="secondary" className="gap-2">
              Get Started Free
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-zinc-600 dark:text-zinc-400">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            <span>AI Tutor Bot</span>
          </div>
          <p>Built for educators who care about student success.</p>
        </div>
      </footer>
    </div>
  );
}