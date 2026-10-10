import { describe, it, expect } from "vitest";
import { viewportWorldRect, isElementVisible, CULL_PAD } from "./culling";
import type { BoardElement } from "@/lib/store/elementStore";

function el(partial: Partial<BoardElement> = {}): BoardElement {
  return {
    id: "a",
    type: "rectangle",
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    points: null,
    stroke: "#1f2937",
    strokeWidth: 2,
    strokeStyle: "solid",
    fill: "transparent",
    opacity: 1,
    sloppiness: 1,
    edges: "rounded",
    rotation: 0,
    ...partial,
  };
}

describe("viewportWorldRect", () => {
  it("maps the screen rect into world space with padding", () => {
    const r = viewportWorldRect({ x: 0, y: 0, zoom: 1 }, 1200, 800);
    expect(r.x).toBe(-CULL_PAD);
    expect(r.y).toBe(-CULL_PAD);
    expect(r.width).toBe(1200 + CULL_PAD * 2);
    expect(r.height).toBe(800 + CULL_PAD * 2);
  });

  it("accounts for pan offset and zoom", () => {
    // screenToWorld(0,0) with x=-100, zoom 0.5 → (0 + 100) / 0.5 = 200
    const r = viewportWorldRect({ x: -100, y: -50, zoom: 0.5 }, 1000, 1000);
    expect(r.x).toBe(200 - CULL_PAD);
    expect(r.width).toBe(1000 / 0.5 + CULL_PAD * 2);
  });

  it("returns a huge rect before layout (never culls)", () => {
    const r = viewportWorldRect({ x: 0, y: 0, zoom: 1 }, 0, 0);
    expect(r.width).toBeGreaterThan(1e8);
  });
});

describe("isElementVisible", () => {
  const view = { x: -100, y: -100, width: 1400, height: 1000 };

  it("keeps elements inside the view", () => {
    expect(isElementVisible(el({ x: 50, y: 50 }), view)).toBe(true);
  });

  it("keeps elements partially intersecting the edge", () => {
    expect(isElementVisible(el({ x: 1250, y: 850 }), view)).toBe(true); // overlaps corner
  });

  it("culls elements far outside the view", () => {
    expect(isElementVisible(el({ x: 5000, y: 5000 }), view)).toBe(false);
    expect(isElementVisible(el({ x: -3000, y: -3000 }), view)).toBe(false);
  });

  it("uses rotation-aware bounds (rotated corners extend the AABB)", () => {
    // View: x [-100, 1300], y [-100, 900]. A 100x100 at (1300, 900) sits
    // exactly outside (strict overlap test) when upright…
    const upright = el({ x: 1300, y: 900 });
    expect(isElementVisible(upright, view)).toBe(false);
    // …but a 45° rotation grows its AABB to ~141x141 around the same center,
    // reaching back into the view corner.
    const rotated = el({ x: 1300, y: 900, rotation: 45 });
    expect(isElementVisible(rotated, view)).toBe(true);
  });

  it("considers line/pencil points-based extents", () => {
    const line = el({ type: "line", x: 0, y: 0, points: [0, 0, 3000, 50] });
    expect(isElementVisible(line, view)).toBe(true); // far end offscreen, start visible
  });
});
