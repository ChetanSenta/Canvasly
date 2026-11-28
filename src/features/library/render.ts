/* =====================================================================
   SHAPE + DIAGRAM LIBRARY — section 4: canvas renderer
   The app renders through Konva sceneFunc (see src/lib/render.ts), which
   reuses the raw-context helpers exported here; drawLibElement is the
   standalone HTML-canvas renderer for the module's own shapes.
   ===================================================================== */
import type { BoardElement } from "@/lib/store/elementStore";
import type { LibElement, Pt, Cap, Dash } from "./types";
import { DEFAULT_STYLE } from "./types";
import { SHAPE_MAP } from "./shapes";

export interface RenderOpts { bg?: string }

export const SHAPE_LABEL_FONT = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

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
  ctx.font = `${size}px ${SHAPE_LABEL_FONT}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = o.align === "left" ? "left" : "center";
  const lines = wrapLines(ctx, text, w - 16);
  const lh = o.lineHeight ?? size * 1.3;
  const startY = o.valign === "top" ? y + 8 + lh / 2 : y + h / 2 - (lines.length * lh) / 2 + lh / 2;
  const px = o.align === "left" ? x + 12 : x + w / 2;
  lines.forEach((l, i) => ctx.fillText(l, px, startY + i * lh));
  ctx.restore();
}

export function isBoardLabel(element: BoardElement): boolean {
  return ["shape", "rectangle", "diamond", "ellipse", "arrow", "line"].includes(element.type);
}

export function isConnector(element: BoardElement): boolean {
  return element.type === "arrow" || element.type === "line";
}

let labelContext: CanvasRenderingContext2D | null = null;
export function labelMeasureContext() {
  if (!labelContext && typeof document !== "undefined") {
    labelContext = document.createElement("canvas").getContext("2d");
  }
  return labelContext;
}

function connectorCenter(points: number[]) {
  const lengths = [];
  let total = 0;
  for (let i = 2; i + 1 < points.length; i += 2) {
    const length = Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
    lengths.push(length);
    total += length;
  }
  let remaining = total / 2;
  for (const [index, length] of lengths.entries()) {
    if (length > 0 && remaining <= length) {
      const i = index * 2;
      const ratio = remaining / length;
      return { x: points[i] + (points[i + 2] - points[i]) * ratio, y: points[i + 1] + (points[i + 3] - points[i + 1]) * ratio };
    }
    remaining -= length;
  }
  return { x: points[0] ?? 0, y: points[1] ?? 0 };
}

export const SHAPE_LABEL_PADDING = 12;
export const MAX_LABEL_SHAPE_SIZE = 2400;
const MIN_LABEL_FONT_SIZE = 12;
const SAFE_AREA_GRID = 32;

type LabelBounds = { x: number; y: number; width: number; height: number };
const pathAreas = new Map<string, LabelBounds>();

/** Largest sampled axis-aligned rectangle inside the filled artwork. */
function libraryPathArea(element: BoardElement): LabelBounds {
  const fallback = { x: 0, y: 0, width: element.width, height: element.height };
  const shape = SHAPE_MAP[element.shapeId ?? "rectangle"];
  const ctx = labelMeasureContext();
  if (!shape || shape.strokeOnly || !ctx || typeof Path2D === "undefined") return fallback;

  const data = shape.path(element.width, element.height);
  const cached = pathAreas.get(data);
  if (cached) return cached;

  const path = new Path2D(data);
  const grid = SAFE_AREA_GRID;
  const dx = element.width / grid;
  const dy = element.height / grid;
  const points = Array.from({ length: grid + 1 }, (_, y) =>
    Array.from({ length: grid + 1 }, (_, x) => ctx.isPointInPath(path, x * dx, y * dy)));
  let best = { x: element.width / 2, y: element.height / 2, width: 0, height: 0 };
  const heights = new Array<number>(grid).fill(0);
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const inside = points[y][x] && points[y][x + 1] && points[y + 1][x] && points[y + 1][x + 1]
        && ctx.isPointInPath(path, (x + 0.5) * dx, (y + 0.5) * dy);
      heights[x] = inside ? heights[x] + 1 : 0;
    }
    const stack: number[] = [];
    for (let x = 0; x <= grid; x++) {
      while (stack.length && heights[stack[stack.length - 1]] > (heights[x] ?? 0)) {
        const rows = heights[stack.pop()!];
        const left = (stack.at(-1) ?? -1) + 1;
        const width = (x - left) * dx;
        const height = rows * dy;
        if (width * height > best.width * best.height) {
          best = { x: left * dx, y: (y + 1 - rows) * dy, width, height };
        }
      }
      stack.push(x);
    }
  }
  if (pathAreas.size >= 256) pathAreas.delete(pathAreas.keys().next().value!);
  pathAreas.set(data, best);
  return best;
}

/** The safe box lives in the element's local, unrotated coordinates. */
export function shapeLabelBounds(element: BoardElement): LabelBounds {
  if (isConnector(element)) {
    const center = connectorCenter(element.points ?? []);
    return { x: center.x - 80, y: center.y - 36, width: 160, height: 72 };
  }
  const shape = element.type === "shape" ? element.shapeId : element.type;
  const stroke = Math.max(0, element.strokeWidth) / 2;
  const fraction = shape === "diamond" ? 0.5 : shape === "ellipse" || shape === "circle" ? Math.SQRT1_2 : 1;
  const rounded = shape === "roundedRect" || (element.type === "rectangle" && element.edges === "rounded");
  const radius = shape === "roundedRect"
    ? Math.min(14, element.width / 4, element.height / 4)
    : Math.min(element.width, element.height) / 6;
  const inset = stroke + Math.max(SHAPE_LABEL_PADDING, rounded ? radius * (1 - Math.SQRT1_2) : 0);
  const area = element.type === "shape" && fraction === 1 && shape !== "rectangle" && !rounded
    ? libraryPathArea(element)
    : {
      x: element.width * (1 - fraction) / 2,
      y: element.height * (1 - fraction) / 2,
      width: element.width * fraction,
      height: element.height * fraction,
    };
  const paddingX = Math.min(inset, area.width / 2);
  const paddingY = Math.min(inset, area.height / 2);
  return {
    x: element.x + area.x + paddingX,
    y: element.y + area.y + paddingY,
    width: Math.max(0, area.width - 2 * paddingX),
    height: Math.max(0, area.height - 2 * paddingY),
  };
}

function hexLuminance(color: string): number | undefined {
  const match = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color);
  if (!match) return undefined;
  const hex = match[1].length === 3 ? [...match[1]].map((channel) => channel.repeat(2)).join("") : match[1];
  const channels = [0, 2, 4].map((index) => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

export function boardLabelColor(element: BoardElement, background: string): string {
  if (element.labelColor) return element.labelColor;
  const fill = isConnector(element) ? background : element.fill;
  const luminance = hexLuminance(fill) ?? hexLuminance(background) ?? 1;
  const ink = "#1f2937";
  const inkLuminance = hexLuminance(ink)!;
  if ((luminance + 0.05) / (inkLuminance + 0.05) >= 4.5) return ink;
  return luminance >= 0.179 ? "#000000" : "#ffffff";
}

function measuredWidth(ctx: CanvasRenderingContext2D, text: string): number {
  const metrics = ctx.measureText(text);
  return Math.max(metrics.width, metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight || 0);
}

function wrapLabelLines(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let current = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const candidate = current ? `${current} ${word}` : word;
      if (measuredWidth(ctx, candidate) <= width) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      current = "";
      for (const character of word) {
        if (current && measuredWidth(ctx, current + character) > width) {
          lines.push(current);
          current = "";
        }
        current += character;
      }
    }
    return [...lines, current];
  });
}

function fitEllipsis(ctx: CanvasRenderingContext2D | null, line: string, width: number): string {
  if (ctx && measuredWidth(ctx, "…") > width) return "";
  const characters = Array.from(line.trimEnd());
  while (ctx && characters.length && measuredWidth(ctx, characters.join("") + "…") > width) characters.pop();
  return characters.join("") + "…";
}

function measureLabel(ctx: CanvasRenderingContext2D | null, element: BoardElement, bounds: LabelBounds, size: number) {
  const fontFamily = element.fontFamily ?? SHAPE_LABEL_FONT;
  const requestedLineHeight = (element.labelLineHeight ?? preferredLabelFontSize(element) * 1.25)
    * size / preferredLabelFontSize(element);
  if (ctx) {
    ctx.save();
    ctx.font = `${size}px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
  }
  const value = element.text ?? "";
  const textLines = ctx ? wrapLabelLines(ctx, value, bounds.width) : value.split("\n");
  const metrics = textLines.map((text) => {
    const m = ctx?.measureText(text);
    return {
      text,
      width: m ? Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight || 0) : 0,
      shift: m ? ((m.actualBoundingBoxLeft || 0) - (m.actualBoundingBoxRight || 0)) / 2 : 0,
      ascent: (text ? m?.actualBoundingBoxAscent : undefined) ?? size * 0.65,
      descent: (text ? m?.actualBoundingBoxDescent : undefined) ?? size * 0.15,
    };
  });
  const lineHeight = metrics.reduce((height, line) => Math.max(height, line.ascent + line.descent), requestedLineHeight);
  const first = metrics[0];
  const last = metrics[metrics.length - 1];
  const height = first.ascent + (metrics.length - 1) * lineHeight + last.descent;
  const widest = metrics.reduce((width, line) => Math.max(width, line.width), 0);
  ctx?.restore();
  return { metrics, widest, height, lineHeight, fontFamily };
}

