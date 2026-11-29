"use client";

import { usePresence } from "@/hooks/usePresence";
import { identityForeground } from "@/lib/identity";
import { useUIStore } from "@/lib/store/uiStore";

/**
 * Remote pointers (Phase 9): awareness cursors in world coords, rendered
 * through this client's own viewport. Overlay only — never eats pointer
 * events.
 */
export function LiveCursors() {
  const peers = usePresence();
  const zoom = useUIStore((s) => s.viewport.zoom);
  const vpX = useUIStore((s) => s.viewport.x);
  const vpY = useUIStore((s) => s.viewport.y);

  const cursors = peers.filter((p) => p.cursor !== null && !p.isSelf);
  if (cursors.length === 0) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-overlay overflow-hidden">
      {cursors.map((p) => {
        const cursor = p.cursor;
        if (!cursor) return null;
        return (
          <div
            key={p.clientId}
            data-testid="remote-cursor"
            className="absolute top-0 left-0"
            style={{
              transform: `translate(${cursor.x * zoom + vpX}px, ${cursor.y * zoom + vpY}px)`,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path
                d="M1.5 1.5 L14.5 6.5 L8.8 8.8 L6.5 14.5 Z"
                fill={p.user.color}
                stroke="#ffffff"
                strokeWidth="1"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className="absolute left-4 top-3.5 whitespace-nowrap rounded-lg px-2 py-0.5 text-[11px] font-medium text-white shadow-sm"
              style={{ backgroundColor: p.user.color, color: identityForeground(p.user.color) }}
            >
              {p.user.name}
            </span>
          </div>
        );
      })}
    </div>
  );
}
