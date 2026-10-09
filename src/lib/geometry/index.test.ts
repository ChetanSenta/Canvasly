import { describe, it, expect } from "vitest";
import {
  screenToWorld,
  worldToScreen,
  zoomAroundPoint,
  rotatePoint,
} from "./index";

const vp = { x: 200, y: 100, zoom: 2 };

describe("screenToWorld", () => {
  it("converts screen origin to world", () => {
    const wp = screenToWorld(200, 100, vp);
    expect(wp.x).toBe(0);
    expect(wp.y).toBe(0);
  });

  it("converts arbitrary screen point", () => {
    const wp = screenToWorld(400, 300, vp);
    expect(wp.x).toBe(100);
    expect(wp.y).toBe(100);
  });
});

describe("worldToScreen", () => {
  it("is the inverse of screenToWorld", () => {
    const world = { x: 50, y: 75 };
    const screen = worldToScreen(world.x, world.y, vp);
    const roundtrip = screenToWorld(screen.x, screen.y, vp);
    expect(roundtrip.x).toBeCloseTo(world.x);
    expect(roundtrip.y).toBeCloseTo(world.y);
  });
});

describe("zoomAroundPoint", () => {
  it("keeps the world point under the screen cursor fixed", () => {
    const screenPt = { x: 300, y: 200 };
    const worldBefore = screenToWorld(screenPt.x, screenPt.y, vp);
    const newVp = zoomAroundPoint(vp, screenPt, 1.5);
    const worldAfter = screenToWorld(screenPt.x, screenPt.y, newVp);
    expect(worldAfter.x).toBeCloseTo(worldBefore.x);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y);
  });

  it("clamps zoom between 0.1 and 4", () => {
    const pt = { x: 0, y: 0 };
    const zoomed = zoomAroundPoint(vp, pt, 100);
    expect(zoomed.zoom).toBeLessThanOrEqual(4);
    const unzoomed = zoomAroundPoint(vp, pt, 0.001);
    expect(unzoomed.zoom).toBeGreaterThanOrEqual(0.1);
  });
});

describe("rotatePoint", () => {
  it("rotates 90 degrees around origin", () => {
    const pt = { x: 1, y: 0 };
    const center = { x: 0, y: 0 };
    const rotated = rotatePoint(pt, center, Math.PI / 2);
    expect(rotated.x).toBeCloseTo(0);
    expect(rotated.y).toBeCloseTo(1);
  });
});
