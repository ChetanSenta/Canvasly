import type { BoardElement } from "@/lib/store/elementStore";

export interface Point {
  x: number;
  y: number;
}

/** Squared distance from a point to a line segment. */
export function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Minimal hit test used by the eraser. Shapes use their bounding box,
 * lines/arrows use segment distance, pencil uses its points' bounding box.
 * `tolerance` is in world units (callers scale by zoom).
 * Phase 5 replaces this with the full selection hit-test (rotation-aware).
 */
export function hitTestElement(el: BoardElement, p: Point, tolerance: number): boolean {
  const pad = tolerance + el.strokeWidth / 2;

  if (el.points && el.points.length >= 4) {
    if (el.type === "line" || el.type === "arrow") {
      const [x1, y1, x2, y2] = el.points;
      return distToSegment(p, { x: x1, y: y1 }, { x: x2, y: y2 }) <= pad;
    }
    // Pencil: bounding box of all points
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < el.points.length; i += 2) {
      minX = Math.min(minX, el.points[i]);
      maxX = Math.max(maxX, el.points[i]);
      minY = Math.min(minY, el.points[i + 1]);
      maxY = Math.max(maxY, el.points[i + 1]);
    }
    return (
      p.x >= minX - pad && p.x <= maxX + pad && p.y >= minY - pad && p.y <= maxY + pad
    );
  }

  // Closed shapes: bounding box
  return (
    p.x >= el.x - pad &&
    p.x <= el.x + el.width + pad &&
    p.y >= el.y - pad &&
    p.y <= el.y + el.height + pad
  );
}
