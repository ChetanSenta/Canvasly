"use client";

import { Minus, Plus, RotateCcw, RotateCw } from "lucide-react";
import { useUIStore } from "@/lib/store/uiStore";
import { useUndoStore, undo, redo } from "@/lib/collab/undo";
import { MIN_ZOOM, MAX_ZOOM } from "@/lib/geometry";

/**
 * Bottom-left history + zoom pill. Sits on z-bottombar, below the Tool
 * Settings panel (z-panel) in the stacking order, and the panel caps its
 * own height so the two never overlap. Zoom is clamped 10%–400%; the
 * percentage is a button that resets to 100%.
 */
export function ZoomHistoryBar() {
  const zoom = useUIStore((s) => s.viewport.zoom);
  const setViewport = useUIStore((s) => s.setViewport);
  const { canUndo, canRedo } = useUndoStore();
  const zoomPercent = Math.round(zoom * 100);

  const changeZoom = (delta: number) => setViewport({ zoom: zoom + delta });
  const resetZoom = () => setViewport({ x: 0, y: 0, zoom: 1 });

  // ⌘/Ctrl + wheel zoom is handled by CanvasStage's Stage onWheel (the
  // stage covers the whole viewport, and it anchors at the cursor) — do
  // not add a second window-level listener here or gestures double-fire.

  const buttonClass = "flex h-8 w-8 items-center justify-center rounded-xl transition-colors hover:bg-surface-2 hover:text-text-strong max-lg:h-11 max-lg:w-11 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-text-muted";

  return (
    <div
      role="group"
      aria-label="Undo, redo and zoom controls"
      className="fixed bottom-4 left-4 z-bottombar flex items-center gap-0.5 rounded-full border border-border bg-surface p-1 text-text-muted shadow-toolbar max-lg:bottom-24"
    >
      <button onClick={undo} disabled={!canUndo} aria-label="Undo (Ctrl/Cmd+Z)" title="Undo (Ctrl/Cmd+Z)" className={buttonClass}>
        <RotateCcw aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
      <button onClick={redo} disabled={!canRedo} aria-label="Redo (Ctrl/Cmd+Shift+Z)" title="Redo (Ctrl/Cmd+Shift+Z)" className={buttonClass}>
        <RotateCw aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
      <div className="mx-1 h-5 w-px bg-border" aria-hidden />
      <button onClick={() => changeZoom(-0.1)} disabled={zoom <= MIN_ZOOM} aria-label="Zoom out" title="Zoom out" className={buttonClass}>
        <Minus aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
      <button
        onClick={resetZoom}
        aria-label={`Reset zoom to 100% (currently ${zoomPercent}%)`}
        title="Reset zoom to 100%"
        className="min-w-12 rounded-xl px-1 py-2 text-xs font-medium tabular-nums transition-colors hover:bg-surface-2 hover:text-text-strong"
      >
        {zoomPercent}%
      </button>
      <button onClick={() => changeZoom(0.1)} disabled={zoom >= MAX_ZOOM} aria-label="Zoom in" title="Zoom in" className={buttonClass}>
        <Plus aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}
