/**
 * Geometry helpers — pure functions, no React.
 * Covers coordinate transforms and bounds helpers.
 */

export interface Viewport {
  x: number; // pan x
  y: number; // pan y
  zoom: number;
}

/** Zoom bounds shared by wheel, pinch, and zoom controls */
export const MIN_ZOOM = 0.1; // 10%
export const MAX_ZOOM = 4; // 400%

/** Convert screen coordinates → world coordinates */
export function screenToWorld(
  sx: number,
  sy: number,
  viewport: Viewport
): { x: number; y: number } {
  return {
    x: (sx - viewport.x) / viewport.zoom,
    y: (sy - viewport.y) / viewport.zoom,
  };
}

/** Convert world coordinates → screen coordinates */
export function worldToScreen(
  wx: number,
  wy: number,
  viewport: Viewport
): { x: number; y: number } {
  return {
    x: wx * viewport.zoom + viewport.x,
    y: wy * viewport.zoom + viewport.y,
  };
}

/**
 * Produce a new viewport that zooms around a fixed screen point.
 * @param scaleBy – multiplicative factor, e.g. 1.1 for zoom-in
 */
export function zoomAroundPoint(
  viewport: Viewport,
  screenPt: { x: number; y: number },
  scaleBy: number
): Viewport {
  const oldZoom = viewport.zoom;
  const newZoom = Math.min(Math.max(oldZoom * scaleBy, MIN_ZOOM), MAX_ZOOM);

  const worldPt = screenToWorld(screenPt.x, screenPt.y, viewport);
  const newPos = {
    x: screenPt.x - worldPt.x * newZoom,
    y: screenPt.y - worldPt.y * newZoom,
  };

  return { x: newPos.x, y: newPos.y, zoom: newZoom };
}

/** Compute the axis-aligned bounding box of a list of points */
export function boundingBox(
  points: ReadonlyArray<{ x: number; y: number }>
): { x: number; y: number; width: number; height: number } {
  if (points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Rotate a point around a center */
export function rotatePoint(
  pt: { x: number; y: number },
  center: { x: number; y: number },
  angleRad: number
): { x: number; y: number } {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = pt.x - center.x;
  const dy = pt.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}
