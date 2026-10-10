import { describe, it, expect, beforeEach } from "vitest";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { useUIStore } from "@/lib/store/uiStore";
import { undoManager, undo, redo, useUndoStore } from "./undo";

function el(partial: Partial<BoardElement> = {}): Omit<BoardElement, "id"> {
  return {
    type: "rectangle",
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    points: null,
    stroke: "#1f2937",
    strokeWidth: 4,
    strokeStyle: "solid",
    fill: "transparent",
    opacity: 1,
    sloppiness: 1,
    edges: "rounded",
    rotation: 0,
    ...partial,
  };
}

const store = () => useElementStore.getState();
const ui = () => useUIStore.getState();

beforeEach(() => {
  store().clear();
  undoManager.clear();
  ui().setSelectedIds([]);
});

describe("undo/redo", () => {
  it("undoes and redoes an insert", () => {
    store().addElements([el()]);
    expect(store().elements).toHaveLength(1);
    undo();
    expect(store().elements).toHaveLength(0);
    redo();
    expect(store().elements).toHaveLength(1);
  });

  it("undoes a delete (eraser / Delete key / clear)", () => {
    const ids = store().addElements([el(), el()]);
    undoManager.clear(); // baseline: only the delete should be undoable
    store().deleteElements(ids);
    expect(store().elements).toHaveLength(0);
    undo();
    expect(store().elements).toHaveLength(2);
  });

  it("undoes clear canvas", () => {
    store().addElements([el(), el()]);
    undoManager.clear();
    store().clear();
    expect(store().elements).toHaveLength(0);
    undo();
    expect(store().elements).toHaveLength(2);
  });

  it("merges rapid style updates into one undo step", () => {
    const ids = store().addElements([el()]);
    undoManager.clear();
    // Same origin within captureTimeout → one stack item
    store().updateElements([{ id: ids[0], patch: { stroke: "#ef4444" } }]);
    store().updateElements([{ id: ids[0], patch: { stroke: "#22c55e" } }]);
    store().updateElements([{ id: ids[0], patch: { stroke: "#3b82f6" } }]);
    undo();
    expect(store().elements[0].stroke).toBe("#1f2937");
    expect(undoManager.undoStack).toHaveLength(0); // merged into ONE step
  });

  it("prunes the selection when undo removes its element", () => {
    const ids = store().addElements([el()]);
    ui().setSelectedIds([ids[0]]);
    undo();
    expect(ui().selectedIds).toEqual([]);
  });

  it("exposes stack state for the BottomPill buttons", () => {
    expect(useUndoStore.getState()).toEqual({ canUndo: false, canRedo: false });
    store().addElements([el()]);
    expect(useUndoStore.getState().canUndo).toBe(true);
    expect(useUndoStore.getState().canRedo).toBe(false);
    undo();
    expect(useUndoStore.getState().canUndo).toBe(false);
    expect(useUndoStore.getState().canRedo).toBe(true);
    redo();
    expect(useUndoStore.getState().canUndo).toBe(true);
    expect(useUndoStore.getState().canRedo).toBe(false);
  });

  it("tracks each committed draw as its own undo step", () => {
    store().addElements([el()]);
    store().addElements([el()]); // stopCapturing between commits
    expect(store().elements).toHaveLength(2);
    undo();
    expect(store().elements).toHaveLength(1);
    undo();
    expect(store().elements).toHaveLength(0);
  });
});