export function preferredLabelFontSize(element: BoardElement): number {
  return element.fontSize ?? (isConnector(element) ? 16 : Math.min(30, Math.max(16, shapeLabelBounds(element).height * 0.4)));
}

/** Grow around the shape center so rotation and the label anchor stay put. */
export function fitLabelShape(element: BoardElement, text: string, fontSize = preferredLabelFontSize(element)): BoardElement {
  if (isConnector(element) || !text.trim()) return { ...element, text };
  const ctx = labelMeasureContext();
  if (!ctx) return { ...element, text, fontSize };

  const originalWidth = Math.max(1, element.width);
  const originalHeight = Math.max(1, element.height);
  const label = { ...element, text, fontSize };
  const shapeAt = (scale: number) => ({ ...label, width: originalWidth * scale, height: originalHeight * scale });
  const fits = (scale: number) => {
    const bounds = shapeLabelBounds(shapeAt(scale));
    if (bounds.width <= 0 || bounds.height <= 0) return false;
    const measurement = measureLabel(ctx, label, bounds, fontSize);
    return measurement.height <= bounds.height && measurement.widest <= bounds.width;
  };
  const maximum = Math.max(1, MAX_LABEL_SHAPE_SIZE / Math.max(originalWidth, originalHeight));
  let scale = 1;
  if (!fits(scale)) {
    let lower = 1;
    let upper = Math.min(maximum, 2);
    while (upper < maximum && !fits(upper)) {
      lower = upper;
      upper = Math.min(maximum, upper * 2);
    }
    for (let step = 0; step < 12; step++) {
      const mid = (lower + upper) / 2;
      if (fits(mid)) upper = mid;
      else lower = mid;
    }
    scale = upper;
  }

  const width = originalWidth * scale;
  const height = originalHeight * scale;
  return {
    ...element, text, fontSize, width, height,
    x: element.x - (width - element.width) / 2,
    y: element.y - (height - element.height) / 2,
  };
}

