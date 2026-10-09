"use client";

import { useEffect, useRef, useState } from "react";
import { Stage, Layer, Rect, Ellipse, Line, Arrow } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { useUIStore, ToolType } from "@/lib/store/uiStore";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { screenToWorld, zoomAroundPoint } from "@/lib/geometry";

const DRAWABLE_TOOLS = [
  "rectangle", "diamond", "ellipse", "line", "arrow", "pencil",
] as const;

function isDrawable(t: ToolType): t is (typeof DRAWABLE_TOOLS)[number] {
  return (DRAWABLE_TOOLS as readonly ToolType[]).includes(t);
}

function dashFor(style: BoardElement["strokeStyle"], sw: number): number[] | undefined {
  if (style === "dashed") return [sw * 3, sw * 2];
  if (style === "dotted") return [0.01, sw * 2]; // tiny dash + round cap = dots
  return undefined;
}

function ElementNode({ el }: { el: BoardElement }) {
  const fill = el.fill === "transparent" ? undefined : el.fill;
  const dash = dashFor(el.strokeStyle, el.strokeWidth);
  const lineCap = el.strokeStyle === "dotted" ? ("round" as const) : undefined;
  const shared = {
    stroke: el.stroke,
    strokeWidth: el.strokeWidth,
    fill,
    dash,
    lineCap,
    opacity: el.opacity,
    listening: false,
  };

  switch (el.type) {
    case "rectangle":
      return <Rect x={el.x} y={el.y} width={el.width} height={el.height} {...shared} />;
    case "ellipse":
      return (
        <Ellipse
          x={el.x + el.width / 2}
          y={el.y + el.height / 2}
          radiusX={el.width / 2}
          radiusY={el.height / 2}
          {...shared}
        />
      );
    case "diamond": {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      return (
        <Line
          points={[cx, el.y, el.x + el.width, cy, cx, el.y + el.height, el.x, cy]}
          closed
          {...shared}
        />
      );
    }
    case "line":
      return <Line points={el.points ?? []} {...shared} />;
    case "arrow":
      return (
        <Arrow
          points={el.points ?? []}
          pointerLength={12}
          pointerWidth={12}
          {...shared}
          fill={el.stroke} // arrowhead fills with stroke color, not shape fill
        />
      );
    case "pencil":
      return (
        <Line
          points={el.points ?? []}
          tension={0.4}
          stroke={el.stroke}
          strokeWidth={el.strokeWidth}
          opacity={el.opacity}
          lineCap="round"
          lineJoin="round"
          listening={false}
        />
      );
  }
}

