import { announceBoardAction } from "@/lib/store/boardAnnouncements";
import * as Y from "yjs";
import { create } from "zustand";
import { yElements } from "./doc";

/**
 * Undo/redo over the shared Yjs doc (Phase 8).
 *
 * Every local transaction in elementStore tags its origin
 * ("commit" | "delete" | "transform" | "reorder"); remote peers' changes
 * (Phase 9) never enter these stacks because their origins aren't tracked.
 * captureTimeout (500ms) merges rapid same-origin edits — a move drag or a
 * burst of typing becomes one undo step.
 */
export const LOCAL_ORIGINS = ["commit", "delete", "transform", "reorder"] as const;

interface UndoState {
  canUndo: boolean;
  canRedo: boolean;
}

export const useUndoStore = create<UndoState>(() => ({
  canUndo: false,
  canRedo: false,
}));

function syncStacks(): void {
  useUndoStore.setState({
    canUndo: undoManager.undoStack.length > 0,
    canRedo: undoManager.redoStack.length > 0,
  });
}

function createUndoManager(): Y.UndoManager {
  // Fresh Set per manager — Yjs adds the manager itself to trackedOrigins.
  const um = new Y.UndoManager(yElements, {
    trackedOrigins: new Set<string>(LOCAL_ORIGINS),
    captureTimeout: 500,
  });
  um.on("stack-item-added", syncStacks);
  um.on("stack-item-popped", syncStacks);
  um.on("stack-cleared", syncStacks);
  return um;
}

/** Live binding — reading importers always see the current room's manager. */
export let undoManager: Y.UndoManager = createUndoManager();

/**
 * Rebind the manager after `replaceDoc` (room switch): the old manager is
 * destroyed (its stacks belong to the old doc) and a fresh one starts empty.
 */
export function resetUndoManager(): void {
  undoManager.destroy();
  undoManager = createUndoManager();
  syncStacks();
}

export function undo(): void {
  if (undoManager.undo()) announceBoardAction("Undo");
  syncStacks();
}

export function redo(): void {
  if (undoManager.redo()) announceBoardAction("Redo");
  syncStacks();
}
