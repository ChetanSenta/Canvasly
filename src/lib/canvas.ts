import { Viewport } from "@/lib/store/canvasStore.new";

// Convert screen coordinates to world coordinates
export function screenToWorld(
  screenX: number,
  screenY: number,
  viewport: Viewport
): { x: number; y: number } {
  return {
    x: (screenX - viewport.scrollX) / viewport.zoom,
    y: (screenY - viewport.scrollY) / viewport.zoom,
  };
}

// Convert world coordinates to screen coordinates
export function worldToScreen(
  worldX: number,
  worldY: number,
  viewport: Viewport
): { x: number; y: number } {
  return {
    x: worldX * viewport.zoom + viewport.scrollX,
    y: worldY * viewport.zoom + viewport.scrollY,
  };
}

// Get device pixel ratio for sharp rendering
export function getDPR(): number {
  return window.devicePixelRatio || 1;
}

// Setup canvas with proper DPR scaling
export function setupCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const dpr = getDPR();
  const rect = canvas.getBoundingClientRect();

  // Set actual size in memory (scaled for DPR)
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;

  // Set display size (css pixels)
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;

  const ctx = canvas.getContext("2d")!;

  // Scale all drawing operations by the dpr
  ctx.scale(dpr, dpr);

  return ctx;
}

// Draw dot grid background
export function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  viewport: Viewport,
  width: number,
  height: number
): void {
  const gridSize = 20; // Grid spacing in world units
  const dotRadius = 1;
  const dotColor = "rgba(0, 0, 0, 0.2)";

  ctx.fillStyle = dotColor;

  // Calculate visible world bounds
  const startX = Math.floor(-viewport.scrollX / viewport.zoom / gridSize) * gridSize;
  const startY = Math.floor(-viewport.scrollY / viewport.zoom / gridSize) * gridSize;
  const endX = startX + width / viewport.zoom + gridSize;
  const endY = startY + height / viewport.zoom + gridSize;

  // Draw dots
  for (let x = startX; x < endX; x += gridSize) {
    for (let y = startY; y < endY; y += gridSize) {
      const screenPos = worldToScreen(x, y, viewport);

      // Only draw if on screen
      if (
        screenPos.x >= -10 &&
        screenPos.x <= width + 10 &&
        screenPos.y >= -10 &&
        screenPos.y <= height + 10
      ) {
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
