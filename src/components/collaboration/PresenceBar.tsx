"use client";

import { identityForeground } from "@/lib/identity";
import { useState } from "react";
import { Check, Copy, Eye, Share2, Users } from "lucide-react";
import { usePresence } from "@/hooks/usePresence";
import { useRoomStore, type ConnectionStatus } from "@/lib/store/roomStore";
import { toast } from "@/lib/store/toastStore";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ShareDialog } from "@/components/rooms/ShareDialog";

const STATUS: Record<ConnectionStatus, { dot: string; label: string }> = {
  live: { dot: "bg-success", label: "Live" },
  connecting: { dot: "bg-warning animate-pulse", label: "Connecting…" },
  offline: { dot: "bg-danger animate-pulse", label: "Reconnecting…" },
  idle: { dot: "bg-text-muted", label: "" },
};

/** Avatar circle: fixed 36px, initials centered, max 2 chars, 11px font. */
function initialsFor(raw: string): string {
  return raw.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "?";
}

/** Desktop room code button. */
export function RoomPill() {
  const roomId = useRoomStore((s) => s.roomId);
  const [copied, setCopied] = useState(false);

  if (!roomId) return null;

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopied(true);
      toast("Room code copied", "success");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast("Couldn’t copy the room code", "error");
    }
  };

  return (
    <button
      onClick={() => void copyRoomCode()}
      aria-label={`Copy room code ${roomId}`}
      title="Copy room code"
      className="pointer-events-auto hidden h-9 min-w-0 max-w-[14rem] items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-muted shadow-toolbar transition-colors hover:text-text-strong lg:flex"
    >
      <span className="truncate font-mono">{roomId}</span>
      {copied
        ? <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
        : <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden />}
    </button>
  );
}

/** Connection status, other collaborators, and the Share action. */
export function PresenceCluster({ canEdit = true }: { canEdit?: boolean }) {
  const roomId = useRoomStore((s) => s.roomId);
  const status = useRoomStore((s) => s.status);
  const peers = usePresence();
  const [shareOpen, setShareOpen] = useState(false);

  const s = STATUS[status];
  const collaborators = peers.filter((peer) => !peer.isSelf);
  const visible = collaborators.slice(0, 4);
  const overflow = collaborators.length - visible.length;
  const presence = status === "live" ? `Live, ${peers.length} ${peers.length === 1 ? "person" : "people"}` : s.label;

  return (
    <TooltipProvider delayDuration={300}>
      <div className="pointer-events-auto flex max-w-full items-center gap-2">
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{presence}</div>
      {status !== "idle" && <div
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-2.5"
        aria-hidden="true"
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} aria-hidden />
        <span className="text-xs text-text-muted">{s.label}</span>
        {status === "live" && (
          <span className="flex items-center gap-1 text-xs tabular-nums text-text-muted">
            <Users className="h-3.5 w-3.5" aria-hidden />
            {peers.length}
          </span>
        )}
      </div>}

      {!canEdit && (
        <span
          className="hidden items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text-muted sm:flex"
          title="You have view-only access to this board"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden />
          <span>View only</span>
        </span>
      )}

      {visible.length > 0 && <div className="hidden min-[1280px]:flex -space-x-2" role="group" aria-label="Other people in this room">
        {visible.map((p, i) => (
          <Tooltip key={p.clientId}>
            <TooltipTrigger asChild>
              <div
                role="img"
                aria-label={`${p.user.name}`}
                className={`relative flex h-9 w-9 items-center justify-center rounded-full border-2 text-[11px] font-semibold leading-none text-white shadow-sm transition-transform hover:z-20 hover:scale-110 border-surface`}
                style={{ backgroundColor: p.user.color, color: identityForeground(p.user.color), zIndex: visible.length - i }}
              >
                {initialsFor(p.user.initials)}
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom">{`${p.user.name}`}</TooltipContent>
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
      </div>}

      {/* Share — opens the share/permissions dialog; label drops to icon-only */}
      {roomId && (
        <>
          <button
            onClick={() => setShareOpen(true)}
            aria-label="Share board and manage access"
            aria-haspopup="dialog"
            aria-expanded={shareOpen}
            title="Share board"
            className="flex h-9 max-md:h-11 max-md:min-w-11 shrink-0 items-center gap-1.5 rounded-full bg-text-strong px-3 text-xs font-semibold text-surface transition-opacity hover:opacity-85"
          >
            <Share2 className="h-4 w-4" aria-hidden />
            {/* Label only ≥1536px; icon-only (with aria-label) below that. */}
            <span className="hidden min-[1536px]:inline">Share</span>
          </button>
          <ShareDialog roomId={roomId} open={shareOpen} onOpenChange={setShareOpen} />
        </>
      )}
      </div>
    </TooltipProvider>
  );
}
