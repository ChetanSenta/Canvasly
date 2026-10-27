"use client";

import { useState } from "react";
import { Check, Copy, Link2, Users } from "lucide-react";
import { usePresence } from "@/hooks/usePresence";
import { useRoomStore } from "@/lib/store/roomStore";
import { toast } from "@/lib/store/toastStore";

const STATUS = {
  live: { dot: "bg-success", label: "Live" },
  connecting: { dot: "bg-warning animate-pulse", label: "Connecting…" },
  offline: { dot: "bg-danger animate-pulse", label: "Reconnecting…" },
  idle: { dot: "bg-text-muted", label: "" },
} as const;

function shareUrl(roomId: string): string {
  if (typeof window === "undefined") return roomId;
  return `${window.location.origin}/r/${roomId}`;
}

/**
 * Top-right room presence: click-to-copy room link, connection status
 * (with collaborator count), stacked avatars with names on hover, and a
 * clear Share button.
 */
export function PresenceBar() {
  const roomId = useRoomStore((s) => s.roomId);
  const status = useRoomStore((s) => s.status);
  const peers = usePresence();
  const [copied, setCopied] = useState(false);

  if (!roomId) return null;
  const s = STATUS[status];
  const visible = peers.slice(0, 5);
  const overflow = peers.length - visible.length;
  const others = peers.filter((p) => !p.isSelf).length;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl(roomId));
      setCopied(true);
      toast("Link copied — invite someone to this board", "success");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast("Couldn't copy the link — clipboard is unavailable", "error");
    }
  };

  return (
    <div className="absolute right-4 top-4 z-panel flex max-w-[calc(100vw-2rem)] items-center gap-2 md:gap-3">
      {/* Room name — click to copy the invite link */}
      <button
        onClick={() => void copyLink()}
        aria-label={`Copy invite link for room ${roomId}`}
        title="Copy invite link"
        className="hidden items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-muted shadow-toolbar transition-colors hover:text-text-strong md:flex"
      >
        <span className="font-mono">{roomId}</span>
        {copied ? <Check className="h-3.5 w-3.5 text-success" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      </button>

      {/* Connection status + collaborator count */}
      <div
        className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1.5"
        role="status"
        aria-label={`${s.label}${others > 0 ? `, ${others} collaborator${others === 1 ? "" : "s"} online` : ""}`}
      >
        <span className={`h-2 w-2 rounded-full ${s.dot}`} aria-hidden />
        <span className="text-xs text-text-muted">{s.label}</span>
        {status === "live" && (
          <span className="flex items-center gap-1 text-xs text-text-muted">
            <Users className="h-3.5 w-3.5" aria-hidden />
            {peers.length}
          </span>
        )}
      </div>

      {/* Stacked avatars — names on hover/focus */}
      <div className="flex -space-x-2" role="group" aria-label="People in this room">
        {visible.map((p, i) => (
          <div
            key={p.clientId}
            title={`${p.user.name}${p.isSelf ? " (you)" : ""}`}
            aria-label={`${p.user.name}${p.isSelf ? " (you)" : ""}`}
            tabIndex={0}
            className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold text-white shadow-sm transition-transform hover:z-20 hover:scale-110 ${
              p.isSelf ? "border-border-active" : "border-surface"
            }`}
            style={{ backgroundColor: p.user.color, zIndex: visible.length - i }}
          >
            {p.isSelf ? "YOU" : p.user.initials}
          </div>
        ))}
        {overflow > 0 && (
          <div
            title={`${overflow} more`}
            className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-surface-2 text-xs font-semibold text-text-muted shadow-sm"
          >
            +{overflow}
          </div>
        )}
      </div>

      {/* Share */}
      <button
        onClick={() => void copyLink()}
        aria-label="Copy share link"
        title="Copy share link"
        className="flex h-9 items-center gap-1.5 rounded-full bg-text-strong px-3 text-xs font-semibold text-surface transition-opacity hover:opacity-85"
      >
        {copied ? <Check className="h-4 w-4" aria-hidden /> : <Link2 className="h-4 w-4" aria-hidden />}
        <span className="hidden sm:inline">{copied ? "Copied!" : "Share"}</span>
      </button>
    </div>
  );
}
