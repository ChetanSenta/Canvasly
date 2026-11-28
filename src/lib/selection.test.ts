import { describe, it, expect } from "vitest";
import {
  elementBounds,
  elementCorners,
  elementLocalRect,
  unionBounds,
  selectionFrame,
  marqueeIntersects,
  resizeDrag,
  translatePatch,
  scalePatch,
  rotatePatch,
  rotatePointDeg,
} from "./selection";
import { hitTestElement } from "./hitTest";
import type { BoardElement } from "@/lib/store/elementStore";

function rect(partial: Partial<BoardElement> = {}): BoardElement {
  return {
    id: "r1",
    type: "rectangle",
    x: 0,
    y: 0,
    width: 100,
    height: 50,
    points: null,
    stroke: "#000",
    strokeWidth: 2,
    strokeStyle: "solid",
    fill: "transparent",
    opacity: 1,
    sloppiness: 1,
    edges: "straight",
    rotation: 0,
    ...partial,
  };
}

describe("rotatePointDeg", () => {
  it("rotates 90° around a center", () => {
    const p = rotatePointDeg({ x: 10, y: 0 }, { x: 0, y: 0 }, 90);
    expect(p.x).toBeCloseTo(0, 10);
    expect(p.y).toBeCloseTo(10, 10);
  });

  it("0° is identity", () => {
    expect(rotatePointDeg({ x: 3, y: 7 }, { x: 1, y: 1 }, 0)).toEqual({ x: 3, y: 7 });
  });
});

describe("selection frame", () => {
  it("follows the angle of a single text element and uses union bounds for multiple elements", () => {
    const text = rect({ type: "text", rotation: 30 });
    expect(selectionFrame([text])).toEqual({ bounds: elementLocalRect(text), rotation: 30 });
    const elements = [text, rect({ id: "r2", x: 150 })];
    expect(selectionFrame(elements)).toEqual({ bounds: unionBounds(elements), rotation: 0 });
  });
});

describe("element bounds with rotation", () => {
  it("AABB of a 90°-rotated rect swaps width/height", () => {
    // 100x50 rect rotated 90° around center (50, 25)
    const b = elementBounds(rect({ rotation: 90 }));
    expect(b.width).toBeCloseTo(50, 10);
    expect(b.height).toBeCloseTo(100, 10);
    expect(b.x).toBeCloseTo(25, 10);
    expect(b.y).toBeCloseTo(-25, 10);
  });

  it("elementCorners returns 4 rotated corners", () => {
    const cs = elementCorners(rect({ rotation: 90 }));
    expect(cs).toHaveLength(4);
    // Top-left corner rotates to (75, -25)... corner (0,0) → rotate 90 around (50,25)
    expect(cs[0].x).toBeCloseTo(75, 10);
    expect(cs[0].y).toBeCloseTo(-25, 10);
  });

  it("elementLocalRect uses points bbox for pencil", () => {
    const pencil = rect({ type: "pencil", points: [10, 10, 30, 50, 60, 20], x: 999, y: 999 });
    const r = elementLocalRect(pencil);
    expect(r).toEqual({ x: 10, y: 10, width: 50, height: 40 });
  });
});

describe("unionBounds", () => {
  it("unions multiple rotated elements", () => {
    const a = rect({ x: 0, y: 0, width: 100, height: 100 });
    const b = rect({ x: 50, y: -20, width: 100, height: 100, rotation: 45 });
    const u = unionBounds([a, b]);
    expect(u.x).toBe(0);
    // Rotated corner of b reaches above its unrotated top edge (-20)
    expect(u.y).toBeCloseTo(-40.7107, 4);
    expect(u.x + u.width).toBeGreaterThan(100);
  });

  it("empty selection → zero rect", () => {
    expect(unionBounds([])).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });
});

describe("marqueeIntersects", () => {
  it("hits overlapping elements and misses separated ones", () => {
    const a = rect({ x: 0, y: 0, width: 50, height: 50 });
    expect(marqueeIntersects(a, { x: 40, y: 40, width: 10, height: 10 })).toBe(true);
    expect(marqueeIntersects(a, { x: 100, y: 100, width: 10, height: 10 })).toBe(false);
  });
});

