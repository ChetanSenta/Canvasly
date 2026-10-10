import { describe, it, expect, beforeEach } from "vitest";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { useUIStore } from "@/lib/store/uiStore";
import {
  applyStyleToSelection,
  deleteSelection,
  duplicateSelection,
  nudgeSelection,
  layerAction,
} from "./actions";

function makeEl(partial: Partial<BoardElement> = {}): Omit<BoardElement, "id"> {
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

beforeEach(() => {
  useElementStore.getState().clear();
  useUIStore.getState().setSelectedIds([]);
});

describe("applyStyleToSelection", () => {
  it("patches only the selected elements in one pass", () => {
    const ids = useElementStore.getState().addElements([makeEl(), makeEl()]);
    useUIStore.getState().setSelectedIds([ids[0]]);
    applyStyleToSelection({ stroke: "#ef4444", strokeWidth: 8 });
    const els = useElementStore.getState().elements;
    expect(els[0].stroke).toBe("#ef4444");
    expect(els[0].strokeWidth).toBe(8);
    expect(els[1].stroke).toBe("#1f2937"); // untouched
  });

  it("no-ops with an empty selection", () => {
    const ids = useElementStore.getState().addElements([makeEl()]);
    applyStyleToSelection({ stroke: "#ef4444" });
    expect(useElementStore.getState().elements[0].id).toBe(ids[0]);
    expect(useElementStore.getState().elements[0].stroke).toBe("#1f2937");
  });
});

describe("deleteSelection", () => {
  it("removes selected elements and clears selection", () => {
    const ids = useElementStore.getState().addElements([makeEl(), makeEl()]);
    useUIStore.getState().setSelectedIds([ids[0]]);
    deleteSelection();
    expect(useElementStore.getState().elements).toHaveLength(1);
    expect(useUIStore.getState().selectedIds).toEqual([]);
  });
});

describe("duplicateSelection", () => {
  it("creates offset copies and selects them", () => {
    const ids = useElementStore.getState().addElements([makeEl({ x: 10, y: 20 })]);
    useUIStore.getState().setSelectedIds([ids[0]]);
    duplicateSelection();
    const els = useElementStore.getState().elements;
    expect(els).toHaveLength(2);
    expect(els[1].x).toBe(20); // offset +10
    expect(useUIStore.getState().selectedIds).toEqual([els[1].id]);
  });
});

describe("nudgeSelection", () => {
  it("translates shapes and points-based elements", () => {
    const ids = useElementStore.getState().addElements([
      makeEl({ x: 0, y: 0 }),
      makeEl({ type: "line", points: [0, 0, 10, 10] }),
    ]);
    useUIStore.getState().setSelectedIds(ids);
    nudgeSelection(5, -5);
    const els = useElementStore.getState().elements;
    expect(els[0].x).toBe(5);
    expect(els[0].y).toBe(-5);
    expect(els[1].points).toEqual([5, -5, 15, 5]);
  });
});

describe("layerAction", () => {
  it("brings selection to front and back", () => {
    const ids = useElementStore.getState().addElements([makeEl(), makeEl(), makeEl()]);
    useUIStore.getState().setSelectedIds([ids[0]]);
    layerAction("front");
    expect(useElementStore.getState().elements[2].id).toBe(ids[0]);
    layerAction("back");
    expect(useElementStore.getState().elements[0].id).toBe(ids[0]);
  });
});
