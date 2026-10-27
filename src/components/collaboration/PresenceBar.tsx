"use client";

import { useState } from "react";
import { Check, Copy, Link2, Users } from "lucide-react";
import { usePresence } from "@/hooks/usePresence";
import { useRoomStore, type ConnectionStatus } from "@/lib/store/roomStore";
import { toast } from "@/lib/store/toastStore";
import { copyInviteLink } from "@/lib/share";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const STATUS: Record<ConnectionStatus, { dot: string; label: string }> = {
  live: { dot: "bg-success", label: "Live" },
  connecting: { dot: "bg-warning animate-pulse", label: "Connecting…" },
  offline: { dot: "bg-danger animate-pulse", label: "Reconnecting…" },
  idle: { dot: "bg-text-muted", label: "" },
};

/** Avatar circle: fixed 36px, initials centered, max 2 chars, 11px font. */
function initialsFor(isSelf: boolean, raw: string): string {
  const text = isSelf ? "Y" : raw; // "YOU" → "Y"
  return text.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "?";
}

async function copyWithToast(roomId: string, setCopied: (v: boolean) => void): Promise<void> {
  const ok = await copyInviteLink(roomId);
  if (ok) {
    setCopied(true);
    toast("Link copied — invite someone to this board", "success");
    setTimeout(() => setCopied(false), 1500);
  } else {
    toast("Couldn't copy the link — clipboard is unavailable", "error");
  }
}

/**
 * Left-column top-bar item: the room name pill. Click copies the invite
 * link. Hidden below lg — the toolbar's More menu exposes "Copy invite
 * link" + connection status on smaller screens.
 */
export function RoomPill() {
  const roomId = useRoomStore((s) => s.roomId);
  const [copied, setCopied] = useState(false);

  if (!roomId) return null;

  return (
    <button
      onClick={() => void copyWithToast(roomId, setCopied)}
      aria-label={`Copy invite link for room ${roomId}`}
      title="Copy invite link"
      className="pointer-events-auto hidden min-w-0 max-w-[14rem] items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-muted shadow-toolbar transition-colors hover:text-text-strong lg:flex"
    >
      <span className="truncate font-mono">{roomId}</span>
      {copied
        ? <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
        : <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden />}
    </button>
  );
}

/**
 * Right-column top-bar items: connection status + collaborator count,
 * stacked avatars (full names on hover), and the Share button.
 *
 * Narrow-viewport degradation ladder (all computed against the ~730px
 * tool strip in a 1fr auto 1fr grid):
 *   ≥1536px  full (Live label + avatars + Share label)
 *   ≥1440px  Share label drops to icon-only
 *   ≥1280px  Live label drops to dot+count; avatars appear (max 4)
 *   ≥1024px  Live pill visible (dot+count); room pill in left column
 *   <1024px  Live pill + room pill hidden — More menu has room info,
 *            copy-link and status instead
 */
export function PresenceCluster() {
  const roomId = useRoomStore((s) => s.roomId);
  const status = useRoomStore((s) => s.status);
  const peers = usePresence();
  const [copied, setCopied] = useState(false);

  const s = STATUS[status];
  const visible = peers.slice(0, 4);
  const overflow = peers.length - visible.length;
  const others = peers.filter((p) => !p.isSelf).length;

  return (
    <TooltipProvider delayDuration={300}>
      <div className="pointer-events-auto flex max-w-full items-center gap-2">
      {/* Connection status + collaborator count (dot+count below xl, hidden below lg) */}
      <div
        className="hidden items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1.5 lg:flex"
        role="status"
        aria-label={`${s.label}${others > 0 ? `, ${others} collaborator${others === 1 ? "" : "s"} online` : ""}`}
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} aria-hidden />
        {/* Text label only ≥1440px; below that the pill is dot + count. */}
        <span className="hidden text-xs text-text-muted min-[1440px]:inline">{s.label}</span>
        {status === "live" && (
          <span className="flex items-center gap-1 text-xs tabular-nums text-text-muted">
            <Users className="h-3.5 w-3.5" aria-hidden />
            {peers.length}
          </span>
        )}
      </div>

      {/* Stacked avatars — 36px circles, full names on hover/focus.
          Hidden below 1280px so the right column can't collide with the
          centered tool strip at 1024–1279px (the Live pill + count still
          communicates presence there). */}
      <div className="hidden min-[1280px]:flex -space-x-2" role="group" aria-label="People in this room">
        {visible.map((p, i) => (
          <Tooltip key={p.clientId}>
            <TooltipTrigger asChild>
              <div
                tabIndex={0}
                aria-label={`${p.user.name}${p.isSelf ? " (you)" : ""}`}
                className={`relative flex h-9 w-9 items-center justify-center rounded-full border-2 text-[11px] font-semibold leading-none text-white shadow-sm transition-transform hover:z-20 hover:scale-110 focus-visible:z-20 focus-visible:scale-110 ${
                  p.isSelf ? "border-border-active" : "border-surface"
                }`}
                style={{ backgroundColor: p.user.color, zIndex: visible.length - i }}
              >
                {initialsFor(p.isSelf, p.user.initials)}
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom">{`${p.user.name}${p.isSelf ? " (you)" : ""}`}</TooltipContent>
          </Tooltip>
        ))}
        {overflow > 0 && (
          <div
            title={`${overflow} more`}
            className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-surface bg-surface-2 text-[11px] font-semibold tabular-nums text-text-muted shadow-sm"
          >
            +{overflow}
          </div>
        )}
      </div>

      {/* Share — label drops to icon-only on narrow screens */}
      {roomId && (
        <button
          onClick={() => void copyWithToast(roomId, setCopied)}
          aria-label="Copy share link"
          title="Copy share link"
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-text-strong px-3 text-xs font-semibold text-surface transition-opacity hover:opacity-85"
        >
          {copied ? <Check className="h-4 w-4" aria-hidden /> : <Link2 className="h-4 w-4" aria-hidden />}
          {/* Label only ≥1536px; icon-only (with aria-label) below that. */}
          <span className="hidden min-[1536px]:inline">{copied ? "Copied!" : "Share"}</span>
        </button>
      )}
      </div>
    </TooltipProvider>
  );
}
