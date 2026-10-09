import { Element, Viewport } from "@/lib/store/canvasStore.new";
import { screenToWorld } from "./canvas";

const HIT_TOLERANCE = 10; // pixels

// Check if point is inside rectangle
function isPointInRect(
  px: number,
  py: number,
  x: number,
  y: number,
  width: number,
  height: number
): boolean {
  return px >= x && px <= x + width && py >= y && py <= y + height;
}

// Check if point is near line segment
function isPointNearLine(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tolerance: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.sqrt(dx * dx + dy * dy);

  if (length === 0) return false;

  const dot = ((px - x1) * dx + (py - y1) * dy) / (length * length);
  const closestX = x1 + dot * dx;
  const closestY = y1 + dot * dy;

  // Check if closest point is on segment
  if (dot < 0 || dot > 1) {
    // Check distance to endpoints
    const d1 = Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);
    const d2 = Math.sqrt((px - x2) ** 2 + (py - y2) ** 2);
    return Math.min(d1, d2) <= tolerance;
  }

  const distance = Math.sqrt((px - closestX) ** 2 + (py - closestY) ** 2);
  return distance <= tolerance;
}

// Hit test for elements
export function hitTestElement(
  element: Element,
  worldX: number,
  worldY: number,
  viewport: Viewport
): boolean {
  const tolerance = HIT_TOLERANCE / viewport.zoom;

  switch (element.type) {
    case "rectangle":
    case "ellipse":
      return isPointInRect(
        worldX,
        worldY,
        element.x,
        element.y,
        element.width,
        element.height
      );

    case "line":
    case "arrow":
      if (element.points && element.points.length >= 2) {
        const [start, end] = element.points;
        return isPointNearLine(
          worldX,
          worldY,
          element.x + start[0],
          element.y + start[1],
          element.x + end[0],
          element.y + end[1],
          tolerance
        );
      }
      return false;

    case "freedraw":
      if (element.points) {
        // Check if near any segment of the path
        for (let i = 0; i < element.points.length - 1; i++) {
          const p1 = element.points[i];
          const p2 = element.points[i + 1];
          if (
            isPointNearLine(
              worldX,
              worldY,
              element.x + p1[0],
              element.y + p1[1],
              element.x + p2[0],
              element.y + p2[1],
              tolerance
            )
          ) {
            return true;
          }
        }
      }
      return false;

    default:
      return false;
  }
}

// Get bounding box of element
export function getElementBounds(element: Element): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  return {
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
  };
}

// Check if point is in resize handle
export function getResizeHandle(
  element: Element,
  worldX: number,
  worldY: number,
  viewport: Viewport
): string | null {
  const handleSize = 8 / viewport.zoom;
  const bounds = getElementBounds(element);

  const handles = [
    { name: "nw", x: bounds.x, y: bounds.y },
    { name: "n", x: bounds.x + bounds.width / 2, y: bounds.y },
    { name: "ne", x: bounds.x + bounds.width, y: bounds.y },
    { name: "e", x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 },
    { name: "se", x: bounds.x + bounds.width, y: bounds.y + bounds.height },
    { name: "s", x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
    { name: "sw", x: bounds.x, y: bounds.y + bounds.height },
    { name: "w", x: bounds.x, y: bounds.y + bounds.height / 2 },
  ];

  for (const handle of handles) {
    if (
      Math.abs(worldX - handle.x) <= handleSize &&
      Math.abs(worldY - handle.y) <= handleSize
    ) {
      return handle.name;
    }
  }

  return null;
}

// Get rotate handle position
export function getRotateHandlePosition(element: Element): { x: number; y: number } {
  return {
    x: element.x + element.width / 2,
    y: element.y - 30,
  };
}

// Check if point is in rotate handle
export function isInRotateHandle(
  element: Element,
  worldX: number,
  worldY: number,
  viewport: Viewport
): boolean {
  const handleSize = 8 / viewport.zoom;
  const handlePos = getRotateHandlePosition(element);

  return (
    Math.abs(worldX - handlePos.x) <= handleSize &&
    Math.abs(worldY - handlePos.y) <= handleSize
  );
}
