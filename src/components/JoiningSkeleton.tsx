"use client";

import { useRoomStore } from "@/lib/store/roomStore";

/**
 * Skeleton shown while a room is first joining (WebRTC handshake). Fades
 * out as soon as the connection resolves. Purely presentational chrome —
 * the canvas mounts underneath and simply isn't drawn on yet.
 */
export function JoiningSkeleton() {
  const status = useRoomStore((s) => s.status);

  if (status !== "connecting") return null;

  return (
    <div
      aria-label="Joining room…"
      role="status"
      className="pointer-events-none absolute inset-0 z-toast flex flex-col items-center justify-center gap-6 bg-canvas/70 backdrop-blur-[2px] transition-opacity duration-200"
    >
      <div className="flex flex-col items-center gap-3">
        <div className="skeleton h-9 w-9 rounded-full" />
        <div className="skeleton h-3 w-40 rounded-full" />
        <div className="skeleton h-3 w-28 rounded-full" />
      </div>
      {/* Ghosted toolbar */}
      <div className="skeleton h-12 w-[min(92vw,30rem)] rounded-2xl" />
      <p className="text-xs text-text-muted">Joining room…</p>
    </div>
  );
}
