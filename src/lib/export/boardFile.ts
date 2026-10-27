import { nanoid } from "nanoid";
import type { BoardElement, ElementType } from "@/lib/store/elementStore";
import { isValidImageSrc } from "@/lib/image";

/**
 * Board file format for JSON export/import (Phase 8). Pure and DOM-free so
 * it stays unit-testable; parse sanitizes every field instead of trusting
 * the file.
 */

export interface BoardFile {
  version: 1;
  type: "live-board";
  elements: BoardElement[];
}

const VALID_TYPES = new Set<ElementType>([
  "rectangle", "diamond", "ellipse", "line", "arrow", "pencil", "text", "image", "shape",
]);
const VALID_STROKE_STYLES = new Set(["solid", "dashed", "dotted"]);
const VALID_EDGES = new Set(["straight", "rounded"]);
const VALID_SLOPPINESS = new Set([0, 1, 2]);
const VALID_CAPS = new Set(["none", "arrow", "triangle", "dot", "bar", "crow"]);
const VALID_SIDES = new Set(["t", "r", "b", "l"]);
const VALID_ROUTES = new Set(["straight", "elbow"]);

export function serializeBoard(elements: BoardElement[]): string {
  const payload: BoardFile = { version: 1, type: "live-board", elements };
  return JSON.stringify(payload, null, 2);
}

function num(v: unknown, d: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : d;
}

function str(v: unknown, d: string): string {
  return typeof v === "string" ? v : d;
}

/** Coerce one raw JSON value into a valid BoardElement, or null if hopeless. */
function sanitizeElement(raw: unknown): BoardElement | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.type !== "string" || !VALID_TYPES.has(o.type as ElementType)) return null;

  const strokeStyle = VALID_STROKE_STYLES.has(String(o.strokeStyle))
    ? (o.strokeStyle as BoardElement["strokeStyle"])
    : "solid";
  const edges = VALID_EDGES.has(String(o.edges))
    ? (o.edges as BoardElement["edges"])
    : "straight";
  const sloppiness = VALID_SLOPPINESS.has(Number(o.sloppiness))
    ? (Number(o.sloppiness) as BoardElement["sloppiness"])
    : 1;
  const points =
    Array.isArray(o.points) && o.points.every((n) => typeof n === "number" && Number.isFinite(n))
      ? (o.points as number[])
      : null;
  // Groups (Phase 12): sane strings only, shallow nesting capped.
  const groupIds =
    Array.isArray(o.groupIds) && o.groupIds.length > 0
      ? o.groupIds
          .filter((g): g is string => typeof g === "string" && g.length > 0 && g.length <= 32)
          .slice(0, 8)
      : [];

  const el: BoardElement = {
    id: str(o.id, nanoid(10)),
    type: o.type as ElementType,
    x: num(o.x, 0),
    y: num(o.y, 0),
    width: Math.max(1, num(o.width, 1)),
    height: Math.max(1, num(o.height, 1)),
    points,
    stroke: str(o.stroke, "#1f2937"),
    strokeWidth: Math.max(0.5, num(o.strokeWidth, 2)),
    strokeStyle,
    fill: str(o.fill, "transparent"),
    opacity: Math.min(1, Math.max(0, num(o.opacity, 1))),
    sloppiness,
    edges,
    rotation: num(o.rotation, 0),
  };
  if (groupIds.length > 0) el.groupIds = groupIds;
  if (o.locked === true) el.locked = true;
  if (o.type === "text") {
    el.text = str(o.text, "");
    el.fontSize = Math.max(6, num(o.fontSize, 20));
    el.fontFamily = str(o.fontFamily, "Inter");
  }
  if (o.type === "image") {
    // An image without a decodable data-URL payload is hopeless — drop it.
    if (!isValidImageSrc(o.src)) return null;
    el.src = o.src;
  }
  // ---- Shape library fields (features/library) ----
  if (o.type === "shape") {
    el.shapeId = str(o.shapeId, "rectangle").slice(0, 40);
  }
  if (o.type === "shape" || o.type === "arrow" || o.type === "line") {
    if (typeof o.text === "string") el.text = o.text;
    if (typeof o.fontSize === "number" && Number.isFinite(o.fontSize)) {
      el.fontSize = Math.max(6, o.fontSize);
    }
    if (typeof o.fontFamily === "string") el.fontFamily = o.fontFamily;
  }
  if (o.type === "shape") {
    if (typeof o.labelColor === "string") el.labelColor = o.labelColor;
    if (o.labelAlign === "left" || o.labelAlign === "center") el.labelAlign = o.labelAlign;
    if (o.labelValign === "top" || o.labelValign === "middle") el.labelValign = o.labelValign;
    if (typeof o.labelLineHeight === "number" && Number.isFinite(o.labelLineHeight)) {
      el.labelLineHeight = Math.max(4, o.labelLineHeight);
    }
  }
  if (o.type === "arrow" || o.type === "line") {
    if (typeof o.startId === "string" && o.startId.length > 0 && o.startId.length <= 64) {
      el.startId = o.startId;
    }
    if (typeof o.endId === "string" && o.endId.length > 0 && o.endId.length <= 64) {
      el.endId = o.endId;
    }
    if (VALID_CAPS.has(String(o.startCap))) el.startCap = o.startCap as BoardElement["startCap"];
    if (VALID_CAPS.has(String(o.endCap))) el.endCap = o.endCap as BoardElement["endCap"];
    if (VALID_ROUTES.has(String(o.route))) el.route = o.route as BoardElement["route"];
    if (VALID_SIDES.has(String(o.sa))) el.sa = o.sa as BoardElement["sa"];
    if (VALID_SIDES.has(String(o.sb))) el.sb = o.sb as BoardElement["sb"];
    if (typeof o.fixed === "boolean") el.fixed = o.fixed;
  }
  return el;
}

/**
 * Parse and validate a `.json` board file. Throws with a human-readable
 * message when the file isn't a live-board; silently drops individual
 * elements that don't sanitize.
 */
export function parseBoardFile(text: string): BoardElement[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON file");
  }
  if (
    typeof data !== "object" ||
    data === null ||
    (data as BoardFile).type !== "live-board" ||
    !Array.isArray((data as BoardFile).elements)
  ) {
    throw new Error("Not a live-board export file");
  }
  return (data as BoardFile).elements
    .map(sanitizeElement)
    .filter((el): el is BoardElement => el !== null);
}
