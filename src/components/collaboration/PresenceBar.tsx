"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { usePresence } from "@/hooks/usePresence";
import { useRoomStore } from "@/lib/store/roomStore";

const STATUS: Record<string, { dot: string; label: string }> = {
  live: { dot: "bg-success", label: "Live" },
  connecting: { dot: "bg-warning animate-pulse", label: "Connecting…" },
  offline: { dot: "bg-text-muted", label: "Offline" },
  idle: { dot: "bg-text-muted", label: "" },
};

/**
 * Top-right room presence (Phase 9): connection status, peer avatars from
 * awareness, and a copy-link button (replaces the static avatar placeholder).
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

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (permissions) — ignore; the URL bar works too.
    }
  };

  return (
    <div className="absolute top-4 right-4 z-50 flex items-center gap-3">
      <span className="text-xs text-text-muted hidden md:inline font-mono">{roomId}</span>

      <div className="flex items-center gap-1.5 bg-surface border border-border rounded-full px-2.5 py-1.5">
        <span className={`w-2 h-2 rounded-full ${s.dot}`} aria-hidden />
        <span className="text-xs text-text-muted">{s.label}</span>
      </div>

      <div className="flex -space-x-2">
        {visible.map((p, i) => (
          <div
            key={p.clientId}
            title={p.isSelf ? `${p.user.name} (you)` : p.user.name}
            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white border-2 shadow-sm relative ${
              p.isSelf ? "border-border-active" : "border-surface"
            }`}
            style={{ backgroundColor: p.user.color, zIndex: visible.length - i }}
          >
            {p.isSelf ? "YOU" : p.user.initials}
          </div>
        ))}
        {overflow > 0 && (
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-text-muted bg-surface-2 border-2 border-surface shadow-sm">
            +{overflow}
          </div>
        )}
      </div>

      <button
        onClick={() => void copyLink()}
        aria-label="Copy invite link"
        title="Copy invite link"
        className="w-8 h-8 rounded-full bg-surface border border-border flex items-center justify-center text-text-muted hover:text-text-strong hover:bg-surface-2 transition-colors"
      >
        {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
      </button>
    </div>
  );
}
