"use client";

import { Minus, Plus, RotateCcw, RotateCw } from "lucide-react";
import { useEffect } from "react";
import { useUIStore } from "@/lib/store/uiStore";
import { useUndoStore, undo, redo } from "@/lib/collab/undo";
import { MIN_ZOOM, MAX_ZOOM, zoomAroundPoint } from "@/lib/geometry";

export function ZoomHistoryBar() {
  const viewport = useUIStore((s) => s.viewport);
  const setViewport = useUIStore((s) => s.setViewport);
  const { canUndo, canRedo } = useUndoStore();
  const zoomPercent = Math.round(viewport.zoom * 100);

  const changeZoom = (delta: number) => {
    const next = Math.min(Math.max(viewport.zoom + delta, MIN_ZOOM), MAX_ZOOM);
    setViewport({ zoom: next });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        changeZoom(0.1);
      } else if (event.key === "-") {
        event.preventDefault();
        changeZoom(-0.1);
      } else if (event.key === "0") {
        event.preventDefault();
        setViewport({ x: 0, y: 0, zoom: 1 });
      } else if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      const scale = event.deltaY > 0 ? 0.9 : 1.1;
      setViewport(zoomAroundPoint(viewport, { x: window.innerWidth / 2, y: window.innerHeight / 2 }, scale));
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [setViewport, viewport]);

  const buttonClass = "flex h-8 w-8 items-center justify-center rounded-xl transition-colors hover:bg-surface-2 hover:text-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-35";

  return (
    <div className="fixed bottom-4 left-4 z-[70] flex w-65 items-center justify-between gap-0 rounded-full border border-border bg-surface p-1 text-text-muted shadow-lg">
      <button onClick={undo} disabled={!canUndo} aria-label="Undo (Ctrl/Cmd+Z)" className={buttonClass}>
        <RotateCcw className="h-[18px] w-[18px]" />
      </button>
      <button onClick={redo} disabled={!canRedo} aria-label="Redo (Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y)" className={buttonClass}>
        <RotateCw className="h-[18px] w-[18px]" />
      </button>
      <div className="mx-1 h-5 w-px bg-border" />
      <button onClick={() => changeZoom(-0.1)} disabled={viewport.zoom <= MIN_ZOOM} aria-label="Zoom out" className={buttonClass}>
        <Minus className="h-[18px] w-[18px]" />
      </button>
      <button onClick={() => setViewport({ x: 0, y: 0, zoom: 1 })} aria-label={`Reset zoom, currently ${zoomPercent}%`} className={`${buttonClass} min-w-12 px-1 text-xs font-medium`}>
        {zoomPercent}%
      </button>
      <button onClick={() => changeZoom(0.1)} disabled={viewport.zoom >= MAX_ZOOM} aria-label="Zoom in" className={buttonClass}>
        <Plus className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}
