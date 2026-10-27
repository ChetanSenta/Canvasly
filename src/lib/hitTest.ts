import type { BoardElement } from "@/lib/store/elementStore";
import { rotatePointDeg, elementCenter } from "@/lib/selection";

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
 * Rotation-aware hit test used by both the eraser and selection.
 * The point is mapped into the element's local (unrotated) frame, then
 * tested: shapes use their bounding box, lines/arrows use segment distance,
 * pencil uses its points' bounding box. `tolerance` is in world units
 * (callers scale by zoom).
 */
export function hitTestElement(el: BoardElement, p: Point, tolerance: number): boolean {
  const pad = tolerance + el.strokeWidth / 2;
  // Map into local space so rotated elements hit where they're drawn.
  const local =
    el.rotation !== 0 ? rotatePointDeg(p, elementCenter(el), -el.rotation) : p;

  if (el.points && el.points.length >= 4) {
    if (el.type === "line" || el.type === "arrow") {
      // Test EVERY segment — library arrows may be elbow polylines (>2 points).
      for (let i = 0; i + 3 < el.points.length; i += 2) {
        const a = { x: el.points[i], y: el.points[i + 1] };
        const b = { x: el.points[i + 2], y: el.points[i + 3] };
        if (distToSegment(local, a, b) <= pad) return true;
      }
      return false;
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
      local.x >= minX - pad && local.x <= maxX + pad &&
      local.y >= minY - pad && local.y <= maxY + pad
    );
  }

  // Closed shapes: bounding box
  return (
    local.x >= el.x - pad &&
    local.x <= el.x + el.width + pad &&
    local.y >= el.y - pad &&
    local.y <= el.y + el.height + pad
  );
}
