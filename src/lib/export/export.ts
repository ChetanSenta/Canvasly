import type Konva from "konva";
import rough from "roughjs";
import type { RoughSVG } from "roughjs/bin/svg";
import { nanoid } from "nanoid";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { useUIStore } from "@/lib/store/uiStore";
import { ydoc, yElements } from "@/lib/collab/doc";
import { undoManager } from "@/lib/collab/undo";
import { unionBounds, elementCenter, type Rect } from "@/lib/selection";
import {
  getPencilOutline,
  roughOptions,
  roundedRectPath,
  needsCapArrow,
  TEXT_LINE_HEIGHT,
} from "@/lib/render";
import { SHAPE_MAP } from "@/features/library/shapes";
import { wrapLines, arrowLabelBox } from "@/features/library/render";
import { serializeBoard, parseBoardFile } from "./boardFile";

/**
 * Export/import (Phase 8): PNG via Konva (viewport is temporarily fitted to
 * the content so offscreen elements are captured, then restored synchronously),
 * SVG built from element geometry (roughjs svg renderer), JSON via the
 * validated board-file format.
 */

const EXPORT_PAD = 16; // world units of padding around content
const MAX_EXPORT_DIM = 8192; // hard cap on output pixels (safety)
const SVG_NS = "http://www.w3.org/2000/svg";

let stage: Konva.Stage | null = null;

/** CanvasStage registers its Konva stage here so export can render from it. */
export function registerStage(s: Konva.Stage | null): void {
  stage = s;
}

/** What to export: the selection when something is selected, else everything. */
function exportTargets(): { els: BoardElement[]; bounds: Rect } | null {
  const { elements, draft } = useElementStore.getState();
  if (elements.length === 0 || draft) return null;
  const { selectedIds } = useUIStore.getState();
  const selected = elements.filter((el) => selectedIds.includes(el.id));
  const els = selected.length > 0 ? selected : elements;
  const b = unionBounds(els);
  const bounds: Rect = {
    x: b.x - EXPORT_PAD,
    y: b.y - EXPORT_PAD,
    width: b.width + EXPORT_PAD * 2,
    height: b.height + EXPORT_PAD * 2,
  };
  return { els, bounds };
}

