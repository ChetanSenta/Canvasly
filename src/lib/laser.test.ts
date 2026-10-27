import { describe, it, expect } from "vitest";
import {
  appendLaserPoint,
  pruneLaserTrail,
  laserPointOpacity,
  POINT_LIFETIME_MS,
  type LaserPoint,
} from "./laser";

const p = (x: number, y: number, t: number): LaserPoint => ({ x, y, t });

describe("appendLaserPoint", () => {
  it("appends and prunes expired points in one step", () => {
    const now = 10_000;
    let trail: LaserPoint[] = [];
    trail = appendLaserPoint(trail, { x: 0, y: 0 }, now - POINT_LIFETIME_MS - 100);
    trail = appendLaserPoint(trail, { x: 10, y: 0 }, now);
    expect(trail).toHaveLength(1);
    expect(trail[0]).toEqual({ x: 10, y: 0, t: now });
  });

  it("skips sub-pixel duplicate positions", () => {
    const trail = appendLaserPoint([p(5, 5, 100)], { x: 5.2, y: 4.8 }, 150);
    expect(trail).toHaveLength(1);
  });

  it("caps trail length without dropping the newest points", () => {
    let trail: LaserPoint[] = [];
    for (let i = 0; i < 200; i++) {
      trail = appendLaserPoint(trail, { x: i, y: 0 }, 1000 + i);
    }
    expect(trail.length).toBeLessThanOrEqual(120);
    expect(trail[trail.length - 1].x).toBe(199);
  });

  it("does not mutate the input trail", () => {
    const input = [p(0, 0, 100)];
    const out = appendLaserPoint(input, { x: 9, y: 9 }, 150);
    expect(input).toHaveLength(1);
    expect(out).toHaveLength(2);
  });
});

describe("pruneLaserTrail", () => {
  it("drops only expired points and keeps order", () => {
    const trail = [p(0, 0, 0), p(1, 1, 500), p(2, 2, 900)];
    const pruned = pruneLaserTrail(trail, 1001);
    expect(pruned.map((q) => q.x)).toEqual([1, 2]);
  });

  it("returns the same reference when nothing expired", () => {
    const trail = [p(0, 0, 800)];
    expect(pruneLaserTrail(trail, 900)).toBe(trail);
  });
});

describe("laserPointOpacity", () => {
  it("fades linearly from 1 to 0 over the lifetime", () => {
    const pt = p(0, 0, 1000);
    expect(laserPointOpacity(pt, 1000)).toBe(1);
    expect(laserPointOpacity(pt, 1000 + POINT_LIFETIME_MS / 2)).toBeCloseTo(0.5);
    expect(laserPointOpacity(pt, 1000 + POINT_LIFETIME_MS)).toBe(0);
    expect(laserPointOpacity(pt, 10_000)).toBe(0);
  });
});
