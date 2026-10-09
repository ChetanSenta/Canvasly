// @ts-nocheck

import rough from "roughjs/bin/rough";
import { Element, Viewport } from "@/lib/store/canvasStore.new";
import { worldToScreen } from "./canvas";
import { getElementBounds, getRotateHandlePosition } from "./hitTest";

// Render all elements
export function renderElements(
  ctx: CanvasRenderingContext2D,
  elements: Element[],
  viewport: Viewport
): void {
  const rc = rough.canvas(ctx.canvas);

  elements.forEach((element) => {
    ctx.save();

    // Apply opacity
    ctx.globalAlpha = element.opacity;

    // Convert world coordinates to screen coordinates
    const screenPos = worldToScreen(element.x, element.y, viewport);

    // Apply zoom to dimensions
    const scaledWidth = element.width * viewport.zoom;
    const scaledHeight = element.height * viewport.zoom;
    const scaledStrokeWidth = element.strokeWidth * viewport.zoom;

    // Translate and rotate
    ctx.translate(screenPos.x, screenPos.y);
    if (element.angle !== 0) {
      ctx.rotate(element.angle);
    }

    // Render based on type
    switch (element.type) {
      case "rectangle":
        rc.rectangle(0, 0, scaledWidth, scaledHeight, {
          stroke: element.strokeColor,
          fill: element.fillColor,
          strokeWidth: scaledStrokeWidth,
          roughness: element.roughness,
          fillStyle: element.fillStyle || "hachure",
          strokeLineDash: element.strokeStyle === "dashed" ? [10, 10] : element.strokeStyle === "dotted" ? [2, 8] : undefined,
        });
        break;

      case "ellipse":
        rc.ellipse(
          scaledWidth / 2,
          scaledHeight / 2,
          scaledWidth,
          scaledHeight,
          {
            stroke: element.strokeColor,
            fill: element.fillColor,
            strokeWidth: scaledStrokeWidth,
            roughness: element.roughness,
            fillStyle: element.fillStyle || "hachure",
            strokeLineDash: element.strokeStyle === "dashed" ? [10, 10] : element.strokeStyle === "dotted" ? [2, 8] : undefined,
          }
        );
        break;

      case "line":
        if (element.points && element.points.length >= 2) {
          const [start, end] = element.points;
          const x1 = start[0] * viewport.zoom;
          const y1 = start[1] * viewport.zoom;
          const x2 = end[0] * viewport.zoom;
          const y2 = end[1] * viewport.zoom;

          rc.line(x1, y1, x2, y2, {
            stroke: element.strokeColor,
            strokeWidth: scaledStrokeWidth,
            roughness: element.roughness,
            strokeLineDash: element.strokeStyle === "dashed" ? [10, 10] : element.strokeStyle === "dotted" ? [2, 8] : undefined,
          });
        }
        break;

      case "arrow":
        if (element.points && element.points.length >= 2) {
          const [start, end] = element.points;
          const x1 = start[0] * viewport.zoom;
          const y1 = start[1] * viewport.zoom;
          const x2 = end[0] * viewport.zoom;
          const y2 = end[1] * viewport.zoom;

          // Draw line
          rc.line(x1, y1, x2, y2, {
            stroke: element.strokeColor,
            strokeWidth: scaledStrokeWidth,
            roughness: element.roughness,
            strokeLineDash: element.strokeStyle === "dashed" ? [10, 10] : element.strokeStyle === "dotted" ? [2, 8] : undefined,
          });

          // Draw arrowhead
          const angle = Math.atan2(y2 - y1, x2 - x1);
          const arrowLength = 15 * viewport.zoom;
          const arrowAngle = Math.PI / 6;

          const arrowPoint1 = [
            x2 - arrowLength * Math.cos(angle - arrowAngle),
            y2 - arrowLength * Math.sin(angle - arrowAngle),
          ];
          const arrowPoint2 = [
            x2 - arrowLength * Math.cos(angle + arrowAngle),
            y2 - arrowLength * Math.sin(angle + arrowAngle),
          ];

          rc.line(x2, y2, arrowPoint1[0], arrowPoint1[1], {
            stroke: element.strokeColor,
            strokeWidth: scaledStrokeWidth,
            roughness: element.roughness,
          });
          rc.line(x2, y2, arrowPoint2[0], arrowPoint2[1], {
            stroke: element.strokeColor,
            strokeWidth: scaledStrokeWidth,
            roughness: element.roughness,
          });
        }
        break;

      case "freedraw":
        if (element.points && element.points.length > 0) {
          ctx.strokeStyle = element.strokeColor;
          ctx.lineWidth = scaledStrokeWidth;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";

          ctx.beginPath();
          const firstPoint = element.points[0];
          ctx.moveTo(firstPoint[0] * viewport.zoom, firstPoint[1] * viewport.zoom);

          for (let i = 1; i < element.points.length; i++) {
            const point = element.points[i];
            ctx.lineTo(point[0] * viewport.zoom, point[1] * viewport.zoom);
          }

          ctx.stroke();
        }
        break;

      case "text":
        // Text rendering
        ctx.font = `${element.fontSize! * viewport.zoom}px ${element.fontFamily || "Arial"}`;
        ctx.fillStyle = element.strokeColor;
        ctx.textAlign = element.textAlign || "left";
        ctx.textBaseline = "top";

        const lines = (element.text || "Double-click to edit").split("\n");
        const lineHeight = element.fontSize! * viewport.zoom * 1.2;

        lines.forEach((line, i) => {
          let textX = 0;
          if (element.textAlign === "center") {
            textX = scaledWidth / 2;
          } else if (element.textAlign === "right") {
            textX = scaledWidth;
          }

          ctx.fillText(line, textX, i * lineHeight);
        });
        break;

      case "note":
        // Sticky note background
        rc.rectangle(0, 0, scaledWidth, scaledHeight, {
          fill: element.fillColor,
          stroke: element.strokeColor,
          strokeWidth: scaledStrokeWidth,
          roughness: element.roughness,
          fillStyle: "solid",
        });

        // Note text
        ctx.font = `${element.fontSize! * viewport.zoom}px ${element.fontFamily || "Arial"}`;
        ctx.fillStyle = "#000";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";

        const noteLines = (element.text || "").split("\n");
        const noteLineHeight = element.fontSize! * viewport.zoom * 1.2;
        const padding = 8 * viewport.zoom;

        noteLines.forEach((line, i) => {
          ctx.fillText(line, padding, padding + i * noteLineHeight);
        });
        break;
    }

    ctx.restore();
  });
}

