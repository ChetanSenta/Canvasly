import Image from "next/image";
import localFont from "next/font/local";
import Link from "next/link";
import { ArrowRight, Cloud, Share2, Users } from "lucide-react";
import { JoinRoomForm } from "@/components/rooms/JoinRoomForm";
import { Button } from "@/components/ui/button";

const landingFont = localFont({
  src: "../../app/fonts/geist-latin.woff2",
  weight: "100 900",
  display: "swap",
});

const FEATURES = [
  { icon: Cloud, title: "Boards save automatically", body: "Pick up where you left off from any device." },
  { icon: Share2, title: "Share with a link", body: "Invite by link or add people by email as editors or viewers." },
  { icon: Users, title: "Join without an account", body: "Open a public link and start drawing as a guest." },
];
const REPOSITORY = "https://github.com/ChetanSenta/live_board";
const JOIN_ID = "join-board";
const CONTAINER = "mx-auto w-full max-w-[75rem] px-4 sm:px-6 lg:px-8";

function Wordmark() {
  return (
    <Link prefetch={false} href="/" className="inline-flex shrink-0 items-center gap-2 rounded-lg font-semibold text-text-strong">
      <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-text-strong font-black text-surface">C</span>
      Canvasly
    </Link>
  );
}

export function Landing({ dbReady }: { dbReady: boolean }) {
  return (
    <div className={`${landingFont.className} flex min-h-dvh flex-col bg-canvas text-text`}>
      <a href="#landing-main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-2 focus:z-modal focus:rounded-lg focus:bg-surface focus:p-3">Skip to content</a>
      <header className="landing-header sticky top-0 z-toolbar border-b border-border bg-canvas/95 pt-[env(safe-area-inset-top)]">
        <div className={`${CONTAINER} flex items-center justify-between gap-2 py-2`}>
          <Wordmark />
          <nav aria-label="Account" className="flex gap-1 sm:gap-2">
            <Button asChild variant="ghost" className="h-11 px-2 sm:px-4"><Link prefetch={false} href="/login">Sign in</Link></Button>
            <Button asChild className="h-11 px-2 sm:px-4"><Link prefetch={false} href="/signup">Create account</Link></Button>
          </nav>
        </div>
      </header>

      <main id="landing-main" tabIndex={-1} className={`${CONTAINER} flex flex-1 flex-col justify-center gap-8 py-6 sm:py-8 lg:gap-10`}>
        <section className="grid items-start gap-4 lg:grid-cols-[1fr_1fr] lg:gap-x-12" aria-labelledby="landing-title">
          <div className="landing-enter space-y-4 lg:row-span-2 lg:self-center">
            <h1 id="landing-title" className="max-w-[13ch] text-balance text-[clamp(2.25rem,5vw,4.5rem)] leading-[1.06] font-semibold tracking-tight text-text-strong">
              Think together on an <span className="text-text-muted">infinite canvas.</span>
            </h1>
            <p className="text-base text-text-muted sm:text-lg">Draw, plan, and share ideas together.</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button asChild size="lg" className="px-4"><Link prefetch={false} href="/signup">Start drawing, free <ArrowRight aria-hidden="true" /></Link></Button>
              <Button asChild variant="outline" size="lg" className="px-4"><a href={`#${JOIN_ID}`}>Try without an account</a></Button>
            </div>
            {!dbReady && <p className="text-sm text-text-muted">Board access will be available once the database is configured.</p>}
          </div>

          <section className="landing-enter rounded-2xl border border-border bg-surface p-4 shadow-menu sm:p-6 lg:col-start-2 lg:row-start-2" aria-labelledby="landing-join-title">
            <h2 id="landing-join-title" className="text-lg font-semibold text-text-strong">Join a board</h2>
            <p className="mt-1 text-sm text-text-muted">Enter a room ID or paste a board link.</p>
            <JoinRoomForm inputId={JOIN_ID} className="mt-3" />
            <div aria-hidden="true" className="my-3 flex items-center gap-2 text-xs text-text-muted">
              <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
            </div>
            <Button asChild variant="outline" className="min-h-11 w-full border-border-strong">
              <Link prefetch={false} href="/signup">Create an account to save boards</Link>
            </Button>
            <p className="mt-3 text-sm text-text-muted">Private boards require sign-in and an invite.</p>
          </section>

          <figure className="landing-enter overflow-hidden rounded-2xl border border-border bg-surface shadow-menu lg:col-start-2 lg:row-start-1">
            <Image src="/canvas-preview.svg" width={640} height={272} className="h-auto w-full"
              alt="Canvasly board preview with a rectangle linked to a diamond and a collaborator’s cursor." />
          </figure>
        </section>

        <section aria-label="Canvasly features">
          <ul className="grid gap-3 sm:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-2xl border border-border bg-surface p-4 motion-safe:transition-[transform,box-shadow] motion-safe:duration-150 motion-safe:ease-out motion-safe:hover:-translate-y-0.5 hover:shadow-menu">
                <span className="mb-2 grid size-10 place-items-center rounded-xl bg-surface-active text-text-strong"><Icon aria-hidden="true" className="size-5" /></span>
                <h2 className="font-semibold text-text-strong">{title}</h2>
                <p className="mt-1 text-base text-text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
        <div className={`${CONTAINER} flex flex-col gap-3 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Wordmark /><p className="text-sm text-text-muted">Draw, plan, and share ideas together.</p></div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-text-muted [&_a]:rounded [&_a:hover]:underline">
            <a href={REPOSITORY}>GitHub</a>
            <Link prefetch={false} href="/privacy">Privacy</Link>
            <Link prefetch={false} href="/terms">Terms</Link>
            <a href={`${REPOSITORY}/issues`}>Contact</a>
          </nav>
          <p className="text-sm text-text-muted">© {new Date().getFullYear()} Canvasly</p>
        </div>
      </footer>
    </div>
  );
}
