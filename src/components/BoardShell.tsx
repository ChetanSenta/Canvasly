"use client";

import { CANVAS_ID, isCanvasShortcut } from "@/lib/canvasKeyboard";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { TopBar } from "@/components/toolbars/TopBar";
import { LeftPanel } from "@/components/sidebars/LeftPanel";
import { ZoomHistoryBar } from "@/components/toolbars/ZoomHistoryBar";
import { LiveCursors } from "@/components/canvas/LiveCursors";
import { EmptyState } from "@/components/canvas/EmptyState";
import { JoiningSkeleton } from "@/components/JoiningSkeleton";
import { Toasts } from "@/components/ui/Toasts";
import { useConnectionToasts } from "@/hooks/useConnectionToasts";
import { enterRoom, leaveRoom, setLocalCursor } from "@/lib/collab/room";
import { bindSnapshotPersistence, disposeSnapshotPersistence } from "@/lib/collab/snapshot";
import { useBoardAnnouncements } from "@/lib/store/boardAnnouncements";
import { screenToWorld } from "@/lib/geometry";
import { useUIStore } from "@/lib/store/uiStore";
import { useLibraryHotkeys } from "@/features/library/insert";
import { libraryAdapter } from "@/features/library/adapter";
import { guestIdentityFor, initialsForName } from "@/lib/identity";
import { canEdit as roleCanEdit, type RoomRole, type RoomVisibility } from "@/lib/rooms/permissions";
import type { LocalUser } from "@/lib/store/roomStore";
import type { BoardUser } from "@/lib/user";

// Dyn-import Konva to avoid SSR 'window is not defined' errors
const CanvasStage = dynamic(
  () => import("@/components/canvas/CanvasStage").then(m => m.CanvasStage),
  { ssr: false }
);

const LibraryPanel = dynamic(() => import("@/features/library/LibraryPanel").then((module) => module.LibraryPanel));
const ShortcutsDialog = dynamic(() => import("@/components/ui/ShortcutsDialog").then((module) => module.ShortcutsDialog));

