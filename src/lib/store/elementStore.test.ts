import { describe, it, expect, beforeEach } from "vitest";
import { useElementStore, type BoardElement } from "./elementStore";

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
