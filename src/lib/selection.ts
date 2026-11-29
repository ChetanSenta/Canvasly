import type { BoardElement } from "@/lib/store/elementStore";

/**
 * Pure selection geometry — no React, no Konva.
 * All angles are degrees (Konva-native). Rotation pivots around the
 * element's local-rect center, matching how ElementNode renders.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export type HandleId = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export const HANDLES: HandleId[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

export const SELECTION_HANDLE_SIZE = 8;
export const SELECTION_HANDLE_HIT_RADIUS = 8;
export const ROTATION_HANDLE_OFFSET = 30;

/** Free line/arrow edit points. Bound connectors retain their routing controls. */
export function linearEditHandles(element: BoardElement) {
  const points = element.points;
  if ((element.type !== "line" && element.type !== "arrow") || !points ||
      points.length < 4 || element.startId || element.endId || element.rotation || element.locked) return [];

  const handles = [];
  for (let index = 0; index < points.length; index += 2) {
    handles.push({ x: element.x + points[index], y: element.y + points[index + 1], index, insert: false });
  }
  if (points.length === 4) {
    handles.push({
      x: (handles[0].x + handles[1].x) / 2,
      y: (handles[0].y + handles[1].y) / 2,
      index: 2,
      insert: true,
    });
  }
  return handles;
}

export function selectionHandlePositions({ x, y, width, height }: Rect): Record<HandleId, Point> {
  const right = x + width;
  const bottom = y + height;
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  return {
    nw: { x, y }, n: { x: centerX, y }, ne: { x: right, y },
    e: { x: right, y: centerY }, se: { x: right, y: bottom },
    s: { x: centerX, y: bottom }, sw: { x, y: bottom }, w: { x, y: centerY },
  };
}

/** Rotate a point around a center by an angle in degrees. */
export function rotatePointDeg(p: Point, center: Point, deg: number): Point {
  if (deg === 0) return p;
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

/** The element's unrotated geometry rect (world coords, pre-rotation). */
export function elementLocalRect(el: BoardElement): Rect {
  if (el.points && el.points.length >= 4) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < el.points.length; i += 2) {
      minX = Math.min(minX, el.points[i]);
      maxX = Math.max(maxX, el.points[i]);
      minY = Math.min(minY, el.points[i + 1]);
      maxY = Math.max(maxY, el.points[i + 1]);
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }
  return { x: el.x, y: el.y, width: el.width, height: el.height };
}