describe("hitTestElement rotation-aware", () => {
  it("hits where the rotated rect is drawn", () => {
    const el = rect({ x: 0, y: 0, width: 100, height: 50, rotation: 90 });
    // After 90° rotation the rect occupies roughly x:25..75, y:-25..75
    expect(hitTestElement(el, { x: 50, y: 60 }, 2)).toBe(true);
    expect(hitTestElement(el, { x: 90, y: 25 }, 2)).toBe(false);
  });

  it("unrotated rect still hits normally", () => {
    const el = rect();
    expect(hitTestElement(el, { x: 50, y: 25 }, 2)).toBe(true);
    expect(hitTestElement(el, { x: 200, y: 25 }, 2)).toBe(false);
  });
});

describe("resizeDrag", () => {
  it("se handle scales from the nw anchor", () => {
    const { anchor, sx, sy } = resizeDrag(
      { x: 0, y: 0, width: 100, height: 100 },
      "se",
      { x: 200, y: 150 },
      false
    );
    expect(anchor).toEqual({ x: 0, y: 0 });
    expect(sx).toBeCloseTo(2, 10);
    expect(sy).toBeCloseTo(1.5, 10);
  });

  it("keeps the opposite corner fixed when the pointer crosses one or both axes", () => {
    const element = rect();
    const bounds = elementLocalRect(element);
    const horizontal = resizeDrag(bounds, "nw", { x: 130, y: 20 }, false);
    expect(scalePatch(element, horizontal.anchor, horizontal.sx, horizontal.sy)).toEqual({
      x: 100, y: 20, width: 30, height: 30,
    });
    const diagonal = resizeDrag(bounds, "nw", { x: 130, y: 80 }, false);
    expect(scalePatch(element, diagonal.anchor, diagonal.sx, diagonal.sy)).toEqual({
      x: 100, y: 50, width: 30, height: 30,
    });
  });

  it("shift keeps the ratio", () => {
    const { sx, sy } = resizeDrag(
      { x: 0, y: 0, width: 100, height: 100 },
      "se",
      { x: 200, y: 150 },
      true
    );
    expect(sx).toBeCloseTo(sy, 10);
    expect(sx).toBeCloseTo(2, 10);
  });

  it("edge handle only scales one axis", () => {
    const { sx, sy } = resizeDrag(
      { x: 0, y: 0, width: 100, height: 100 },
      "e",
      { x: 50, y: 999 },
      false
    );
    expect(sx).toBeCloseTo(0.5, 10);
    expect(sy).toBe(1);
  });
});

describe("element patches", () => {
  it("translatePatch moves shapes and points", () => {
    expect(translatePatch(rect(), 10, -5)).toEqual({ x: 10, y: -5 });
    const line = rect({ type: "line", points: [0, 0, 10, 10] });
    expect(translatePatch(line, 5, 5).points).toEqual([5, 5, 15, 15]);
  });

  it("scalePatch scales around the anchor", () => {
    const p = scalePatch(rect({ x: 0, y: 0, width: 100, height: 100 }), { x: 0, y: 0 }, 2, 2);
    expect(p).toEqual({ x: 0, y: 0, width: 200, height: 200 });
  });

  it("scalePatch scales a text element's font size", () => {
    const text = rect({ type: "text", text: "hi", fontSize: 20, width: 30, height: 25 });
    const p = scalePatch(text, { x: 0, y: 0 }, 2, 2);
    expect(p.fontSize).toBe(40);
    expect(p.width).toBe(60);
  });

  it("rotatePatch spins a shape in place when pivot = center", () => {
    const el = rect({ x: 0, y: 0, width: 100, height: 50, rotation: 0 });
    const p = rotatePatch(el, { x: 50, y: 25 }, 30);
    expect(p.x).toBeCloseTo(0, 10);
    expect(p.y).toBeCloseTo(0, 10);
    expect(p.rotation).toBe(30);
  });

  it("rotatePatch does not double-rotate points elements", () => {
    const line = rect({ type: "line", points: [0, 0, 10, 0], rotation: 0 });
    const p = rotatePatch(line, { x: 0, y: 0 }, 90);
    expect(p.rotation).toBeUndefined();
    expect(p.points?.[2]).toBeCloseTo(0, 10);
    expect(p.points?.[3]).toBeCloseTo(10, 10);
  });
});
