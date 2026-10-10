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

export const undoManager = new Y.UndoManager(yElements, {
  trackedOrigins: new Set<string>(LOCAL_ORIGINS),
  captureTimeout: 500,
});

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

undoManager.on("stack-item-added", syncStacks);
undoManager.on("stack-item-popped", syncStacks);
undoManager.on("stack-cleared", syncStacks);

export function undo(): void {
  undoManager.undo();
  syncStacks();
}

export function redo(): void {
  undoManager.redo();
  syncStacks();
}