/** Pivot the element rotates around (= center of its local rect). */
export function elementCenter(el: BoardElement): Point {
  const r = elementLocalRect(el);
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

/** The element's 4 corners in world coords, with rotation applied. */
export function elementCorners(el: BoardElement): Point[] {
  const r = elementLocalRect(el);
  const c = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  return [
    rotatePointDeg({ x: r.x, y: r.y }, c, el.rotation),
    rotatePointDeg({ x: r.x + r.width, y: r.y }, c, el.rotation),
    rotatePointDeg({ x: r.x + r.width, y: r.y + r.height }, c, el.rotation),
    rotatePointDeg({ x: r.x, y: r.y + r.height }, c, el.rotation),
  ];
}

/** Axis-aligned bounds of the rotated element. */
export function elementBounds(el: BoardElement): Rect {
  const cs = elementCorners(el);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of cs) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Union of rotated bounds — the selection bounding box. */
export function unionBounds(els: BoardElement[]): Rect {
  if (els.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of els) {
    const b = elementBounds(el);
    minX = Math.min(minX, b.x);
    maxX = Math.max(maxX, b.x + b.width);
    minY = Math.min(minY, b.y);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Scale a point away from an anchor by per-axis factors. */
/** Single box-based selections keep handles aligned with the element. */
export function selectionFrame(elements: BoardElement[]) {
  const [element] = elements;
  if (elements.length === 1 && !element.points) {
    return { bounds: elementLocalRect(element), rotation: element.rotation || 0 };
  }
  return { bounds: unionBounds(elements), rotation: 0 };
}

export function scalePoint(p: Point, anchor: Point, sx: number, sy: number): Point {
  return { x: anchor.x + (p.x - anchor.x) * sx, y: anchor.y + (p.y - anchor.y) * sy };
}

/** Marquee (AABB) vs element (rotated) intersection test. */
export function marqueeIntersects(el: BoardElement, marquee: Rect): boolean {
  const b = elementBounds(el);
  const sep =
    b.x > marquee.x + marquee.width ||
    b.x + b.width < marquee.x ||
    b.y > marquee.y + marquee.height ||
    b.y + b.height < marquee.y;
  if (sep) return false;
  // Cheap approximate: AABB overlap of rotated bounds is good enough for
  // marquee selection (exact OBB tests are not worth it here).
  return true;
}

/**
 * Given the drag start bounds and the current pointer, compute the resize
 * factors and the fixed anchor corner for a handle drag.
 */
export function resizeDrag(
  bounds: Rect,
  handle: HandleId,
  pointer: Point,
  keepRatio: boolean
): { anchor: Point; sx: number; sy: number } {
  const left = bounds.x;
  const right = bounds.x + bounds.width;
  const top = bounds.y;
  const bottom = bounds.y + bounds.height;
  const w = Math.max(bounds.width, 1);
  const h = Math.max(bounds.height, 1);

  const anchor: Point = {
    x: handle.includes("w") ? right : handle.includes("e") ? left : (left + right) / 2,
    y: handle.includes("n") ? bottom : handle.includes("s") ? top : (top + bottom) / 2,
  };

  let sx = 1;
  let sy = 1;
  if (handle.includes("w") || handle.includes("e")) {
    sx = (pointer.x - anchor.x) / w * (handle.includes("w") ? -1 : 1);
  }
  if (handle.includes("n") || handle.includes("s")) {
    sy = (pointer.y - anchor.y) / h * (handle.includes("n") ? -1 : 1);
  }
  if (keepRatio) {
    const s = Math.max(Math.abs(sx), Math.abs(sy), 0.02);
    // Edge handles only scale one axis; keep the other at 1.
    sx = handle === "n" || handle === "s" ? 1 : (sx < 0 ? -s : s);
    sy = handle === "e" || handle === "w" ? 1 : (sy < 0 ? -s : s);
  }
  sx = sx < 0 ? Math.min(sx, -0.02) : Math.max(sx, 0.02);
  sy = sy < 0 ? Math.min(sy, -0.02) : Math.max(sy, 0.02);
  return { anchor, sx, sy };
}

/** Patch that translates an element by (dx, dy). */
export function translatePatch(
  el: BoardElement,
  dx: number,
  dy: number
): Partial<BoardElement> {
  if (el.points) {
    const pts = el.points.slice();
    for (let i = 0; i < pts.length; i += 2) {
      pts[i] += dx;
      pts[i + 1] += dy;
    }
    return { points: pts };
  }
  return { x: el.x + dx, y: el.y + dy };
}

/** Patch that scales an element around a fixed anchor by (sx, sy). */
export function scalePatch(
  el: BoardElement,
  anchor: Point,
  sx: number,
  sy: number
): Partial<BoardElement> {
  if (el.points) {
    const pts = el.points.slice();
    for (let i = 0; i < pts.length; i += 2) {
      const p = scalePoint({ x: pts[i], y: pts[i + 1] }, anchor, sx, sy);
      pts[i] = p.x;
      pts[i + 1] = p.y;
    }
    return { points: pts };
  }
  const top = scalePoint({ x: el.x, y: el.y }, anchor, sx, sy);
  const scaledWidth = el.width * sx;
  const scaledHeight = el.height * sy;
  const patch: Partial<BoardElement> = {
    x: top.x + Math.min(0, scaledWidth),
    y: top.y + Math.min(0, scaledHeight),
    width: Math.max(Math.abs(scaledWidth), 1),
    height: Math.max(Math.abs(scaledHeight), 1),
  };
  // Resizing a text element scales its font (matches Excalidraw).
  if (el.type === "text") {
    patch.fontSize = Math.max(6, Math.round((el.fontSize ?? 20) * Math.abs(sy)));
  }
  return patch;
}

/**
 * Patch that rigidly rotates an element around a pivot by deg degrees.
 * Points-based elements rotate their points; shapes move their center along
 * the arc and advance `rotation` (Konva spins shapes around their center).
 */
export function rotatePatch(
  el: BoardElement,
  pivot: Point,
  deg: number
): Partial<BoardElement> {
  if (el.points) {
    const pts = el.points.slice();
    for (let i = 0; i < pts.length; i += 2) {
      const p = rotatePointDeg({ x: pts[i], y: pts[i + 1] }, pivot, deg);
      pts[i] = p.x;
      pts[i + 1] = p.y;
    }
    // Points already carry the rotation; don't double-spin via `rotation`.
    return { points: pts };
  }
  const center = rotatePointDeg(
    { x: el.x + el.width / 2, y: el.y + el.height / 2 },
    pivot,
    deg
  );
  return {
    x: center.x - el.width / 2,
    y: center.y - el.height / 2,
    rotation: el.rotation + deg,
  };
}
