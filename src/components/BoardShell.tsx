"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect } from "react";
import { TopToolbar } from "@/components/toolbars/TopToolbar";
import { PresenceBar } from "@/components/collaboration/PresenceBar";
import { LeftPanel } from "@/components/sidebars/LeftPanel";
import { ZoomHistoryBar } from "@/components/toolbars/ZoomHistoryBar";
import { LiveCursors } from "@/components/canvas/LiveCursors";
import { LaserLayer } from "@/components/canvas/LaserLayer";
import { enterRoom, leaveRoom } from "@/lib/collab/room";
import { useThemeStore } from "@/lib/store/themeStore";
import { useUIStore } from "@/lib/store/uiStore";
import { LibraryPanel } from "@/features/library/LibraryPanel";
import { useLibraryHotkeys } from "@/features/library/insert";
import { libraryAdapter } from "@/features/library/adapter";

// Dyn-import Konva to avoid SSR 'window is not defined' errors
const CanvasStage = dynamic(
  () => import("@/components/canvas/CanvasStage").then(m => m.CanvasStage),
  { ssr: false }
);

/** The whiteboard for one room (Phase 9): binds the doc/provider on mount. */
export function BoardShell({ roomId }: { roomId: string }) {
  useEffect(() => {
    enterRoom(roomId);
    return () => leaveRoom();
  }, [roomId]);

  // Theme (Phase 13): stored choice, else system preference.
  useEffect(() => {
    useThemeStore.getState().init();
  }, []);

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
    <main className="relative w-screen h-screen overflow-hidden bg-canvas">
      <CanvasStage />
      <TopToolbar />
      <PresenceBar />
      <LeftPanel />
      <ZoomHistoryBar />
      <LibraryPanel
        key={libraryPanel.open ? libraryPanel.tab : "closed"}
        adapter={libraryAdapter}
        open={libraryPanel.open}
        initialTab={libraryPanel.tab}
        onClose={() => setLibraryPanel({ open: false })}
        onArmShape={armShape}
      />
      <LiveCursors />
      <LaserLayer />
    </main>
  );
}
