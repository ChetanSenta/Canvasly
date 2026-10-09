"use client";

import { useRef } from "react";
import Canvas from "@/components/Canvas";
import TopNavigation from "@/components/TopNavigation";
import LeftPropertiesPanel from "@/components/LeftPropertiesPanel";
import BottomControls from "@/components/BottomControls";
import LibraryPanel from "@/components/LibraryPanel";

export default function Home() {
  const stageRef = useRef<any>(null);

  return (
    <main className="h-screen w-screen flex flex-col overflow-hidden bg-white">
      {/* Top Navigation - Menu, Toolbar, Share */}
      <TopNavigation stageRef={stageRef} />

      {/* Main canvas area */}
      <Canvas canvasStageRef={stageRef} />

      {/* Left Sidebar - Properties Panel */}
      <LeftPropertiesPanel />

      {/* Bottom Controls - Zoom, Undo/Redo, Help */}
      <BottomControls />

      {/* Library Panel */}
      <LibraryPanel />
    </main>
  );
}
