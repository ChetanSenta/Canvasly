"use client";

import { Rect, Line, Circle } from "react-konva";
import type { Rect as Bounds } from "@/lib/selection";
import { useThemeStore } from "@/lib/store/themeStore";

const HANDLE_SIZE = 8; // screen px — caller divides by zoom

interface SelectionLayerProps {
  /** Union bounds of the selection (world coords), or null if empty. */
  bounds: Bounds | null;
  /** Marquee rectangle being dragged (world coords), or null. */
  marquee: Bounds | null;
  /** 1/zoom so handles stay constant size on screen. */
  scale: number;
}

function handlePositions(b: Bounds): Array<{ id: string; x: number; y: number }> {
  const { x, y, width: w, height: h } = b;
  const cx = x + w / 2;
  const cy = y + h / 2;
  return [
    { id: "nw", x, y },
    { id: "n", x: cx, y },
    { id: "ne", x: x + w, y },
    { id: "e", x: x + w, y: cy },
    { id: "se", x: x + w, y: y + h },
    { id: "s", x: cx, y: y + h },
    { id: "sw", x, y: y + h },
    { id: "w", x, y: cy },
  ];
}

/**
 * Purely presentational selection UI: dashed bbox, 8 resize handles,
 * rotate handle, and the in-progress marquee. Lives in the helper layer.
 * Colors follow the theme (Konva can't read CSS vars).
 */
export function SelectionLayer({ bounds, marquee, scale }: SelectionLayerProps) {
  const theme = useThemeStore((s) => s.theme);
  const accent = theme === "dark" ? "#aaaaaa" : "#5e5954";
  const handleFill = theme === "dark" ? "#1f1f1f" : "#fdfaf5";
  const hs = HANDLE_SIZE * scale;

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
        <>
          <Rect
            x={bounds.x}
            y={bounds.y}
            width={bounds.width}
            height={bounds.height}
            stroke={accent}
            strokeWidth={1 * scale}
            dash={[4 * scale, 4 * scale]}
            listening={false}
          />
          {/* Rotate handle + connector */}
          <Line
            points={[
              bounds.x + bounds.width / 2,
              bounds.y,
              bounds.x + bounds.width / 2,
              bounds.y - 24 * scale,
            ]}
            stroke={accent}
            strokeWidth={1 * scale}
            listening={false}
          />
          <Circle
            x={bounds.x + bounds.width / 2}
            y={bounds.y - 30 * scale}
            radius={5 * scale}
            fill={handleFill}
            stroke={accent}
            strokeWidth={1.5 * scale}
            listening={false}
          />
          {handlePositions(bounds).map((h) => (
            <Rect
              key={h.id}
              x={h.x - hs / 2}
              y={h.y - hs / 2}
              width={hs}
              height={hs}
              fill={handleFill}
              stroke={accent}
              strokeWidth={1.5 * scale}
              cornerRadius={2 * scale}
              listening={false}
            />
          ))}
        </>
      )}
    </>
  );
}
