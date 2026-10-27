"use client";

import { useEffect } from "react";
import { useUIStore } from "@/lib/store/uiStore";
import {
  deleteSelection,
  copySelection,
  pasteSelection,
  hasCopiedElements,
  duplicateSelection,
  selectAll,
  nudgeSelection,
  groupSelection,
  ungroupSelection,
  layerAction,
} from "@/lib/actions";
import { useThemeStore } from "@/lib/store/themeStore";

/**
 * Selection keyboard shortcuts: arrows nudge (Shift = 10px), Delete/
 * Backspace, Ctrl+A/C/V/D, Escape deselects. Registered only on the client;
 * ignores events originating from inputs/textareas.
 */
export function useSelectionKeyboard(): void {
  const setSelectedIds = useUIStore((s) => s.setSelectedIds);

  useEffect(() => {
    const isMod = (e: KeyboardEvent) => e.ctrlKey || e.metaKey;

    const handleKeyDown = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return;

      if (isMod(e)) {
        const key = e.key.toLowerCase();
        if (key === "a") { e.preventDefault(); selectAll(); return; }
        if (key === "c") { copySelection(); return; }
        if (key === "v") {
          // Only swallow the keystroke when we have copied elements —
          // otherwise the native paste event fires (image paste, Phase 11).
          if (hasCopiedElements()) {
            e.preventDefault();
            pasteSelection();
          }
          return;
        }
        if (key === "d") {
          // ⇧⌘D toggles dark mode; plain ⌘D duplicates (checked first).
          if (e.shiftKey) {
            e.preventDefault();
            useThemeStore.getState().toggle();
            return;
          }
          e.preventDefault();
          duplicateSelection();
          return;
        }
        if (key === "g") {
          e.preventDefault();
          if (e.shiftKey) ungroupSelection();
          else groupSelection();
          return;
        }
        return;
      }

      switch (e.key) {
        case "Delete":
        case "Backspace":
          e.preventDefault();
          deleteSelection();
          break;
        case "[":
          e.preventDefault();
          layerAction(e.altKey ? "back" : "backward");
          break;
        case "]":
          e.preventDefault();
          layerAction(e.altKey ? "front" : "forward");
          break;
        case "Escape":
          setSelectedIds([]);
          break;
        case "ArrowLeft":
          e.preventDefault();
          nudgeSelection(e.shiftKey ? -10 : -1, 0);
          break;
        case "ArrowRight":
          e.preventDefault();
          nudgeSelection(e.shiftKey ? 10 : 1, 0);
          break;
        case "ArrowUp":
          e.preventDefault();
          nudgeSelection(0, e.shiftKey ? -10 : -1);
          break;
        case "ArrowDown":
          e.preventDefault();
          nudgeSelection(0, e.shiftKey ? 10 : 1);
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setSelectedIds]);
}
