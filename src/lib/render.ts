import rough from "roughjs";
import type { Options } from "roughjs/bin/core";
import type { Context } from "konva/lib/Context";
import { getStroke } from "perfect-freehand";
import type { BoardElement } from "@/lib/store/elementStore";
import { SHAPE_MAP } from "@/features/library/shapes";
import { drawCapRaw, drawArrowLabel, dashArray } from "@/features/library/render";

/**
 * Roughjs rendering for closed shapes (rectangle / diamond / ellipse).
 * Draws into the Konva layer's 2D context via Shape.sceneFunc, so roughjs
 * and Konva share the same canvas and the same world-space transform.
 *
 * Each element gets a deterministic seed derived from its id, so a shape
 * renders identically on every re-render (no jitter while dragging).
 */

function seedFromId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h) || 1;
}

export function roughOptions(el: BoardElement): Options {
  return {
    stroke: el.stroke,
    strokeWidth: el.strokeWidth,
    roughness: el.sloppiness,
    seed: seedFromId(el.id),
    strokeLineDash:
      el.strokeStyle === "dashed"
        ? [el.strokeWidth * 3, el.strokeWidth * 2]
        : el.strokeStyle === "dotted"
          ? [el.strokeWidth, el.strokeWidth * 2]
          : undefined,
    fill: el.fill === "transparent" ? undefined : el.fill,
    // Sloppiness affects only the outline. Filled shapes remain flat and clean.
    fillStyle: "solid",
  };
}

export function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  return [
    `M ${x + rr} ${y}`,
    `L ${x + w - rr} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + rr}`,
    `L ${x + w} ${y + h - rr}`,
    `Q ${x + w} ${y + h} ${x + w - rr} ${y + h}`,
    `L ${x + rr} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - rr}`,
    `L ${x} ${y + rr}`,
    `Q ${x} ${y} ${x + rr} ${y}`,
    "Z",
  ].join(" ");
}

/** Draw one closed shape with roughjs. No-op for line/arrow/pencil. */
export function drawShapeRough(ctx: Context, el: BoardElement): void {
  // rough.canvas() needs the raw HTMLCanvasElement Konva is drawing into;
  // ctx._context.canvas === ctx.canvas._canvas.
  const rc = rough.canvas(ctx._context.canvas);
  const opts = roughOptions(el);

  switch (el.type) {
    case "rectangle":
      if (el.edges === "rounded") {
        rc.path(
          roundedRectPath(el.x, el.y, el.width, el.height, Math.min(el.width, el.height) / 6),
          opts
        );
      } else {
        rc.rectangle(el.x, el.y, el.width, el.height, opts);
      }
      break;
    case "diamond": {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      rc.polygon(
        [
          [cx, el.y],
          [el.x + el.width, cy],
          [cx, el.y + el.height],
          [el.x, cy],
        ],
        opts
      );
      break;
    }
    case "ellipse":
      rc.ellipse(el.x + el.width / 2, el.y + el.height / 2, el.width, el.height, opts);
      break;
    default:
      break; // line/arrow/pencil use Konva Line/Arrow nodes instead
  }
}

/**
 * Pressure-less pencil outline via perfect-freehand.
 * Returns a closed outline ([x,y] pairs) to be filled with the stroke color.
 */
export function getPencilOutline(
  points: number[],
  strokeWidth: number
): number[][] {
  // perfect-freehand wants [x, y] pairs; our points are flat [x1,y1,x2,y2,...]
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i + 1 < points.length; i += 2) {
    pairs.push([points[i], points[i + 1]]);
  }
  return getStroke(pairs, {
    size: strokeWidth,
    thinning: 0.5,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: false, // pressure-less per spec
    last: true,
  });
}

/** Fill a pencil outline into Konva's scene context. */
export function drawPencil(ctx: Context, el: BoardElement): void {
  if (!el.points || el.points.length < 4) return;
  const outline = getPencilOutline(el.points, el.strokeWidth);
  if (outline.length < 3) return;
  const raw = ctx._context;
  raw.beginPath();
  raw.moveTo(outline[0][0], outline[0][1]);
  for (let i = 1; i < outline.length; i++) {
    raw.lineTo(outline[i][0], outline[i][1]);
  }
  raw.closePath();
  raw.fillStyle = el.stroke;
  raw.fill();
}

