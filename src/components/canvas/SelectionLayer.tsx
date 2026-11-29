"use client";

import { Rect, Line, Circle, Group } from "react-konva";
import { HANDLES, ROTATION_HANDLE_OFFSET, SELECTION_HANDLE_SIZE, selectionHandlePositions, linearEditHandles, type Rect as Bounds } from "@/lib/selection";
import { useThemeStore } from "@/lib/store/themeStore";

interface SelectionLayerProps {
  lineHandles: ReturnType<typeof linearEditHandles>;
  /** Union bounds of the selection (world coords), or null if empty. */
  bounds: Bounds | null;
  rotation?: number;
  editingStroke?: string;
  /** Marquee rectangle being dragged (world coords), or null. */
  marquee: Bounds | null;
  /** 1/zoom so handles stay constant size on screen. */
  scale: number;
}

/**
 * Purely presentational selection UI: dashed bbox, 8 resize handles,
 * rotate handle, and the in-progress marquee. Lives in the helper layer.
 * Colors follow the theme (Konva can't read CSS vars).
 */
export function SelectionLayer({ lineHandles, bounds, rotation = 0, editingStroke, marquee, scale }: SelectionLayerProps) {
  const theme = useThemeStore((s) => s.theme);
  const accent = theme === "dark" ? "#aaaaaa" : "#5e5954";
  const handleFill = theme === "dark" ? "#1f1f1f" : "#fdfaf5";
  const hs = SELECTION_HANDLE_SIZE * scale;
  const handles = bounds ? selectionHandlePositions(bounds) : null;

  const centerX = bounds ? bounds.x + bounds.width / 2 : 0;
  const centerY = bounds ? bounds.y + bounds.height / 2 : 0;

  return (
    <>
      {marquee && (
        <Rect
          x={marquee.x}
          y={marquee.y}
          width={marquee.width}
          height={marquee.height}
          fill={theme === "dark" ? "rgba(170,170,170,0.10)" : "rgba(94, 89, 84, 0.08)"}
          stroke={accent}
          strokeWidth={1 * scale}
          dash={[4 * scale, 4 * scale]}
          listening={false}
        />
      )}

      {bounds && (
        <Group x={centerX} y={centerY} offsetX={centerX} offsetY={centerY} rotation={rotation}>
          <Rect
            x={bounds.x}
            y={bounds.y}
            width={bounds.width}
            height={bounds.height}
            stroke={editingStroke ?? accent}
            opacity={editingStroke ? 0.55 : 1}
            strokeWidth={1 * scale}
            dash={[4 * scale, 4 * scale]}
            listening={false}
          />
          {!editingStroke && <>
          {/* Rotate handle + connector */}
          <Line
            points={[
              bounds.x + bounds.width / 2,
              bounds.y,
              bounds.x + bounds.width / 2,
              bounds.y - (ROTATION_HANDLE_OFFSET - 6) * scale,
            ]}
            stroke={accent}
            strokeWidth={1 * scale}
            listening={false}
          />
          <Circle
            x={bounds.x + bounds.width / 2}
            y={bounds.y - ROTATION_HANDLE_OFFSET * scale}
            radius={5 * scale}
            fill={handleFill}
            stroke={accent}
            strokeWidth={1.5 * scale}
            listening={false}
          />
          {lineHandles.map((handle) => (
            <Circle key={`${handle.index}-${handle.insert}`} x={handle.x} y={handle.y}
              radius={(handle.insert ? 3 : 4) * scale} fill={handleFill}
              stroke={accent} strokeWidth={1.5 * scale} listening={false} />
          ))}
          {!lineHandles.length && handles && HANDLES.map((id) => (
            <Rect
              key={id}
              x={handles[id].x - hs / 2}
              y={handles[id].y - hs / 2}
              width={hs}
              height={hs}
              fill={handleFill}
              stroke={accent}
              strokeWidth={1.5 * scale}
              cornerRadius={2 * scale}
              listening={false}
            />
          ))}
          </>}
        </Group>
      )}
    </>
  );
}