function subscribeToNetwork(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

/** The whiteboard for one room (Phase 9): binds the doc/provider on mount. */
export function BoardShell({
  roomId,
  roomName,
  visibility,
  user,
  role,
  isGuest,
}: {
  roomId: string;
  roomName: string;
  visibility: RoomVisibility;
  user: BoardUser | null;
  role: RoomRole;
  isGuest: boolean;
}) {
  const [shortcuts, setShortcuts] = useState({ loaded: false, open: false });
  const setShortcutsOpen = useCallback((open: boolean) => setShortcuts((previous) => ({ loaded: previous.loaded || open, open })), []);
  const online = useSyncExternalStore(subscribeToNetwork, () => navigator.onLine, () => true);
  const canEdit = roleCanEdit(role);
  const announcement = useBoardAnnouncements();
  const selectionCount = useUIStore((state) => state.selectedIds.length);

  const localUser = useMemo<LocalUser>(
    () =>
      user
        ? {
            name: user.name,
            color: user.color,
            initials: initialsForName(user.name),
          }
        : guestIdentityFor(roomId),
    [user, roomId]
  );

  const localCursor = useRef({
    point: null as ReturnType<typeof screenToWorld> | null,
    lastSent: -Infinity,
    timer: null as ReturnType<typeof setTimeout> | null,
  });

  function publishCursor(point: ReturnType<typeof screenToWorld> | null) {
    const cursor = localCursor.current;
    if (point === null && cursor.point === null) return;
    cursor.point = point;

    if (point === null) {
      if (cursor.timer !== null) clearTimeout(cursor.timer);
      cursor.timer = null;
      setLocalCursor(null);
      return;
    }

    if (cursor.timer !== null) return;
    const send = () => {
      cursor.timer = null;
      cursor.lastSent = performance.now();
      setLocalCursor(cursor.point);
    };
    const delay = 40 - (performance.now() - cursor.lastSent);
    if (delay > 0) cursor.timer = setTimeout(send, delay);
    else send();
  }

  useEffect(() => {
    const cursor = localCursor.current;
    const persistence = enterRoom(roomId, localUser, { role, isGuest, roomName, visibility });
    void bindSnapshotPersistence({ roomId, canEdit, persistence });
    return () => {
      if (cursor.timer !== null) clearTimeout(cursor.timer);
      cursor.timer = null;
      cursor.point = null;
      cursor.lastSent = -Infinity;
      disposeSnapshotPersistence();
      leaveRoom();
    };
  }, [roomId, localUser, role, isGuest, roomName, visibility, canEdit]);

  // Viewers start in select mode; the store/API block writes regardless.
  useEffect(() => {
    if (!canEdit) useUIStore.getState().setActiveTool("select");
  }, [canEdit]);

  // Toast on connection lost / restored.
  useConnectionToasts();

  // "?" opens shortcuts help when keyboard focus is on the canvas.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isCanvasShortcut(event) && !event.ctrlKey && !event.metaKey && !event.altKey && event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setShortcutsOpen]);

  // ---- Shape & diagram library ----
  const libraryPanel = useUIStore((s) => s.libraryPanel);
  const setLibraryPanel = useUIStore((s) => s.setLibraryPanel);
  const openShapes = useCallback(
    () => setLibraryPanel({ open: true, tab: "shapes" }),
    [setLibraryPanel]
  );
  const openDiagrams = useCallback(
    () => setLibraryPanel({ open: true, tab: "diagrams" }),
    [setLibraryPanel]
  );
  useLibraryHotkeys({ onShapes: openShapes, onDiagrams: openDiagrams });

  /** Pick a shape to draw (arms the drag-to-size tool); null disarms. */
  const armShape = useCallback((shapeId: string | null) => {
    useUIStore.getState().setLibraryShape(shapeId);
    useUIStore.getState().setActiveTool(shapeId ? "library" : "select");
  }, []);

  return (
    <div
      className="relative h-dvh w-full overflow-hidden bg-canvas [&_button:enabled]:cursor-pointer"
      onPointerMove={(event) => {
        const surface = event.target instanceof Element
          ? event.target.closest("[data-board-cursor-surface]")
          : null;
        // Keep the last board position when the pointer moves to browser
        // chrome or board controls, including when switching tabs.
        if (!surface || !event.currentTarget.contains(surface)) return;

        const { left, top } = event.currentTarget.getBoundingClientRect();
        publishCursor(screenToWorld(
          event.clientX - left,
          event.clientY - top,
          useUIStore.getState().viewport,
        ));
      }}
      onPointerCancel={() => publishCursor(null)}
      onPointerUp={(event) => {
        if (event.pointerType === "touch") publishCursor(null);
      }}
    >
      <a href={`#${CANVAS_ID}`} className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-modal focus:rounded-md focus:bg-surface focus:p-2">Skip to canvas</a>
      <TopBar
        user={user}
        isGuest={isGuest}
        canEdit={canEdit}
        nextPath={`/r/${roomId}`}
        onShowShortcuts={() => setShortcutsOpen(true)}
      />
      <main>
        <h1 className="sr-only">{roomName}</h1>
        <CanvasStage />
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          <span key={announcement.sequence}>{announcement.message}</span>
        </div>
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {selectionCount === 1 ? "1 element selected" : `${selectionCount} elements selected`}
        </div>
        <EmptyState />
        <LeftPanel />
        <ZoomHistoryBar />
        <LibraryPanel
          key={libraryPanel.tab}
          adapter={libraryAdapter}
          open={libraryPanel.open}
          initialTab={libraryPanel.tab}
          onClose={() => setLibraryPanel({ open: false })}
          onArmShape={armShape}
        />
        <LiveCursors />
        <JoiningSkeleton />
        <div role="status" className="pointer-events-none absolute inset-x-4 bottom-36 z-panel flex justify-center">
          {!online && <p className="max-w-md rounded-xl border border-border-strong bg-surface px-3 py-2 text-center text-sm text-text-strong shadow-toolbar">
            You’re offline. Live updates resume when your connection returns.
          </p>}
        </div>
        <Toasts />
        {shortcuts.loaded && <ShortcutsDialog open={shortcuts.open} onOpenChange={setShortcutsOpen} />}
      </main>
    </div>
  );
}
