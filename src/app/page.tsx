"use client";

import dynamic from "next/dynamic";
import { TopToolbar } from "@/components/toolbars/TopToolbar";
import { BottomPill } from "@/components/toolbars/BottomPill";
import { TopRightAvatars } from "@/components/toolbars/TopRightAvatars";
import { LeftPanel } from "@/components/sidebars/LeftPanel";

// Dyn-import Konva to avoid SSR 'window is not defined' errors
const CanvasStage = dynamic(
  () => import("@/components/canvas/CanvasStage").then(m => m.CanvasStage),
  { ssr: false }
);

export default function App() {
  return (
    <main className="relative w-screen h-screen overflow-hidden bg-canvas">
      <CanvasStage />
      <TopToolbar />
      <BottomPill />
      <TopRightAvatars />
      <LeftPanel />
    </main>
  );
}
