"use client";

import { useRef } from "react";
import { Image as ImageIcon, Pencil, Sparkles } from "lucide-react";
import { useRoomStore } from "@/lib/store/roomStore";
import { useElementStore } from "@/lib/store/elementStore";
import { useUIStore } from "@/lib/store/uiStore";
import { useThemeStore } from "@/lib/store/themeStore";
import { createImageElement, isImageFile } from "@/lib/image";
import { screenToWorld } from "@/lib/geometry";

/**
 * Centered welcome hint shown while the board is empty and untouched.
 * Disappears on first interaction (drawing, pasting, inserting…).
 */
export function EmptyState() {
  const canEdit = useRoomStore((s) => s.canEdit);
  const elements = useElementStore((s) => s.elements);
  const hasInteracted = useUIStore((s) => s.hasInteracted);
  const setActiveTool = useUIStore((s) => s.setActiveTool);
  const setLibraryPanel = useUIStore((s) => s.setLibraryPanel);
  const theme = useThemeStore((s) => s.theme);
  const fileRef = useRef<HTMLInputElement>(null);

  if (elements.length > 0 || hasInteracted) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const vp = useUIStore.getState().viewport;
    const at = screenToWorld(window.innerWidth / 2, window.innerHeight / 2, vp);
    const el = await createImageElement(file, at);
    if (!el) return;
    useElementStore.getState().addElements([el]);
    useUIStore.getState().markInteracted();
  };

  return (
    <div data-board-cursor-surface="" className="pointer-events-none absolute inset-x-0 bottom-40 top-16 z-overlay flex overflow-y-auto px-4 lg:bottom-20 lg:top-24">
      <div className="pointer-events-auto m-auto flex flex-col items-center gap-5 text-center">
        <div className="select-none">
          <h2 className="text-2xl font-semibold text-text-strong md:text-3xl">
            Welcome to Canvasly
          </h2>
          <p className="mt-1.5 text-sm text-text-muted">
            {canEdit ? "Draw something, or start from an action below. Everyone in this room sees it live." : "You have view-only access to this board."}
          </p>
        </div>
        {canEdit && <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            onClick={() => setActiveTool("pencil")}
            className="flex items-center gap-2 min-h-11 rounded-full bg-text-strong px-4 py-2 text-sm font-medium text-surface transition-opacity hover:opacity-85"
          >
            <Pencil className="h-4 w-4" aria-hidden />
            Draw
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 min-h-11 rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-text-muted shadow-toolbar transition-colors hover:text-text-strong"
          >
            <ImageIcon className="h-4 w-4" aria-hidden />
            Paste image
          </button>
          <button
            onClick={() => setLibraryPanel({ open: true, tab: "diagrams" })}
            className="flex items-center gap-2 min-h-11 rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-text-muted shadow-toolbar transition-colors hover:text-text-strong"
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            Generate diagram
          </button>
        </div>}
        <p className="text-xs text-text-muted">
          Press <kbd className="rounded bg-surface-2 px-1 py-0.5 font-sans text-[10px] font-semibold">?</kbd> for shortcuts
          {theme === "dark" ? " · dark mode on" : ""}
        </p>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = Array.from(e.target.files ?? []).find(isImageFile);
            void handleFile(f);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
