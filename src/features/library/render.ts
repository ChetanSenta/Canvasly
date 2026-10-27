/* =====================================================================
   SHAPE + DIAGRAM LIBRARY — section 4: canvas renderer
   The app renders through Konva sceneFunc (see src/lib/render.ts), which
   reuses the raw-context helpers exported here; drawLibElement is the
   standalone HTML-canvas renderer for the module's own shapes.
   ===================================================================== */
import type { LibElement, Pt, Cap, Dash } from "./types";
import { DEFAULT_STYLE } from "./types";
import { SHAPE_MAP } from "./shapes";

export interface RenderOpts { bg?: string }

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

export const dashArray = (d: Dash | undefined, lw: number) =>
  d === "dashed" ? [lw * 4, lw * 3] : d === "dotted" ? [0.1, lw * 2.6] : [];

export function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  return text.split("\n").flatMap((para) => {
    const out: string[] = []; let cur = "";
    for (const word of para.split(" ")) {
      const t = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = word; } else cur = t;
    }
    out.push(cur);
    return out;
  });
}

export function drawText(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number,
  o: Pick<LibElement, "fontSize" | "align" | "valign" | "textColor" | "lineHeight">
) {
  const size = o.fontSize ?? 16;
  ctx.save();
  ctx.setLineDash([]);
  ctx.fillStyle = o.textColor ?? "#1e293b";
  ctx.font = `${size}px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = o.align === "left" ? "left" : "center";
  const lines = wrapLines(ctx, text, w - 16);
  const lh = o.lineHeight ?? size * 1.3;
  const startY = o.valign === "top" ? y + 8 + lh / 2 : y + h / 2 - (lines.length * lh) / 2 + lh / 2;
  const px = o.align === "left" ? x + 12 : x + w / 2;
  lines.forEach((l, i) => ctx.fillText(l, px, startY + i * lh));
  ctx.restore();
}

/** Draw one arrow cap at `tip`, oriented away from `from` (raw 2D context). */
export function drawCapRaw(
  ctx: CanvasRenderingContext2D, tip: Pt, from: Pt, cap: Cap, s: number, color: string
) {
  if (cap === "none") return;
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(Math.atan2(tip.y - from.y, tip.x - from.x));
  ctx.setLineDash([]);
  ctx.beginPath();
  if (cap === "arrow" || cap === "triangle") {
    ctx.moveTo(-s, -s * 0.55); ctx.lineTo(0, 0); ctx.lineTo(-s, s * 0.55);
    if (cap === "triangle") { ctx.closePath(); ctx.fillStyle = color; ctx.fill(); }
  } else if (cap === "dot") {
    ctx.arc(-s * 0.35, 0, s * 0.35, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  } else if (cap === "bar") {
    ctx.moveTo(-s * 0.5, -s * 0.6); ctx.lineTo(-s * 0.5, s * 0.6);
    ctx.moveTo(-s * 0.9, -s * 0.6); ctx.lineTo(-s * 0.9, s * 0.6);
  } else if (cap === "crow") {
    ctx.moveTo(-s, 0); ctx.lineTo(0, -s * 0.6);
    ctx.moveTo(-s, 0); ctx.lineTo(0, 0);
    ctx.moveTo(-s, 0); ctx.lineTo(0, s * 0.6);
  }
  ctx.stroke();
  ctx.restore();
}

/** Midpoint + geometry of an arrow's label box (shared by canvas + SVG). */
export function arrowLabelBox(pts: Pt[], text: string): { mx: number; my: number; tw: number; th: number } {
  const n = pts.length;
  const i = Math.floor((n - 1) / 2);
  const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
  return { mx, my, tw: Math.max(text.length * 7.2 + 14, 20), th: 22 };
}

/** Draw an arrow label on a raw 2D context (bg chip + text). */
export function drawArrowLabel(
  ctx: CanvasRenderingContext2D, text: string, pts: Pt[], bg: string, color = "#1e293b"
) {
  const { mx, my, tw, th } = arrowLabelBox(pts, text);
  ctx.save();
  ctx.setLineDash([]);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = bg;
  ctx.fillRect(mx - tw / 2, my - th / 2, tw, th);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, mx, my + 1);
  ctx.restore();
}

function drawCap(ctx: CanvasRenderingContext2D, tip: Pt, from: Pt, cap: Cap, s: number) {
  drawCapRaw(ctx, tip, from, cap, s, ctx.strokeStyle as string);
}

/** Standalone HTML-canvas renderer for LibElements (export/reference). */
export function drawLibElement(ctx: CanvasRenderingContext2D, el: LibElement, opts: RenderOpts = {}) {
  const lw = el.strokeWidth ?? 2;
  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;
  ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.strokeStyle = el.stroke ?? DEFAULT_STYLE.stroke;
  ctx.fillStyle = el.fill ?? "transparent";
  ctx.setLineDash(dashArray(el.dash, lw));
  if (el.type === "shape") {
    const def = SHAPE_MAP[el.shape ?? "rectangle"] ?? SHAPE_MAP.rectangle;
    ctx.translate(el.x, el.y);
    const p = new Path2D(def.path(el.w, el.h));
    if (!def.strokeOnly && el.fill !== undefined && el.fill !== "transparent") ctx.fill(p);
    ctx.stroke(p);
    if (el.text) drawText(ctx, el.text, 0, 0, el.w, el.h, el);
  } else if (el.type === "text") {
    drawText(ctx, el.text ?? "", el.x, el.y, el.w, el.h, { ...el, valign: "middle" });
  } else if (el.points && el.points.length > 1) {
    const pts = el.points, n = pts.length, size = 8 + lw * 2;
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.stroke();
    drawCap(ctx, pts[0], pts[1], el.startCap ?? "none", size);
    drawCap(ctx, pts[n - 1], pts[n - 2], el.endCap ?? "none", size);
    if (el.text) {
      const bg = opts.bg ?? "#ffffff";
      drawArrowLabel(ctx, el.text, pts, bg);
    }
  }
  ctx.restore();
}

export const renderAll = (ctx: CanvasRenderingContext2D, els: LibElement[], opts?: RenderOpts) =>
  els.forEach((e) => drawLibElement(ctx, e, opts));
