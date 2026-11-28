import { describe, it, expect, beforeEach } from "vitest";
import { useElementStore, type BoardElement } from "./elementStore";
import { yElements, ydoc } from "@/lib/collab/doc";
import * as Y from "yjs";
import { undoManager } from "@/lib/collab/undo";

function textDraft(partial: Partial<BoardElement> = {}): Omit<BoardElement, "id"> {
  return {
    type: "text",
    x: 10,
    y: 20,
    width: 50,
    height: 25,
    points: null,
    stroke: "#1f2937",
    strokeWidth: 4,
    strokeStyle: "solid",
    fill: "transparent",
    opacity: 1,
    sloppiness: 1,
    edges: "rounded",
    rotation: 0,
    text: "hello",
    fontSize: 20,
    fontFamily: "Inter",
    ...partial,
  };
}

beforeEach(() => {
  useElementStore.getState().clear();
  useElementStore.getState().discardDraft();
});

describe("commitDraft with text", () => {
  it("commits meaningful text and returns its id", () => {
    useElementStore.getState().startDraft(textDraft());
    const id = useElementStore.getState().commitDraft();
    expect(id).toBeTruthy();
    const els = useElementStore.getState().elements;
    expect(els).toHaveLength(1);
    expect(els[0].text).toBe("hello");
    expect(els[0].fontSize).toBe(20);
  });

  it("drops empty or whitespace-only text and returns null", () => {
    useElementStore.getState().startDraft(textDraft({ text: "   " }));
    expect(useElementStore.getState().commitDraft()).toBeNull();
    expect(useElementStore.getState().elements).toHaveLength(0);
    expect(useElementStore.getState().draft).toBeNull();
  });

  it("still rejects tiny shape drafts (regression)", () => {
    useElementStore.getState().startDraft({
      type: "rectangle",
      x: 0, y: 0, width: 0.5, height: 0.5,
      points: null,
      stroke: "#000", strokeWidth: 2, strokeStyle: "solid",
      fill: "transparent", opacity: 1, sloppiness: 1, edges: "straight", rotation: 0,
    });
    expect(useElementStore.getState().commitDraft()).toBeNull();
  });
});

describe("addElements with pre-assigned ids (library inserts)", () => {
  it("keeps provided ids and mints fresh ones otherwise", () => {
    const ids = useElementStore.getState().addElements([
      { ...textDraft(), id: "lib-fixed" },
      textDraft(),
    ]);
    expect(ids[0]).toBe("lib-fixed");
    expect(ids[1]).not.toBe("lib-fixed");
    const stored = useElementStore.getState().elements;
    expect(stored.map((e) => e.id)).toEqual(ids);
  });

  it("duplicate/paste clones must not collide with the originals", () => {
    // cloneForInsert strips the id — mirror that contract here.
    const ids = useElementStore.getState().addElements([
      { ...textDraft(), id: "orig" },
      { ...textDraft(), id: undefined },
    ]);
    expect(new Set(ids).size).toBe(2);
  });
});

describe("cascade delete of bound arrows", () => {
  const shape = (): Omit<BoardElement, "id"> => ({
    type: "shape",
    shapeId: "rectangle",
    x: 0, y: 0, width: 100, height: 60,
    points: null,
    stroke: "#000", strokeWidth: 2, strokeStyle: "solid",
    fill: "transparent", opacity: 1, sloppiness: 0, edges: "straight", rotation: 0,
  });
  const boundArrow = (startId: string): Omit<BoardElement, "id"> => ({
    type: "arrow",
    x: 0, y: 0, width: 100, height: 0,
    points: [0, 0, 100, 0],
    startId,
    stroke: "#000", strokeWidth: 2, strokeStyle: "solid",
    fill: "transparent", opacity: 1, sloppiness: 0, edges: "straight", rotation: 0,
  });

  it("deleting a shape also deletes arrows bound to it", () => {
    useElementStore.getState().addElements([
      { ...shape(), id: "a" },
      { ...shape(), id: "b" },
      { ...boundArrow("a"), id: "ar1" },
      { ...boundArrow("b"), id: "ar2" },
    ]);
    useElementStore.getState().deleteElements(["a"]);
    const ids = useElementStore.getState().elements.map((e) => e.id);
    expect(ids).toEqual(["b", "ar2"]);
  });

  it("deleting an arrow never deletes the shapes it connects", () => {
    useElementStore.getState().addElements([
      { ...shape(), id: "a" },
      { ...shape(), id: "b" },
      { ...boundArrow("a"), id: "ar1" },
    ]);
    useElementStore.getState().deleteElements(["ar1"]);
    expect(useElementStore.getState().elements.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("cascade runs inside the same delete transaction (one undo step)", () => {
    useElementStore.getState().addElements([
      { ...shape(), id: "a" },
      { ...boundArrow("a"), id: "ar1" },
    ]);
    useElementStore.getState().deleteElements(["a"]);
    expect(useElementStore.getState().elements).toHaveLength(0);
    undoManager.undo();
    expect(useElementStore.getState().elements.map((e) => e.id).sort()).toEqual(["a", "ar1"]);
  });
});

it("exposes one logical element when collaborators load the same snapshot independently", () => {
  const element = { ...textDraft(), id: "shared-element" };
  const other = new Y.Doc();
  try {
    yElements.push([element]);
    const replica = other.getArray<BoardElement>("elements");
    replica.push([element, { ...element, id: "other-element" }]);
    Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(other));

    expect(yElements.toArray().filter(({ id }) => id === element.id)).toHaveLength(2);
    expect(useElementStore.getState().elements.map(({ id }) => id).sort()).toEqual(["other-element", "shared-element"]);
  } finally {
    other.destroy();
  }
});