export function CanvasStage() {
  const activeTool = useUIStore(s => s.activeTool);
  const toolSettings = useUIStore(s => s.toolSettings);
  const viewport = useUIStore(s => s.viewport);
  const setViewport = useUIStore(s => s.setViewport);

  const elements = useElementStore(s => s.elements);
  const draft = useElementStore(s => s.draft);
  const startDraft = useElementStore(s => s.startDraft);
  const updateDraft = useElementStore(s => s.updateDraft);

  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const isDrawingRef = useRef(false);
  const drawStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        });
      }
    };
    window.addEventListener("resize", updateSize);
    updateSize();
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Keyboard listeners for Spacebar panning
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space" && !e.repeat) setIsSpacePressed(true);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpacePressed(false);
        setIsPanning(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Wheel zoom/pan — read viewport from the store (not React state) so rapid
  // trackpad events don't operate on a stale closure between renders.
  const handleWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    if (!stage) return;

    const vp = useUIStore.getState().viewport;

    if (e.evt.ctrlKey || e.evt.metaKey) {
      // Zoom around cursor
      const pointer = stage.getPointerPosition();
      if (!pointer) return;
      const scaleBy = e.evt.deltaY > 0 ? 1 / 1.05 : 1.05;
      setViewport(zoomAroundPoint(vp, pointer, scaleBy));
    } else {
      // Pan (trackpad two-finger scroll)
      setViewport({
        x: vp.x - e.evt.deltaX,
        y: vp.y - e.evt.deltaY,
      });
    }
  };

  // Drag handlers for Hand Tool or Spacebar
  const isHandMode = activeTool === "hand" || isSpacePressed;

  // Screen -> world using current viewport transform (shared, tested helper)
  const toWorld = (pos: { x: number; y: number }) =>
    screenToWorld(pos.x, pos.y, useUIStore.getState().viewport);

  const handlePointerDown = (e: KonvaEventObject<MouseEvent>) => {
    // Pan: hand tool, spacebar, or middle click
    if (isHandMode || e.evt.button === 1 /* middle click */) {
      setIsPanning(true);
      const stage = e.target.getStage();
      if (stage) stage.container().style.cursor = "grabbing";
      return;
    }

    // Draw: left click with a drawable tool
    if (e.evt.button === 0 && isDrawable(activeTool)) {
      const stage = e.target.getStage();
      const pos = stage?.getPointerPosition();
      if (!pos) return;
      const p = toWorld(pos);
      drawStartRef.current = p;
      isDrawingRef.current = true;

      const s = toolSettings;
      const base = {
        stroke: s.stroke,
        strokeWidth: s.strokeWidth,
        strokeStyle: s.strokeStyle,
        fill: s.fill,
        opacity: s.opacity,
      };

      if (activeTool === "pencil") {
        startDraft({ type: "pencil", x: 0, y: 0, width: 0, height: 0, points: [p.x, p.y], ...base });
      } else if (activeTool === "line" || activeTool === "arrow") {
        startDraft({ type: activeTool, x: 0, y: 0, width: 0, height: 0, points: [p.x, p.y, p.x, p.y], ...base });
      } else {
        startDraft({ type: activeTool, x: p.x, y: p.y, width: 0, height: 0, points: null, ...base });
      }
    }
  };

  const handlePointerMove = (e: KonvaEventObject<MouseEvent>) => {
    if (isPanning) {
      const vp = useUIStore.getState().viewport;
      setViewport({
        x: vp.x + e.evt.movementX,
        y: vp.y + e.evt.movementY,
      });
      return;
    }

    if (!isDrawingRef.current) return;
    const d = useElementStore.getState().draft;
    const start = drawStartRef.current;
    if (!d || !start) return;

    const stage = e.target.getStage();
    const pos = stage?.getPointerPosition();
    if (!pos) return;
    const p = toWorld(pos);

    if (d.type === "pencil") {
      const pts = d.points ?? [];
      const lastX = pts[pts.length - 2];
      const lastY = pts[pts.length - 1];
      // Skip sub-pixel movement to keep point count sane
      if (Math.hypot(p.x - lastX, p.y - lastY) < 0.5 / viewport.zoom) return;
      updateDraft({ points: [...pts, p.x, p.y] });
    } else if (d.type === "line" || d.type === "arrow") {
      updateDraft({ points: [start.x, start.y, p.x, p.y] });
    } else {
      // Normalize so negative drag directions still yield positive w/h
      updateDraft({
        x: Math.min(start.x, p.x),
        y: Math.min(start.y, p.y),
        width: Math.abs(p.x - start.x),
        height: Math.abs(p.y - start.y),
      });
    }
  };

  const handlePointerUp = () => {
    if (isPanning) {
      setIsPanning(false);
      const stage = containerRef.current?.querySelector("canvas")?.parentElement;
      if (stage) stage.style.cursor = isHandMode ? "grab" : "crosshair";
    }
    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      drawStartRef.current = null;
      useElementStore.getState().commitDraft();
    }
  };

  // Create dot grid CSS
  // Need to offset background position so dots follow panning
  // The spacing of dots scales with zoom.
  const baseSpacing = 20;
  const spacing = baseSpacing * viewport.zoom;
  // Dot radius scales with zoom too, clamped so it stays subtle
  const dotRadius = Math.min(Math.max(viewport.zoom, 0.75), 3);
  // Compute standard background position to remain fixed on world geometry
  // Modulo spacing to prevent giant pixel shifts if coordinates grow large
  const bgPosX = viewport.x % spacing;
  const bgPosY = viewport.y % spacing;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 bg-canvas overflow-hidden"
      style={{
        cursor: isHandMode ? (isPanning ? "grabbing" : "grab") : "crosshair",
        backgroundSize: `${spacing}px ${spacing}px`,
        backgroundImage: `radial-gradient(circle at ${dotRadius}px ${dotRadius}px, var(--color-grid) ${dotRadius}px, transparent 0)`,
        backgroundPosition: `${bgPosX}px ${bgPosY}px`,
      }}
    >
      <Stage
        width={dimensions.width}
        height={dimensions.height}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        x={viewport.x}
        y={viewport.y}
        scaleX={viewport.zoom}
        scaleY={viewport.zoom}
      >
        <Layer>
          {elements.map((el) => (
            <ElementNode key={el.id} el={el} />
          ))}
          {draft && <ElementNode key={draft.id} el={draft} />}
        </Layer>

        {/* Helper layer for selection UI etc. */}
        <Layer>
        </Layer>
      </Stage>
    </div>
  );
}
