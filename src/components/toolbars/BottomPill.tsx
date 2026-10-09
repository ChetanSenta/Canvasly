"use client";

import { Minus, Plus, RotateCcw, RotateCw } from "lucide-react";
import { useUIStore } from "@/lib/store/uiStore";
import { MIN_ZOOM, MAX_ZOOM } from "@/lib/geometry";

export function BottomPill() {
  const viewport = useUIStore((s) => s.viewport);
  const setViewport = useUIStore((s) => s.setViewport);

  const zoomPercent = Math.round(viewport.zoom * 100);

  const handleZoomOut = () => setViewport({ zoom: Math.max(viewport.zoom / 1.1, MIN_ZOOM) });
  const handleZoomIn = () => setViewport({ zoom: Math.min(viewport.zoom * 1.1, MAX_ZOOM) });
  const handleResetView = () => setViewport({ x: 0, y: 0, zoom: 1 });

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center bg-surface border border-border shadow-md rounded-2xl p-1 gap-1 text-text-muted">
      <button disabled aria-label="Undo (Ctrl+Z)" className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-surface-2 hover:text-text-strong transition-colors cursor-not-allowed opacity-50">
        <RotateCcw className="w-4 h-4" />
      </button>
      <button disabled aria-label="Redo (Ctrl+Shift+Z)" className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-surface-2 hover:text-text-strong transition-colors cursor-not-allowed opacity-50">
        <RotateCw className="w-4 h-4" />
      </button>

      <div className="w-px h-5 bg-border mx-1" />

      <button onClick={handleZoomOut} aria-label="Zoom out" className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-surface-2 hover:text-text-strong transition-colors">
        <Minus className="w-4 h-4" />
      </button>
      <button onClick={handleResetView} aria-label="Reset view to origin and 100%" title="Reset view" className="px-2 h-8 rounded-xl flex items-center justify-center hover:bg-surface-2 font-medium text-xs hover:text-text-strong transition-colors min-w-[3rem]">
        {zoomPercent}%
      </button>
      <button onClick={handleZoomIn} aria-label="Zoom in" className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-surface-2 hover:text-text-strong transition-colors">
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}