/**
 * Library shapes (features/library): render the registry SVG path through
 * roughjs so Sloppiness/Fill/Dash/Opacity all behave like native shapes.
 * The path is generated in local (0..w, 0..h) space and translated into place.
 */
export function drawShapePathRough(ctx: Context, el: BoardElement): void {
  const rc = rough.canvas(ctx._context.canvas);
  const opts = roughOptions(el);
  const def = SHAPE_MAP[el.shapeId ?? "rectangle"] ?? SHAPE_MAP.rectangle;
  if (def.strokeOnly) {
    // Open paths (e.g. the UML actor) must never be filled.
    opts.fill = undefined;
  }
  const raw = ctx._context;
  raw.save();
  raw.translate(el.x, el.y);
  rc.path(def.path(el.width, el.height), opts);
  raw.restore();
}

/** True for arrows that need the custom polyline renderer: library caps,
 *  elbow routes (more than 2 points), or an inline label. */
export function needsCapArrow(el: BoardElement): boolean {
  return (
    el.startCap !== undefined ||
    el.endCap !== undefined ||
    el.startId !== undefined ||
    (el.points?.length ?? 0) > 4 ||
    (el.text ?? "") !== ""
  );
}

/**
 * Diagram/library arrows: polyline through every point (elbow routes included),
 * caps at either end (arrow/triangle/dot/bar/crow), optional label chip.
 */
export function drawArrowWithCaps(
  ctx: Context,
  el: BoardElement,
  opts: { labelBg?: string } = {}
): void {
  const pts = el.points ?? [];
  if (pts.length < 4) return;
  const raw = ctx._context;
  raw.save();
  raw.globalAlpha = el.opacity;
  raw.strokeStyle = el.stroke;
  raw.lineWidth = el.strokeWidth;
  raw.lineJoin = "round";
  raw.lineCap = "round";
  raw.setLineDash(dashArray(el.strokeStyle, el.strokeWidth));
  raw.beginPath();
  raw.moveTo(pts[0], pts[1]);
  for (let i = 2; i + 1 < pts.length; i += 2) raw.lineTo(pts[i], pts[i + 1]);
  raw.stroke();
  raw.setLineDash([]);
  raw.lineWidth = el.strokeWidth;
  const size = 8 + el.strokeWidth * 2;
  const P = (i: number) => ({ x: pts[i], y: pts[i + 1] });
  if (el.startCap && el.startCap !== "none") drawCapRaw(raw, P(0), P(2), el.startCap, size, el.stroke);
  const last = pts.length - 2;
  if (el.endCap && el.endCap !== "none") drawCapRaw(raw, P(last), P(last - 2), el.endCap, size, el.stroke);
  if (el.text) {
    const all: Array<{ x: number; y: number }> = [];
    for (let i = 0; i + 1 < pts.length; i += 2) all.push(P(i));
    drawArrowLabel(raw, el.text, all, opts.labelBg ?? "#ffffff");
  }
  raw.restore();
}

/** Line-height multiplier shared by Konva Text, the textarea editor, and measurement. */
export const TEXT_LINE_HEIGHT = 1.25;

let measureCtx: CanvasRenderingContext2D | null = null;

/**
 * Measure a text element's bbox in world units (client-only — needs a 2d
 * context). Multi-line text is measured per line; height uses the same
 * line-height as Konva Text so the textarea overlay aligns pixel-for-pixel.
 */
export function measureText(
  text: string,
  fontSize: number,
  fontFamily: string
): { width: number; height: number } {
  const lines = (text || "").split("\n");
  if (typeof document === "undefined") {
    return { width: 0, height: lines.length * fontSize * TEXT_LINE_HEIGHT };
  }
  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) {
    return { width: 0, height: lines.length * fontSize * TEXT_LINE_HEIGHT };
  }
  measureCtx.font = `${fontSize}px ${fontFamily}`;
  let width = 0;
  for (const line of lines) {
    width = Math.max(width, measureCtx.measureText(line).width);
  }
  return {
    width: Math.ceil(width),
    height: Math.ceil(lines.length * fontSize * TEXT_LINE_HEIGHT),
  };
}