// Render selection box for selected elements
export function renderSelectionBox(
  ctx: CanvasRenderingContext2D,
  elements: Element[],
  selectedIds: Set<string>,
  viewport: Viewport
): void {
  const selectedElements = elements.filter((el) => selectedIds.has(el.id));
  if (selectedElements.length === 0) return;

  // Calculate bounding box of all selected elements
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

  selectedElements.forEach((element) => {
    const bounds = getElementBounds(element);
    minX = Math.min(minX, bounds.x);
    minY = Math.min(minY, bounds.y);
    maxX = Math.max(maxX, bounds.x + bounds.width);
    maxY = Math.max(maxY, bounds.y + bounds.height);
  });

  const screenMin = worldToScreen(minX, minY, viewport);
  const screenMax = worldToScreen(maxX, maxY, viewport);

  ctx.save();
  ctx.strokeStyle = "#0066FF";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(
    screenMin.x,
    screenMin.y,
    screenMax.x - screenMin.x,
    screenMax.y - screenMin.y
  );
  ctx.restore();
}

// Render resize handles for single selected element
export function renderResizeHandles(
  ctx: CanvasRenderingContext2D,
  element: Element,
  viewport: Viewport
): void {
  const handleSize = 8;
  const bounds = getElementBounds(element);

  const handles = [
    { x: bounds.x, y: bounds.y },
    { x: bounds.x + bounds.width / 2, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 },
    { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
    { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
    { x: bounds.x, y: bounds.y + bounds.height },
    { x: bounds.x, y: bounds.y + bounds.height / 2 },
  ];

  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#0066FF";
  ctx.lineWidth = 2;

  handles.forEach((handle) => {
    const screenPos = worldToScreen(handle.x, handle.y, viewport);
    ctx.fillRect(
      screenPos.x - handleSize / 2,
      screenPos.y - handleSize / 2,
      handleSize,
      handleSize
    );
    ctx.strokeRect(
      screenPos.x - handleSize / 2,
      screenPos.y - handleSize / 2,
      handleSize,
      handleSize
    );
  });

  // Rotate handle
  const rotatePos = getRotateHandlePosition(element);
  const screenRotate = worldToScreen(rotatePos.x, rotatePos.y, viewport);

  ctx.beginPath();
  ctx.arc(screenRotate.x, screenRotate.y, handleSize / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Line to rotate handle
  const centerScreen = worldToScreen(
    bounds.x + bounds.width / 2,
    bounds.y,
    viewport
  );
  ctx.beginPath();
  ctx.moveTo(centerScreen.x, centerScreen.y);
  ctx.lineTo(screenRotate.x, screenRotate.y);
  ctx.stroke();

  ctx.restore();
}
