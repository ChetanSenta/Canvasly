"use client";

import { TopToolbar } from "@/components/toolbars/TopToolbar";
import { RoomPill, PresenceCluster } from "@/components/collaboration/PresenceBar";
import { UserMenu } from "@/components/auth/UserMenu";
import type { BoardUser } from "@/lib/user";

/** Board header with room information, tools, and collaboration controls. */
export function TopBar({
  user,
  isGuest,
  canEdit,
  nextPath,
  onShowShortcuts,
}: {
  user: BoardUser | null;
  isGuest: boolean;
  canEdit: boolean;
  nextPath: string;
  onShowShortcuts?: () => void;
}) {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-toolbar">
      <div className="grid h-14 grid-cols-[minmax(0,1fr)_minmax(0,max-content)_minmax(max-content,1fr)] items-center gap-2 px-2 lg:gap-3 lg:px-4">
        <div className="flex min-w-0 items-center justify-start">
          <RoomPill />
        </div>
        <div className="flex min-w-0 items-center justify-center">
          <TopToolbar onShowShortcuts={onShowShortcuts} />
        </div>
        {/* No min-w-0 here: the right column must keep its min-content width
            so the Share button is never pushed out of the viewport; the strip
            (overflow-x-auto) absorbs any squeeze instead. */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2">
          <PresenceCluster canEdit={canEdit} />
          <UserMenu user={user} isGuest={isGuest} nextPath={nextPath} />
        </div>
      </div>
    </header>
  );
}
