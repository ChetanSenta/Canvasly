"use client";

import { TopToolbar } from "@/components/toolbars/TopToolbar";
import { RoomPill, PresenceCluster } from "@/components/collaboration/PresenceBar";

/**
 * One top bar for the whole app: a 3-column grid (1fr auto 1fr) so the
 * tool strip is optically centered and can never overlap the side groups.
 *
 * - Left column: room-name pill (click to copy invite link). Hidden below
 *   lg — the toolbar's More menu exposes room info + copy link there.
 * - Middle column: the tool strip (moves to the bottom of the screen as a
 *   scrollable bar below md; TopToolbar handles that itself).
 * - Right column: Live pill + avatars + Share. The Share label collapses
 *   to icon-only below xl; the Live pill collapses to dot+count below xl
 *   and hides below lg.
 *
 * The Tool Settings panel starts below this bar (top offset ≥ bar height)
 * so the left column is always clear.
 */
export function TopBar({ onShowShortcuts, onShowPalette }: {
  onShowShortcuts?: () => void;
  onShowPalette?: () => void;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-toolbar">
      {/* Tight padding/gaps below lg: at 768px the full strip (~690px) +
          the Share button must fit side-by-side with no scrolling. */}
      <div className="grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 lg:gap-3 lg:px-4">
        <div className="flex min-w-0 items-center justify-start">
          <RoomPill />
        </div>
        <div className="flex min-w-0 items-center justify-center">
          <TopToolbar onShowShortcuts={onShowShortcuts} onShowPalette={onShowPalette} />
        </div>
        {/* No min-w-0 here: the right column must keep its min-content width
            so the Share button is never pushed out of the viewport; the strip
            (overflow-x-auto) absorbs any squeeze instead. */}
        <div className="flex items-center justify-end gap-2">
          <PresenceCluster />
        </div>
      </div>
    </div>
  );
}
