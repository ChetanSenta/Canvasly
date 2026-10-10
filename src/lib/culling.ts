import type { BoardElement } from "@/lib/store/elementStore";
import { elementBounds, type Rect } from "@/lib/selection";
import { screenToWorld, type Viewport } from "@/lib/geometry";

/**
 * Viewport culling (Phase 13): elements far outside the visible world rect
 * are hidden (Konva `visible=false` — their scene functions never run).
 * Pure and DOM-free so it stays unit-testable. The margin is generous:
 * it must cover stroke width, rotation, and one screenful of fast panning
 * so content never pops in while it is already on screen.
 */

export const CULL_PAD = 1500; // world units of margin around the view

/** Visible world rect (viewport → world), padded by CULL_PAD. */
export function viewportWorldRect(
  viewport: Viewport,
  screenW: number,
  screenH: number
): Rect {
  if (screenW <= 0 || screenH <= 0 || viewport.zoom <= 0) {
    // Not laid out yet — everything renders (nothing is culled).
    return { x: -1e9, y: -1e9, width: 2e9, height: 2e9 };
  }
  const topLeft = screenToWorld(0, 0, viewport);
  const bottomRight = screenToWorld(screenW, screenH, viewport);
  return {
    x: topLeft.x - CULL_PAD,
    y: topLeft.y - CULL_PAD,
    width: bottomRight.x - topLeft.x + CULL_PAD * 2,
    height: bottomRight.y - topLeft.y + CULL_PAD * 2,
  };
}

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/** Whether an element intersects the visible rect (rotation-aware bounds). */
export function isElementVisible(el: BoardElement, view: Rect): boolean {
  return overlaps(elementBounds(el), view);
}
