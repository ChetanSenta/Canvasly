"use client";

import { useCanvasStore } from "@/lib/store/canvasStore.new";
import { Plus, Minus, RotateCcw, RotateCw } from "lucide-react";

export default function ZoomControls() {
  const { viewport, setViewport, undo, redo, canUndo, canRedo } = useCanvasStore();

  const handleZoomIn = () => {
    const newZoom = Math.min(viewport.zoom * 1.2, 5);
    setViewport({ zoom: newZoom });
  };

  const handleZoomOut = () => {
    const newZoom = Math.max(viewport.zoom / 1.2, 0.1);
    setViewport({ zoom: newZoom });
  };

  const handleResetZoom = () => {
    setViewport({ zoom: 1 });
  };

  return (
    <div className="flex items-center gap-1 bg-white rounded-lg shadow-md border border-neutral-200 px-1 py-1">
      <button
        onClick={handleZoomOut}
        className="p-2 rounded hover:bg-neutral-100 transition-colors"
        title="Zoom out"
      >
        <Minus className="w-4 h-4" />
      </button>

      <button
        onClick={handleResetZoom}
        className="px-3 py-1 min-w-[50px] text-center text-sm font-medium hover:bg-neutral-100 rounded transition-colors"
        title="Reset zoom"
      >
        {Math.round(viewport.zoom * 100)}%
      </button>

      <button
        onClick={handleZoomIn}
        className="p-2 rounded hover:bg-neutral-100 transition-colors"
        title="Zoom in"
      >
        <Plus className="w-4 h-4" />
      </button>

      <div className="w-px h-6 bg-neutral-200 mx-1" />

      <button
        onClick={undo}
        disabled={!canUndo()}
        className={`p-2 rounded transition-colors ${
          canUndo() ? "hover:bg-neutral-100" : "opacity-30 cursor-not-allowed"
        }`}
        title="Undo (Ctrl+Z)"
      >
        <RotateCcw className="w-4 h-4" />
      </button>

      <button
        onClick={redo}
        disabled={!canRedo()}
        className={`p-2 rounded transition-colors ${
          canRedo() ? "hover:bg-neutral-100" : "opacity-30 cursor-not-allowed"
        }`}
        title="Redo (Ctrl+Shift+Z)"
      >
        <RotateCw className="w-4 h-4" />
      </button>
    </div>
  );
}
