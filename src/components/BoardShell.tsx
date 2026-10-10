"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { TopToolbar } from "@/components/toolbars/TopToolbar";
import { BottomPill } from "@/components/toolbars/BottomPill";
import { PresenceBar } from "@/components/collaboration/PresenceBar";
import { LeftPanel } from "@/components/sidebars/LeftPanel";
import { LiveCursors } from "@/components/canvas/LiveCursors";
import { LaserLayer } from "@/components/canvas/LaserLayer";
import { enterRoom, leaveRoom } from "@/lib/collab/room";
import { useThemeStore } from "@/lib/store/themeStore";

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

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-canvas">
      <CanvasStage />
      <TopToolbar />
      <BottomPill />
      <PresenceBar />
      <LeftPanel />
      <LiveCursors />
      <LaserLayer />
    </main>
  );
}
