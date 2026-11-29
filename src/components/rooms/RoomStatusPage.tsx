import Link from "next/link";
import { Database, Lock, SearchX } from "lucide-react";
import { JoinRoomForm } from "@/components/rooms/JoinRoomForm";

const COPY = {
  "not-found": {
    icon: SearchX,
    title: "Room not found",
    body: "That room ID doesn't exist. Check the link or join another board below.",
  },
  private: {
    icon: Lock,
    title: "This board is private",
    body: "Only invited members can open this board. Ask the owner for an invite, or join another board.",
  },
  setup: {
    icon: Database,
    title: "Database not configured",
    body: "Set DATABASE_URL in .env.local, run the Drizzle migration, then restart the app. See README.md.",
  },
} as const;

export function RoomStatusPage({
  kind,
  signedIn,
  roomId,
}: {
  kind: keyof typeof COPY;
  signedIn: boolean;
  roomId?: string;
}) {
  const copy = COPY[kind];
  const Icon = copy.icon;
  const next = kind === "private" && roomId ? `/sign-in?next=${encodeURIComponent(`/r/${roomId}`)}` : "/sign-in";

  return (
    <main className="flex min-h-dvh items-center justify-center overflow-y-auto bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-border bg-surface p-6 shadow-menu sm:p-8">
        <div className="space-y-3 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-2 text-text-muted">
            <Icon className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="text-xl font-semibold text-text-strong">{copy.title}</h1>
          <p className="text-sm text-text-muted">{copy.body}</p>
        </div>

        {kind === "not-found" && (
          <div className="rounded-xl border border-border bg-surface-2 p-4">
            <JoinRoomForm />
          </div>
        )}

        {kind !== "setup" && (
          <div className="flex flex-col gap-2 sm:flex-row">
            {!signedIn && (
              <Link
                href={next}
                className="flex h-10 flex-1 items-center justify-center rounded-lg bg-text-strong px-4 text-sm font-medium text-surface transition-opacity hover:opacity-90"
              >
                {kind === "private" ? "Sign in to check access" : "Sign in to create a board"}
              </Link>
            )}
            <Link
              href="/"
              className="flex h-10 flex-1 items-center justify-center rounded-lg border border-border bg-surface px-4 text-sm font-medium text-text-strong transition-colors hover:bg-surface-2"
            >
              {signedIn ? "My boards" : "Back to home"}
            </Link>
          </div>
        )}

        {kind === "setup" && (
          <Link
            href="/"
            className="flex h-10 items-center justify-center rounded-lg border border-border bg-surface px-4 text-sm font-medium text-text-strong transition-colors hover:bg-surface-2"
          >
            Back to home
          </Link>
        )}
      </div>
    </main>
  );
}
