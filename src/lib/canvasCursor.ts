import type { HandleId } from "@/lib/selection";
import type { ToolType } from "@/lib/store/uiStore";

export type CursorTarget =
  | "empty" | "object" | "locked" | "rotate" | "endpoint" | "text"
  | { handle: HandleId; rotation: number };

const handleAngles: Record<HandleId, number> = {
  e: 0, se: 45, s: 90, sw: 135, w: 180, nw: 225, n: 270, ne: 315,
};
const resizeCursors = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"];

function customCursor(path: string, x: number, y: number) {
  const uri = (size: number) => {
    const shape = (color: string, width: number) =>
      `<path d="${path}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">${shape("#171421", 5)}${shape("#fff", 2)}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  };
  const standard = uri(32);
  const hidpi = `image-set(${standard} 1x, ${uri(64)} 2x) ${x} ${y}, crosshair`;
  return typeof CSS !== "undefined" && CSS.supports("cursor", hidpi)
    ? hidpi
    : `${standard} ${x} ${y}, crosshair`;
}

export const ERASER_CURSOR_RADIUS = 8;

const rotateCursor = customCursor("M25 12a10 10 0 1 0 0 9 M25 5v7h-7", 16, 16);
const toolCursors: Record<ToolType, string> = {
  select: "default",
  hand: "grab",
  rectangle: "crosshair",
  diamond: "crosshair",
  ellipse: "crosshair",
  line: "crosshair",
  arrow: "crosshair",
  pencil: customCursor("M5 27l2-8L22 4l6 6-15 15z M19 7l6 6", 5, 27),
  text: "text",
  image: "crosshair",
  eraser: customCursor(`M${16 + ERASER_CURSOR_RADIUS} 16a${ERASER_CURSOR_RADIUS} ${ERASER_CURSOR_RADIUS} 0 1 1-${2 * ERASER_CURSOR_RADIUS} 0 a${ERASER_CURSOR_RADIUS} ${ERASER_CURSOR_RADIUS} 0 1 1 ${2 * ERASER_CURSOR_RADIUS} 0`, 16, 16),
  library: "copy",
};

export function getCursor({
  tool, target = "empty", drag, panning = false, space = false, canEdit = true,
}: {
  tool: ToolType;
  target?: CursorTarget;
  drag?: CursorTarget | "marquee";
  panning?: boolean;
  space?: boolean;
  canEdit?: boolean;
}): string {
  if (target === "text") return "text";
  if (panning) return "grabbing";
  if (tool === "hand" || space) return "grab";
  if (!canEdit) return tool === "select" ? "default" : "not-allowed";
  if (tool !== "select") return toolCursors[tool];

  const hit = drag ?? target;
  if (typeof hit === "object") {
    const step = Math.round((handleAngles[hit.handle] + hit.rotation) / 45);
    return resizeCursors[((step % 4) + 4) % 4];
  }
  switch (hit) {
    case "object": return "move";
    case "endpoint": return drag ? "move" : "crosshair";
    case "rotate": return rotateCursor;
    case "marquee": return "crosshair";
    default: return "default";
  }
}
