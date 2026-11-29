import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Wordmark } from "@/components/Wordmark";
import { Button } from "@/components/ui/button";

export function AuthLayout({ isLogin, children }: { isLogin: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-text">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center px-4 pt-2 sm:px-6">
        <Button variant="ghost" asChild className="h-11 justify-self-start px-3">
          <Link href="/"><ArrowLeft aria-hidden="true" />Back to home</Link>
        </Button>
        <Wordmark />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-2 sm:px-6">
        <section aria-labelledby="auth-title" className="landing-enter w-full max-w-[420px] rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-8 sm:shadow-menu">
          <div className="mb-4 space-y-1 text-center">
            <h1 id="auth-title" className="text-2xl font-semibold tracking-tight text-text-strong">
              {isLogin ? "Welcome back" : "Create your account"}
            </h1>
            <p className="text-balance text-sm text-text-muted">
              {isLogin ? "Sign in to save boards and invite others." : "Create an account to save boards and invite others."}
            </p>
          </div>
          {children}
        </section>
      </main>
      <footer className="flex justify-center gap-4 px-4 text-sm text-text-muted">
        <Link href="/privacy" className="inline-flex min-h-11 items-center rounded hover:underline">Privacy</Link>
        <Link href="/terms" className="inline-flex min-h-11 items-center rounded hover:underline">Terms</Link>
      </footer>
    </div>
  );
}
