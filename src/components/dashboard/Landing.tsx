import Link from "next/link";
import { ArrowRight, Cloud, Share2, Users } from "lucide-react";
import { JoinRoomForm } from "@/components/rooms/JoinRoomForm";

const FEATURES = [
  { icon: Cloud, title: "Boards that persist", body: "Saves to Postgres as you draw — reload anywhere." },
  { icon: Share2, title: "Share by link or ID", body: "Public links or invite-only rooms with roles." },
  { icon: Users, title: "Guests welcome", body: "Open a public link and draw without an account." },
];

export function Landing({ dbReady }: { dbReady: boolean }) {
  return (
    <main className="h-dvh overflow-y-auto bg-canvas text-text">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Link href="/" className="flex items-center gap-2">
          <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-text-strong text-surface">
            <span className="text-base font-black">L</span>
          </span>
          <span className="text-sm font-semibold text-text-strong">live_board<span className="sr-only"> home</span></span>
        </Link>
        <nav className="flex items-center gap-2">
          <Link
            href="/login"
            className="flex h-9 items-center rounded-lg px-3 text-sm font-medium text-text-muted transition-colors hover:bg-surface-2 hover:text-text-strong"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="flex h-9 items-center rounded-lg bg-text-strong px-3.5 text-sm font-medium text-surface transition-opacity hover:opacity-90"
          >
            Create account
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pt-16">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
            Real-time collaborative whiteboard
          </div>
          <h1 className="max-w-xl text-4xl font-semibold leading-tight tracking-tight text-text-strong sm:text-5xl">
            Think together on an
            <span className="text-text-muted"> infinite canvas.</span>
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-text-muted">
            Draw, diagram and brainstorm with your team in real time. No install,
            no friction — share a link, or invite people to a private board.
          </p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href="/signup"
              className="flex h-11 items-center justify-center gap-2 rounded-xl bg-text-strong px-5 text-sm font-semibold text-surface transition-opacity hover:opacity-90"
            >
              Start for free
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/login"
              className="flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-text-strong transition-colors hover:bg-surface-2"
            >
              I have an account
            </Link>
          </div>

          {!dbReady && (
            <p className="max-w-lg rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
              Database not configured. Joining and account features are disabled until
              DATABASE_URL is set and migrated — see README.md.
            </p>
          )}

          <ul className="grid gap-3 pt-2 sm:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="space-y-1.5 rounded-xl border border-border bg-surface p-3">
                <Icon className="h-4 w-4 text-text-muted" aria-hidden />
                <p className="text-xs font-semibold text-text-strong">{title}</p>
                <p className="text-[11px] leading-relaxed text-text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-menu sm:p-6">
            <h2 className="text-base font-semibold text-text-strong">Join a board</h2>
            <p className="mt-1 text-sm text-text-muted">
              Paste a room ID or share link. Public boards let you draw as a guest.
            </p>
            <JoinRoomForm className="mt-4" />
            <div className="mt-4 flex items-center gap-2 text-xs text-text-muted">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
            <Link
              href="/signup"
              className="mt-4 flex h-10 items-center justify-center rounded-lg border border-border bg-surface-2 text-sm font-medium text-text-strong transition-colors hover:bg-surface-active"
            >
              Create an account to save boards
            </Link>
          </div>
          <p className="px-2 text-center text-xs text-text-muted">
            Private boards require sign-in and an invite. Guests get a random display name.
          </p>
        </div>
      </section>
    </main>
  );
}