export function layoutShapeLabel(ctx: CanvasRenderingContext2D | null, element: BoardElement) {
  const bounds = shapeLabelBounds(element);
  const connector = isConnector(element);
  let fontSize = preferredLabelFontSize(element);
  let measured = measureLabel(ctx, element, bounds, fontSize);
  const fits = (layout: typeof measured) => layout.height <= bounds.height && layout.widest <= bounds.width;
  const minimum = Math.min(fontSize, MIN_LABEL_FONT_SIZE);
  if (!fits(measured) && fontSize > minimum) {
    let lower = minimum;
    let upper = fontSize;
    measured = measureLabel(ctx, element, bounds, lower);
    if (fits(measured)) {
      for (let step = 0; step < 12; step++) {
        const mid = (lower + upper) / 2;
        const candidate = measureLabel(ctx, element, bounds, mid);
        if (fits(candidate)) {
          lower = mid;
          measured = candidate;
        } else {
          upper = mid;
        }
      }
    }
    fontSize = lower;
  }

  if (!fits(measured)) {
    const lines = measured.metrics.map(({ text }) => text);
    ctx?.save();
    if (ctx) ctx.font = `${fontSize}px ${measured.fontFamily}`;
    const maxLines = Math.max(1, Math.floor(bounds.height / measured.lineHeight));
    lines.splice(maxLines);
    lines[lines.length - 1] = fitEllipsis(ctx, lines[lines.length - 1] ?? "", bounds.width);
    ctx?.restore();
    measured = measureLabel(ctx, { ...element, text: lines.join("\n") }, bounds, fontSize);
    // Extremely small or open artwork may have no room for even the ellipsis.
    if (!fits(measured)) measured = { ...measured, metrics: [], height: 0, widest: 0 };
  }

  const { metrics, lineHeight, fontFamily, widest } = measured;
  const height = measured.height || Math.min(lineHeight, bounds.height);
  const top = bounds.y + (bounds.height - height) / 2;
  const x = bounds.x + bounds.width / 2;
  const y = top + (metrics[0]?.ascent ?? lineHeight / 2);
  const lines = metrics.map((line, index) => ({ text: line.text, x: x + line.shift, y: y + index * lineHeight }));
  const pillWidth = Math.max(28, Math.min(bounds.width, widest) + 16);
  return {
    lines, align: "center", x, y, top, height, lineHeight, fontSize, fontFamily, bounds,
    pill: connector ? { x: x - pillWidth / 2, y: top - 4, width: pillWidth, height: height + 8 } : null,
  } as const;
}

export function drawShapeLabel(ctx: CanvasRenderingContext2D, element: BoardElement, background: string, editing = false) {
  if (!element.text && !(editing && isConnector(element))) return;
  const layout = layoutShapeLabel(labelMeasureContext() ?? ctx, element);
  ctx.save();
  ctx.setLineDash([]);
  if (layout.pill) {
    const { x, y, width, height } = layout.pill;
    const placeholderWidth = !element.text && editing ? 112 : width;
    ctx.fillStyle = background;
    ctx.beginPath();
    ctx.roundRect(x + (width - placeholderWidth) / 2, y, placeholderWidth, height, 5);
    ctx.fill();
  }
  ctx.fillStyle = boardLabelColor(element, background);
  ctx.font = `${layout.fontSize}px ${layout.fontFamily}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = layout.align;
  ctx.beginPath();
  const { x, y, width, height } = layout.bounds;
  ctx.rect(x, y, width, height);
  ctx.clip();
  layout.lines.forEach((line) => ctx.fillText(line.text, line.x, line.y));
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
  ctx.font = `13px ${SHAPE_LABEL_FONT}`;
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