function downloadURL(url: string, filename: string): void {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  downloadURL(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function compositeOnBackground(
  dataUrl: string,
  width: number,
  height: number,
  background: string,
  filename: string
): void {
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    downloadURL(canvas.toDataURL("image/png"), filename);
  };
  img.src = dataUrl;
}

export interface PngOptions {
  /** Output pixels per world unit; output is capped at MAX_EXPORT_DIM. */
  scale: 1 | 2 | 3 | 4;
  transparent: boolean;
}

/**
 * Export PNG. The stage viewport is fitted to the content bounds first (so
 * elements outside the current view are still captured), the image is taken,
 * and the user's viewport is restored — all synchronously, so nothing flickers.
 * At scale 1 the output is ~1 image pixel per world unit.
 */
export function exportPNG(opts: PngOptions): boolean {
  const target = exportTargets();
  if (!stage || !target) return false;
  const { bounds } = target;

  const prev = {
    x: stage.x(),
    y: stage.y(),
    sx: stage.scaleX(),
    sy: stage.scaleY(),
  };
  const vw = stage.width();
  const vh = stage.height();
  if (vw <= 0 || vh <= 0) return false;

  const fit = Math.min(vw / bounds.width, vh / bounds.height) || 1;
  const rx = (vw - bounds.width * fit) / 2;
  const ry = (vh - bounds.height * fit) / 2;
  stage.position({ x: rx - bounds.x * fit, y: ry - bounds.y * fit });
  stage.scale({ x: fit, y: fit });
  // Viewport-culled nodes (Phase 13) must be captured too: reveal them for
  // the export draw, then hide them again before the screen redraws. All in
  // this synchronous block, so nothing flickers.
  const culledNodes = stage.find((n: Konva.Node) => n.getAttr("culled") === true);
  culledNodes.forEach((n) => n.visible(true));
  stage.getLayers().forEach((l) => l.draw());

  // Output pixels per world unit = opts.scale; expressed as Konva pixelRatio
  // relative to the fitted stage scale, then capped to MAX_EXPORT_DIM.
  let pixelRatio = opts.scale / fit;
  const outMax = Math.max(bounds.width, bounds.height) * opts.scale;
  if (outMax > MAX_EXPORT_DIM) pixelRatio *= MAX_EXPORT_DIM / outMax;

  const dataUrl = stage.toDataURL({
    x: rx,
    y: ry,
    width: bounds.width * fit,
    height: bounds.height * fit,
    pixelRatio,
    mimeType: "image/png",
  });

  stage.position({ x: prev.x, y: prev.y });
  stage.scale({ x: prev.sx, y: prev.sy });
  culledNodes.forEach((n) => n.visible(false));
  stage.getLayers().forEach((l) => l.draw());

  const outW = bounds.width * fit * pixelRatio;
  const outH = bounds.height * fit * pixelRatio;
  if (opts.transparent) {
    downloadURL(dataUrl, "board.png");
  } else {
    compositeOnBackground(dataUrl, outW, outH, "#ffffff", "board.png");
  }
  return true;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function serialize(node: Element): string {
  return new XMLSerializer().serializeToString(node);
}

/** SVG for lines/arrows (Konva-native geometry + arrowhead polygon). */
function svgLineArrow(el: BoardElement): string {
  const pts = el.points ?? [];
  if (pts.length < 4) return "";
  const [x1, y1, x2, y2] = pts;
  const sw = el.strokeWidth;
  let dash = "";
  if (el.strokeStyle === "dashed") dash = ` stroke-dasharray="${sw * 3} ${sw * 2}"`;
  if (el.strokeStyle === "dotted") dash = ` stroke-dasharray="0.01 ${sw * 2}" stroke-linecap="round"`;
  let head = "";
  if (el.type === "arrow") {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const L = 12;
    const W = 12; // matches Konva pointerLength/pointerWidth
    const bx = x2 - ux * L;
    const by = y2 - uy * L;
    const nx = -uy * (W / 2);
    const ny = ux * (W / 2);
    head = `<polygon points="${x2},${y2} ${bx + nx},${by + ny} ${bx - nx},${by - ny}" fill="${escapeXml(el.stroke)}"/>`;
  }
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${escapeXml(el.stroke)}" stroke-width="${sw}"${dash}/>${head}`;
}

/** SVG for pencil: perfect-freehand outline filled with the stroke color. */
function svgPencil(el: BoardElement): string {
  const outline = getPencilOutline(el.points ?? [], el.strokeWidth);
  if (outline.length < 3) return "";
  const d = "M " + outline.map((p) => `${p[0]} ${p[1]}`).join(" L ") + " Z";
  return `<path d="${d}" fill="${escapeXml(el.stroke)}" stroke="none"/>`;
}

/**
 * SVG for text. Baseline math mirrors Konva Text: line boxes of
 * lineHeight*fontSize with glyphs centered in each box (baseline "middle"),
 * first box starting at y.
 */
function svgText(el: BoardElement): string {
  const fs = el.fontSize ?? 20;
  const lh = fs * TEXT_LINE_HEIGHT;
  const lines = (el.text ?? "").split("\n");
  const baselineY = el.y + lh / 2;
  const tspans = lines
    .map(
      (line, i) =>
        `<tspan x="${el.x}" dy="${i === 0 ? 0 : lh}">${escapeXml(line) === "" ? " " : escapeXml(line)}</tspan>`
    )
    .join("");
  return (
    `<text x="${el.x}" y="${baselineY}" fill="${escapeXml(el.stroke)}"` +
    ` font-size="${fs}" font-family="${escapeXml(el.fontFamily ?? "Inter")}"` +
    ` dominant-baseline="middle" xml:space="preserve">${tspans}</text>`
  );
}

const LABEL_FONT = "ui-sans-serif, system-ui, -apple-system, sans-serif";

/** Offscreen 2D context for measuring/wrapping label text in SVG export. */
let measureCtx: CanvasRenderingContext2D | null = null;
function labelMeasureContext(): CanvasRenderingContext2D | null {
  if (measureCtx) return measureCtx;
  if (typeof document === "undefined") return null;
  measureCtx = document.createElement("canvas").getContext("2d");
  return measureCtx;
}

/**
 * SVG for a library shape: registry path through roughjs (translated into
 * place) + the centered label, mirroring the Konva scene renderer.
 */
function svgShape(el: BoardElement, rc: RoughSVG): string {
  const def = SHAPE_MAP[el.shapeId ?? "rectangle"] ?? SHAPE_MAP.rectangle;
  const opts = roughOptions(el);
  if (def.strokeOnly) {
    opts.fill = undefined;
  }
  const node = rc.path(def.path(el.width, el.height), opts);
  node.setAttribute("transform", `translate(${el.x} ${el.y})`);
  let label = "";
  if (el.text) {
    const fs = el.fontSize ?? 16;
    const lh = el.labelLineHeight ?? fs * 1.3;
    let lines = el.text.split("\n");
    const ctx = labelMeasureContext();
    if (ctx) {
      ctx.font = `${fs}px ${LABEL_FONT}`;
      lines = wrapLines(ctx, el.text, Math.max(10, el.width - 16));
    }
    const align = el.labelAlign ?? "center";
    const px = align === "left" ? el.x + 12 : el.x + el.width / 2;
    const top = el.labelValign === "top" ? el.y + 8 : el.y + el.height / 2 - (lines.length * lh) / 2;
    const tspans = lines
      .map((l, i) => `<tspan x="${px}" dy="${i === 0 ? 0 : lh}">${l === "" ? " " : escapeXml(l)}</tspan>`)
      .join("");
    label =
      `<text x="${px}" y="${top + lh / 2}" fill="${escapeXml(el.labelColor ?? el.stroke)}"` +
      ` font-size="${fs}" font-family="${LABEL_FONT}"` +
      ` text-anchor="${align === "left" ? "start" : "middle"}" dominant-baseline="middle" xml:space="preserve">${tspans}</text>`;
  }
  return serialize(node) + label;
}

/** SVG for one arrow cap at `tip`, oriented away from `from` (mirrors drawCapRaw). */
function svgCap(
  tip: { x: number; y: number },
  from: { x: number; y: number },
  cap: string,
  s: number,
  color: string
): string {
  const deg = (Math.atan2(tip.y - from.y, tip.x - from.x) * 180) / Math.PI;
  const g = (inner: string) =>
    `<g transform="translate(${tip.x} ${tip.y}) rotate(${deg})" stroke="${escapeXml(color)}" stroke-width="2" fill="none">${inner}</g>`;
  switch (cap) {
    case "arrow":
      return g(`<polyline points="${-s},${-s * 0.55} 0,0 ${-s},${s * 0.55}"/>`);
    case "triangle":
      return `<g transform="translate(${tip.x} ${tip.y}) rotate(${deg})"><polygon points="${-s},${-s * 0.55} 0,0 ${-s},${s * 0.55}" fill="${escapeXml(color)}"/></g>`;
    case "dot":
      return `<g transform="translate(${tip.x} ${tip.y}) rotate(${deg})"><circle cx="${-s * 0.35}" cy="0" r="${s * 0.35}" fill="${escapeXml(color)}"/></g>`;
    case "bar":
      return g(
        `<line x1="${-s * 0.5}" y1="${-s * 0.6}" x2="${-s * 0.5}" y2="${s * 0.6}"/>` +
          `<line x1="${-s * 0.9}" y1="${-s * 0.6}" x2="${-s * 0.9}" y2="${s * 0.6}"/>`
      );
    case "crow":
      return g(
        `<line x1="${-s}" y1="0" x2="0" y2="${-s * 0.6}"/>` +
          `<line x1="${-s}" y1="0" x2="0" y2="0"/>` +
          `<line x1="${-s}" y1="0" x2="0" y2="${s * 0.6}"/>`
      );
    default:
      return "";
  }
}

/** SVG for library/diagram arrows: polyline + caps + label chip. */
function svgCappedArrow(el: BoardElement): string {
  const pts = el.points ?? [];
  if (pts.length < 4) return "";
  const sw = el.strokeWidth;
  let dash = "";
  if (el.strokeStyle === "dashed") dash = ` stroke-dasharray="${sw * 3} ${sw * 2}"`;
  if (el.strokeStyle === "dotted") dash = ` stroke-dasharray="0.01 ${sw * 2}" stroke-linecap="round"`;
  let d = `M ${pts[0]} ${pts[1]}`;
  for (let i = 2; i + 1 < pts.length; i += 2) d += ` L ${pts[i]} ${pts[i + 1]}`;
  const body =
    `<path d="${d}" fill="none" stroke="${escapeXml(el.stroke)}" stroke-width="${sw}"` +
    ` stroke-linejoin="round" stroke-linecap="round"${dash}/>`;
  const P = (i: number) => ({ x: pts[i], y: pts[i + 1] });
  const size = 8 + sw * 2;
  let caps = "";
  if (el.startCap && el.startCap !== "none") caps += svgCap(P(0), P(2), el.startCap, size, el.stroke);
  const last = pts.length - 2;
  if (el.endCap && el.endCap !== "none") caps += svgCap(P(last), P(last - 2), el.endCap, size, el.stroke);
  let label = "";
  if (el.text) {
    const all: Array<{ x: number; y: number }> = [];
    for (let i = 0; i + 1 < pts.length; i += 2) all.push(P(i));
    const box = arrowLabelBox(all, el.text);
    label =
      `<rect x="${box.mx - box.tw / 2}" y="${box.my - box.th / 2}" width="${box.tw}" height="${box.th}" rx="4" fill="#ffffff"/>` +
      `<text x="${box.mx}" y="${box.my + 1}" fill="#1e293b" font-size="13" font-family="${LABEL_FONT}" text-anchor="middle" dominant-baseline="middle">${escapeXml(el.text)}</text>`;
  }
  return body + caps + label;
}

function svgForElement(el: BoardElement, rc: RoughSVG): string {
  const opts = roughOptions(el);
  let inner: string;
  switch (el.type) {
    case "shape":
      inner = svgShape(el, rc);
      break;
    case "rectangle":
      inner =
        el.edges === "rounded"
          ? serialize(rc.path(roundedRectPath(el.x, el.y, el.width, el.height, Math.min(el.width, el.height) / 6), opts))
          : serialize(rc.rectangle(el.x, el.y, el.width, el.height, opts));
      break;
    case "diamond": {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      inner = serialize(
        rc.polygon(
          [[cx, el.y], [el.x + el.width, cy], [cx, el.y + el.height], [el.x, cy]],
          opts
        )
      );
      break;
    }
    case "ellipse":
      inner = serialize(
        rc.ellipse(el.x + el.width / 2, el.y + el.height / 2, el.width, el.height, opts)
      );
      break;
    case "line":
    case "arrow":
      inner = needsCapArrow(el) ? svgCappedArrow(el) : svgLineArrow(el);
      break;
    case "pencil":
      inner = svgPencil(el);
      break;
    case "image":
      inner = el.src
        ? `<image href="${escapeXml(el.src)}" x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" preserveAspectRatio="none"/>`
        : "";
      break;
    case "text":
      inner = svgText(el);
      break;
  }
  const c = elementCenter(el);
  const rot = el.rotation
    ? ` transform="rotate(${el.rotation} ${c.x} ${c.y})"`
    : "";
  return `<g${rot} opacity="${el.opacity}">${inner}</g>`;
}

/** Export SVG built directly from element geometry (no rasterization). */
export function exportSVG(): boolean {
  const target = exportTargets();
  if (!target) return false;
  const { els, bounds } = target;
  const holder = document.createElementNS(SVG_NS, "svg");
  const rc = rough.svg(holder as SVGSVGElement);
  const body = els.map((el) => svgForElement(el, rc)).join("");
  const svg =
    `<svg xmlns="${SVG_NS}" width="${bounds.width}" height="${bounds.height}"` +
    ` viewBox="${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}">${body}</svg>`;
  downloadBlob(new Blob([svg], { type: "image/svg+xml" }), "board.svg");
  return true;
}

export function exportJSON(): boolean {
  const els = useElementStore.getState().elements;
  if (els.length === 0) return false;
  downloadBlob(
    new Blob([serializeBoard(els)], { type: "application/json" }),
    "board.json"
  );
  return true;
}

/**
 * Import a `.json` board file, REPLACING the current canvas in one
 * transaction (undoable as a single step). Returns the element count.
 */
export async function importJSON(file: File): Promise<number> {
  const els = parseBoardFile(await file.text());
  ydoc.transact(() => {
    if (yElements.length > 0) yElements.delete(0, yElements.length);
    if (els.length > 0) yElements.insert(0, els.map((el) => ({ ...el, id: el.id || nanoid(10) })));
  }, "transform");
  undoManager.stopCapturing();
  useUIStore.getState().setSelectedIds([]);
  return els.length;
}
