import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Wordmark } from "@/components/Wordmark";
import { Button } from "@/components/ui/button";

export const REPOSITORY = "https://github.com/ChetanSenta/live_board";
export const SITE_CONTAINER = "mx-auto w-full max-w-[75rem] px-4 sm:px-6 lg:px-8";

export function SiteHeader({ signedIn = false }: { signedIn?: boolean }) {
  return (
      <header className="landing-header sticky top-0 z-toolbar border-b border-border bg-canvas/95 pt-[env(safe-area-inset-top)]">
        <div className={`${SITE_CONTAINER} flex items-center justify-between gap-2 py-2`}>
          <Wordmark />
          <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            {signedIn ? <Button asChild className="h-11"><Link prefetch={false} href="/dashboard">My boards</Link></Button> : <>
            <Button asChild variant="ghost" className="h-11 px-2 sm:px-4"><Link prefetch={false} href="/sign-in">Sign in</Link></Button>
            <Button asChild className="h-11 px-2 sm:px-4"><Link prefetch={false} href="/sign-up">Create account</Link></Button>
            </>}
          </nav>
        </div>
      </header>
  );
}

export function SiteFooter() {
  return (
      <footer className="border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
        <div className={`${SITE_CONTAINER} flex flex-col gap-3 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Wordmark /><p className="text-sm text-text-muted">Draw, plan, and share ideas together.</p></div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-text-muted [&_a]:rounded [&_a:hover]:underline">
            <a href={REPOSITORY}>GitHub</a>
            <Link prefetch={false} href="/privacy">Privacy</Link>
            <Link prefetch={false} href="/terms">Terms</Link>
            <Link prefetch={false} href="/privacy#contact">Contact</Link>
          </nav>
          <p className="text-sm text-text-muted">© {new Date().getFullYear()} Canvasly</p>
        </div>
      </footer>
  );
}
