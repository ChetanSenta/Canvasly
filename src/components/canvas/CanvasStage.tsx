"use client";

import { useEffect, useRef, useState } from "react";
import { Stage, Layer, Shape as KonvaShape, Line, Arrow } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Context } from "konva/lib/Context";
import { useUIStore, ToolType } from "@/lib/store/uiStore";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { screenToWorld, zoomAroundPoint } from "@/lib/geometry";
import { elementCenter, unionBounds } from "@/lib/selection";
import { drawShapeRough, drawPencil } from "@/lib/render";
import { hitTestElement } from "@/lib/hitTest";
import { useSelectInteraction } from "@/hooks/useSelectInteraction";
import { useSelectionKeyboard } from "@/hooks/useSelectionKeyboard";
import { SelectionLayer } from "./SelectionLayer";
import { ContextMenu } from "./ContextMenu";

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

function ElementNode({ el, dimmed }: { el: BoardElement; dimmed?: boolean }) {
  const opacity = dimmed ? el.opacity * 0.3 : el.opacity;

  // Wrap sceneFunc-drawn nodes (roughjs shapes, pencil) in a rotation
  // transform around the element's center.
  const withRotation =
    el.rotation !== 0
      ? (draw: (ctx: Context) => void) => (ctx: Context) => {
          const c = elementCenter(el);
          const raw = ctx._context;
          raw.save();
          raw.translate(c.x, c.y);
          raw.rotate((el.rotation * Math.PI) / 180);
          raw.translate(-c.x, -c.y);
          draw(ctx);
          raw.restore();
        }
      : null;

  // Closed shapes render through roughjs into Konva's scene context.
  if (el.type === "rectangle" || el.type === "diamond" || el.type === "ellipse") {
    const draw = (ctx: Context) => drawShapeRough(ctx, el);
    return (
      <KonvaShape
        sceneFunc={withRotation ? withRotation(draw) : draw}
        opacity={opacity}
        listening={false}
      />
    );
  }

  // Lines / arrows / pencil use native Konva nodes.
  const dash = dashFor(el.strokeStyle, el.strokeWidth);
  const lineCap = el.strokeStyle === "dotted" ? ("round" as const) : undefined;
  // Konva rotates Line/Arrow around (x,y); shift both x/y and the offset
  // pivot to the element's center so rotation matches shapes.
  const center = elementCenter(el);
  const rotProps =
    el.rotation !== 0
      ? {
          rotation: el.rotation,
          x: center.x,
          y: center.y,
          offsetX: center.x,
          offsetY: center.y,
        }
      : {};

  switch (el.type) {
    case "line":
      return (
        <Line
          points={el.points ?? []}
          stroke={el.stroke}
          strokeWidth={el.strokeWidth}
          dash={dash}
          lineCap={lineCap}
          opacity={opacity}
          listening={false}
          {...rotProps}
        />
      );
    case "arrow":
      return (
        <Arrow
          points={el.points ?? []}
          stroke={el.stroke}
          strokeWidth={el.strokeWidth}
          dash={dash}
          lineCap={lineCap}
          opacity={opacity}
          pointerLength={12}
          pointerWidth={12}
          fill={el.stroke} // arrowhead fills with stroke color, not shape fill
          listening={false}
          {...rotProps}
        />
      );
    case "pencil": {
      const draw = (ctx: Context) => drawPencil(ctx, el);
      return (
        <KonvaShape
          sceneFunc={withRotation ? withRotation(draw) : draw}
          opacity={opacity}
          listening={false}
        />
      );
    }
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
  const isErasingRef = useRef(false);
  const eraseSetRef = useRef<Set<string>>(new Set());
  const [eraseSet, setEraseSet] = useState<Set<string>>(new Set());

  const select = useSelectInteraction();
  useSelectionKeyboard();
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  // Right-click: select the element under the cursor (if any) and open the
  // context menu — same actions as the toolbar More menu.
  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const pos = { x: e.clientX, y: e.clientY };
    const world = screenToWorld(e.clientX, e.clientY, useUIStore.getState().viewport);
    const tol = 4 / useUIStore.getState().viewport.zoom;
    const els = useElementStore.getState().elements;
    for (let i = els.length - 1; i >= 0; i--) {
      if (hitTestElement(els[i], world, tol)) {
        const ids = new Set(useUIStore.getState().selectedIds);
        if (!ids.has(els[i].id)) {
          ids.clear();
          ids.add(els[i].id);
          useUIStore.getState().setSelectedIds([...ids]);
        }
        break;
      }
    }
    setContextMenu(pos);
  };

  // Union bounds of the current selection (for the selection UI)
  const selectedEls = elements.filter((el) => select.selectedIds.includes(el.id));
  const selectionBounds =
    selectedEls.length > 0 ? unionBounds(selectedEls) : null;

  const addErased = (ids: string[]) => {
    if (ids.length === 0) return;
    let changed = false;
    const next = new Set(eraseSetRef.current);
    for (const id of ids) {
      if (!next.has(id)) {
        next.add(id);
        changed = true;
      }
    }
    if (!changed) return;
    eraseSetRef.current = next;
    setEraseSet(next);
  };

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

  // Keyboard listeners for Spacebar panning + Esc to cancel
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space" && !e.repeat) setIsSpacePressed(true);
      if (e.key === "Escape") {
        // Cancel in-progress draft or erase
        if (isDrawingRef.current) {
          isDrawingRef.current = false;
          drawStartRef.current = null;
          useElementStore.getState().discardDraft();
        }
        if (isErasingRef.current) {
          isErasingRef.current = false;
          eraseSetRef.current = new Set();
          setEraseSet(new Set());
        }
      }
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

  // Hit-test every element under a world point (used by the eraser)
  const collectHits = (p: { x: number; y: number }): string[] => {
    const tolerance = 8 / useUIStore.getState().viewport.zoom; // ~8px screen
    return useElementStore
      .getState()
      .elements.filter((el) => hitTestElement(el, p, tolerance))
      .map((el) => el.id);
  };

  const handlePointerDown = (e: KonvaEventObject<MouseEvent>) => {
    // Pan: hand tool, spacebar, or middle click
    if (isHandMode || e.evt.button === 1 /* middle click */) {
      setIsPanning(true);
      const stage = e.target.getStage();
      if (stage) stage.container().style.cursor = "grabbing";
      return;
    }

    if (e.evt.button !== 0) return;

    // Select tool: click/shift-click, marquee, move, resize, rotate
    if (activeTool === "select") {
      select.onPointerDown(e);
      return;
    }

    // Erase: collect hits while dragging, delete on release (one undo step)
    if (activeTool === "eraser") {
      const stage = e.target.getStage();
      const pos = stage?.getPointerPosition();
      if (!pos) return;
      isErasingRef.current = true;
      const hits = collectHits(toWorld(pos));
      eraseSetRef.current = new Set(hits);
      setEraseSet(new Set(hits));
      return;
    }

    // Draw: left click with a drawable tool
    if (isDrawable(activeTool)) {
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
        sloppiness: s.sloppiness,
        edges: s.edges,
        rotation: 0,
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

    const stage = e.target.getStage();
    const pos = stage?.getPointerPosition();

    // Select tool drag (move/resize/rotate/marquee)
    if (activeTool === "select") {
      select.onPointerMove(e);
      return;
    }

    // Erase: accumulate hits (union — nothing un-erases mid-drag)
    if (isErasingRef.current && pos) {
      addErased(collectHits(toWorld(pos)));
      return;
    }

    if (!isDrawingRef.current) return;
    const d = useElementStore.getState().draft;
    const start = drawStartRef.current;
    if (!d || !start) return;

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

  const handlePointerUp = (e: KonvaEventObject<MouseEvent>) => {
    if (isPanning) {
      setIsPanning(false);
      const stage = containerRef.current?.querySelector("canvas")?.parentElement;
      if (stage) stage.style.cursor = isHandMode ? "grab" : "crosshair";
    }
    if (activeTool === "select") {
      select.onPointerUp(e);
      return;
    }
    if (isErasingRef.current) {
      isErasingRef.current = false;
      const ids = [...eraseSetRef.current];
      eraseSetRef.current = new Set();
      setEraseSet(new Set());
      if (ids.length > 0) useElementStore.getState().deleteElements(ids);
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
      onContextMenu={handleContextMenu}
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
            <ElementNode key={el.id} el={el} dimmed={eraseSet.has(el.id)} />
          ))}
          {draft && <ElementNode key={draft.id} el={draft} />}
        </Layer>

        {/* Helper layer for selection UI (bbox, handles, marquee) */}
        <Layer>
          <SelectionLayer
            bounds={select.selectedIds.length > 0 ? selectionBounds : null}
            marquee={select.marquee}
            scale={1 / viewport.zoom}
          />
        </Layer>
      </Stage>
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}
