"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Stage, Layer, Shape as KonvaShape, Line, Arrow, Text } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Context } from "konva/lib/Context";
import { useUIStore, ToolType } from "@/lib/store/uiStore";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { screenToWorld, zoomAroundPoint, MIN_ZOOM, MAX_ZOOM } from "@/lib/geometry";
import { elementCenter, unionBounds } from "@/lib/selection";
import {
  drawShapeRough, drawPencil, drawShapePathRough, drawArrowWithCaps,
  needsCapArrow, measureText, TEXT_LINE_HEIGHT,
} from "@/lib/render";
import { drawText, arrowLabelBox } from "@/features/library/render";
import { libraryAdapter, fromLib } from "@/features/library/adapter";
import { ShapeDrawController, useLibraryDrop } from "@/features/library/insert";
import type { LibElement } from "@/features/library/types";
import { useThemeStore } from "@/lib/store/themeStore";
import { hitTestElement } from "@/lib/hitTest";
import { useSelectInteraction } from "@/hooks/useSelectInteraction";
import { useSelectionKeyboard } from "@/hooks/useSelectionKeyboard";
import { SelectionLayer } from "./SelectionLayer";
import { ContextMenu } from "./ContextMenu";
import { TextEditor } from "./TextEditor";
import type Konva from "konva";
import { registerStage } from "@/lib/export/export";
import { createImageElement, isImageFile } from "@/lib/image";
import {
  appendLocalLaserPoint,
  beginLocalLaser,
  clearLocalLaser,
  endLocalLaser,
} from "@/lib/laser";
import { expandGroupSelection } from "@/lib/groups";
import { viewportWorldRect, isElementVisible } from "@/lib/culling";
import { ImageNode } from "./ImageNode";
import { setLocalCursor } from "@/lib/collab/room";
import { undoManager } from "@/lib/collab/undo";
import { useUndoKeyboard } from "@/hooks/useUndoKeyboard";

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

function ElementNode({
  el,
  dimmed,
  hidden,
}: {
  el: BoardElement;
  dimmed?: boolean;
  /** Viewport-culled (Phase 13): hidden via Konva visible, tagged `culled`
   *  so export can temporarily reveal it synchronously. */
  hidden?: boolean;
}) {
  const opacity = dimmed ? el.opacity * 0.3 : el.opacity;
  const cullProps = { visible: !hidden, culled: hidden === true };
  // Label chips on library arrows need a theme-aware background.
  const theme = useThemeStore((s) => s.theme);
  const labelBg = theme === "dark" ? "#121212" : "#faf9f6";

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
        {...cullProps}
      />
    );
  }

  // Library shapes: registry SVG path through roughjs + optional centered label.
  if (el.type === "shape") {
    const draw = (ctx: Context) => {
      drawShapePathRough(ctx, el);
      if (el.text) {
        drawText(ctx._context, el.text, el.x, el.y, el.width, el.height, {
          fontSize: el.fontSize ?? 16,
          align: el.labelAlign ?? "center",
          valign: el.labelValign ?? "middle",
          textColor: el.labelColor ?? el.stroke,
          lineHeight: el.labelLineHeight,
        });
      }
    };
    return (
      <KonvaShape
        sceneFunc={withRotation ? withRotation(draw) : draw}
        opacity={opacity}
        listening={false}
        {...cullProps}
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
          {...cullProps}
        />
      );
    case "arrow": {
      // Library/diagram arrows (caps, elbow polylines, labels) render through
      // the custom scene func; plain two-point arrows keep the native node.
      if (needsCapArrow(el)) {
        const draw = (ctx: Context) => drawArrowWithCaps(ctx, el, { labelBg });
        return (
          <KonvaShape
            sceneFunc={withRotation ? withRotation(draw) : draw}
            opacity={opacity}
            listening={false}
            {...cullProps}
          />
        );
      }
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
          {...cullProps}
        />
      );
    }
    case "pencil": {
      const draw = (ctx: Context) => drawPencil(ctx, el);
      return (
        <KonvaShape
          sceneFunc={withRotation ? withRotation(draw) : draw}
          opacity={opacity}
          listening={false}
          {...cullProps}
        />
      );
    }
    case "image":
      return <ImageNode el={el} dimmed={dimmed} hidden={hidden} />;
    case "text":
      return (
        <Text
          x={el.x}
          y={el.y}
          text={el.text ?? ""}
          fontSize={el.fontSize ?? 20}
          fontFamily={el.fontFamily ?? "Inter"}
          fill={el.stroke} // text color comes from the stroke swatch
          lineHeight={TEXT_LINE_HEIGHT}
          opacity={opacity}
          listening={false}
          {...rotProps}
          {...cullProps}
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
  const isErasingRef = useRef(false);
  const isLaseringRef = useRef(false);
  const laserPointerIdRef = useRef<number | null>(null);
  const eraseSetRef = useRef<Set<string>>(new Set());
  const [eraseSet, setEraseSet] = useState<Set<string>>(new Set());

  // ---- Shape library draw (drag-to-size) ----
  const libraryShape = useUIStore((s) => s.libraryShape);
  const shapeCtlRef = useRef<ShapeDrawController | null>(null);
  const isShapeDrawingRef = useRef(false);
  const [shapeDraft, setShapeDraft] = useState<LibElement | null>(null);

  // ---- Remote cursor broadcast (Phase 9) ----
  // Throttled (~25 Hz) with a trailing send so the final position lands even
  // when the pointer stops inside the throttle window. No-op outside a room.
  const cursorSentAtRef = useRef(0);
  const cursorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cursorPendingRef = useRef<{ x: number; y: number } | null>(null);

  const flushCursor = () => {
    cursorTimerRef.current = null;
    cursorSentAtRef.current = performance.now();
    setLocalCursor(cursorPendingRef.current);
  };

  const broadcastCursor = (world: { x: number; y: number } | null) => {
    cursorPendingRef.current = world;
    if (world === null) {
      if (cursorTimerRef.current) {
        clearTimeout(cursorTimerRef.current);
        cursorTimerRef.current = null;
      }
      setLocalCursor(null);
      return;
    }
    if (cursorTimerRef.current) return; // flush sends the latest position
    const wait = 40 - (performance.now() - cursorSentAtRef.current);
    if (wait <= 0) flushCursor();
    else cursorTimerRef.current = setTimeout(flushCursor, wait);
  };

  const select = useSelectInteraction();
  useSelectionKeyboard();
  useUndoKeyboard();
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const stageRef = useRef<Konva.Stage>(null);
  useEffect(() => {
    // Export needs the stage (persistence is bound per-room in collab/room).
    registerStage(stageRef.current);
    return () => {
      registerStage(null);
      if (cursorTimerRef.current) clearTimeout(cursorTimerRef.current);
    };
  }, []);

  // Laser strokes are transient and disappear when another tool is selected.
  useEffect(() => {
    if (activeTool !== "laser") {
      isLaseringRef.current = false;
      laserPointerIdRef.current = null;
      endLocalLaser();
      clearLocalLaser();
      setLocalCursor(null);
    }
  }, [activeTool]);

  // ---- Image insertion (Phase 11) ----
  const imageInputRef = useRef<HTMLInputElement>(null);
  const insertAtRef = useRef<{ x: number; y: number } | null>(null);

  const stageCenterWorld = useCallback((): { x: number; y: number } => {
    const size = stageRef.current?.size();
    if (!size) return { x: 0, y: 0 };
    return screenToWorld(size.width / 2, size.height / 2, useUIStore.getState().viewport);
  }, []);

  /** Load a file as an image element, select it, and switch to the select tool. */
  const insertImageFile = useCallback(async (file: File, at: { x: number; y: number }) => {
    const el = await createImageElement(file, at);
    if (!el) return; // non-image or undecodable file — silently ignore
    const ids = useElementStore.getState().addElements([el]);
    useUIStore.getState().setActiveTool("select");
    useUIStore.getState().setSelectedIds(ids);
  }, []);

  // Clipboard images paste at the viewport center. (Ctrl+V with copied
  // elements is handled by useSelectionKeyboard, which only swallows the
  // keystroke when it has something to paste — otherwise the native paste
  // event lands here.)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return;
      const file = Array.from(e.clipboardData?.files ?? []).find(isImageFile);
      if (!file) return;
      e.preventDefault();
      void insertImageFile(file, stageCenterWorld());
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [insertImageFile, stageCenterWorld]);

  // ---- Shape library drops (drag a card from the panel onto the canvas) ----
  const toContainerWorld = useCallback((clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    return screenToWorld(
      clientX - (rect?.left ?? 0),
      clientY - (rect?.top ?? 0),
      useUIStore.getState().viewport
    );
  }, []);
  useLibraryDrop(containerRef, libraryAdapter, toContainerWorld);

  // ---- Text editing (Phase 7) ----
  // editingTextId points at either an in-progress draft or an existing text
  // element. The ref mirrors state so commit is idempotent even when blur and
  // pointerdown race (both can fire for one click-away).
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const editingTextIdRef = useRef<string | null>(null);

  const beginTextEdit = (id: string) => {
    editingTextIdRef.current = id;
    setEditingTextId(id);
  };

  /**
   * Finish the current text edit. Returns true when a NEW text was placed
   * (the tool switched to select) — the caller should treat the click that
   * triggered this as consumed.
   */
  const commitTextEdit = (): boolean => {
    const id = editingTextIdRef.current;
    if (!id) return false;
    editingTextIdRef.current = null;
    setEditingTextId(null);

    const store = useElementStore.getState();
    if (store.draft?.id === id) {
      const newId = store.commitDraft(); // null when the text was empty
      if (newId) {
        // Placing text ends in select mode with the new element selected.
        useUIStore.getState().setActiveTool("select");
        useUIStore.getState().setSelectedIds([newId]);
        return true;
      }
      return false; // empty draft discarded — keep the text tool active
    }
    // Editing an existing element: drop it if the text was emptied.
    // (Only plain text elements disappear; shapes/arrows keep their geometry.)
    const el = store.elements.find((e) => e.id === id);
    if (el && el.type === "text" && !(el.text ?? "").trim()) {
      store.deleteElements([id]);
      useUIStore.getState().setSelectedIds(
        useUIStore.getState().selectedIds.filter((s) => s !== id)
      );
    }
    return false;
  };

  /** Live text updates while editing (draft or committed element). */
  const handleTextEditChange = (text: string) => {
    const id = editingTextIdRef.current;
    if (!id) return;
    const store = useElementStore.getState();
    if (store.draft?.id === id) {
      const d = store.draft;
      const m = measureText(text, d.fontSize ?? 20, d.fontFamily ?? "Inter");
      updateDraft({ text, width: m.width, height: m.height });
    } else {
      const el = store.elements.find((e) => e.id === id);
      if (!el) return;
      // Shape labels & arrow labels live inside fixed geometry — only the
      // text changes (no resize like standalone text elements).
      if (el.type === "shape" || el.type === "arrow" || el.type === "line") {
        store.updateElements([{ id, patch: { text } }]);
        return;
      }
      const m = measureText(text, el.fontSize ?? 20, el.fontFamily ?? "Inter");
      store.updateElements([{ id, patch: { text, width: m.width, height: m.height } }]);
    }
  };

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
        // Right-clicking a group member selects the whole group.
        const target = expandGroupSelection(els, [els[i].id]);
        const ids = new Set(useUIStore.getState().selectedIds);
        if (!target.every((id) => ids.has(id))) {
          ids.clear();
          for (const id of target) ids.add(id);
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

  // The text element (draft or committed) currently open in the textarea
  const editingEl = editingTextId
    ? draft?.id === editingTextId
      ? draft
      : elements.find((el) => el.id === editingTextId) ?? null
    : null;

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
        // Cancel in-progress draft, library shape draw, or erase
        if (isShapeDrawingRef.current) {
          isShapeDrawingRef.current = false;
          shapeCtlRef.current?.cancel();
          shapeCtlRef.current = null;
          setShapeDraft(null);
          useUIStore.getState().setActiveTool("select");
          useUIStore.getState().setLibraryShape(null);
        }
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
        if (isLaseringRef.current || useUIStore.getState().activeTool === "laser") {
          isLaseringRef.current = false;
          laserPointerIdRef.current = null;
          endLocalLaser();
          clearLocalLaser();
          setLocalCursor(null);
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

  // ---- Touch (Phase 13): pinch to zoom ----
  // Two fingers abort whatever gesture finger 1 started, then zoom+pan follow
  // the fingers: the world point captured at the initial midpoint stays under
  // the live midpoint while the distance ratio drives the zoom.
  const pinchRef = useRef<{
    dist: number;
    mid: { x: number; y: number };
    vp: { x: number; y: number; zoom: number };
  } | null>(null);

  const abortActiveGesture = () => {
    if (isShapeDrawingRef.current) {
      isShapeDrawingRef.current = false;
      shapeCtlRef.current?.cancel();
      shapeCtlRef.current = null;
      setShapeDraft(null);
    }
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
    if (isLaseringRef.current) {
      isLaseringRef.current = false;
      endLocalLaser();
    }
    if (isPanning) setIsPanning(false);
    select.cancel();
  };

  const touchPair = (t: TouchList): [Touch, Touch] => [t[0], t[1]];

  const onTouchStart = (e: KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length < 2) return;
    abortActiveGesture();
    const [t1, t2] = touchPair(e.evt.touches);
    pinchRef.current = {
      dist: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY),
      mid: { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 },
      vp: useUIStore.getState().viewport,
    };
  };

  const onTouchMove = (e: KonvaEventObject<TouchEvent>) => {
    const pinch = pinchRef.current;
    if (!pinch || e.evt.touches.length < 2) return;
    e.evt.preventDefault();
    const [t1, t2] = touchPair(e.evt.touches);
    const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    const mid = { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
    const zoom = Math.min(
      Math.max(pinch.vp.zoom * (dist / pinch.dist), MIN_ZOOM),
      MAX_ZOOM
    );
    const anchor = screenToWorld(pinch.mid.x, pinch.mid.y, pinch.vp);
    setViewport({ zoom, x: mid.x - anchor.x * zoom, y: mid.y - anchor.y * zoom });
  };

  const onTouchEnd = (e: KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length < 2) pinchRef.current = null;
  };

  // Drag handlers for Hand Tool or Spacebar
  const isHandMode = activeTool === "hand" || isSpacePressed;

  // Viewport culling (Phase 13): world rect currently on screen + margin.
  // Offscreen ElementNodes get Konva visible=false (exportPNG re-shows them).
  const cullRect = viewportWorldRect(viewport, dimensions.width, dimensions.height);

  // Screen -> world using current viewport transform (shared, tested helper)
  const toWorld = (pos: { x: number; y: number }) =>
    screenToWorld(pos.x, pos.y, useUIStore.getState().viewport);

  // Hit-test every element under a world point (used by the eraser).
  // Locked elements are immune to the eraser.
  const collectHits = (p: { x: number; y: number }): string[] => {
    const tolerance = 8 / useUIStore.getState().viewport.zoom; // ~8px screen
    return useElementStore
      .getState()
      .elements.filter((el) => !el.locked && hitTestElement(el, p, tolerance))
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

    // Finish any in-progress text edit before handling a new pointer-down.
    // A newly placed text consumes this click (tool already switched to select).
    if (commitTextEdit()) return;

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

    // Laser: click-drag leaves a fading trail (never touches the board)
    if (activeTool === "laser") {
      const stage = e.target.getStage();
      const pos = stage?.getPointerPosition();
      if (!pos) return;
      const pointer = e.evt as PointerEvent;
      if (typeof pointer.pointerId === "number") {
        laserPointerIdRef.current = pointer.pointerId;
        (pointer.currentTarget as Element | null)?.setPointerCapture?.(pointer.pointerId);
      }
      isLaseringRef.current = true;
      beginLocalLaser();
      const world = toWorld(pos);
      appendLocalLaserPoint(world);
      broadcastCursor(world);
      return;
    }

    // Image tool: open the file picker, placing the file at the click point
    if (activeTool === "image") {
      const stage = e.target.getStage();
      const pos = stage?.getPointerPosition();
      insertAtRef.current = pos ? toWorld(pos) : stageCenterWorld();
      imageInputRef.current?.click();
      return;
    }

    // Shape library: drag to size (Shift = square, Alt = from center).
    // A plain click places the shape at its default size, then the tool
    // returns to select.
    if (activeTool === "library" && libraryShape) {
      const stage = e.target.getStage();
      const pos = stage?.getPointerPosition();
      if (!pos) return;
      const ctl = new ShapeDrawController(libraryAdapter, libraryShape);
      ctl.begin(toWorld(pos));
      shapeCtlRef.current = ctl;
      isShapeDrawingRef.current = true;
      setShapeDraft(ctl.getDraft());
      return;
    }

    // Text tool: click existing text to edit it, otherwise place a new box
    if (activeTool === "text") {
      const stage = e.target.getStage();
      const pos = stage?.getPointerPosition();
      if (!pos) return;
      const p = toWorld(pos);
      const tol = 4 / useUIStore.getState().viewport.zoom;
      const els = useElementStore.getState().elements;
      for (let i = els.length - 1; i >= 0; i--) {
        if (els[i].type === "text" && hitTestElement(els[i], p, tol)) {
          beginTextEdit(els[i].id);
          return;
        }
      }
      const s = toolSettings;
      startDraft({
        type: "text",
        x: p.x,
        y: p.y,
        width: 0,
        height: 0,
        points: null,
        stroke: s.stroke,
        strokeWidth: s.strokeWidth,
        strokeStyle: s.strokeStyle,
        fill: s.fill,
        opacity: s.opacity,
        sloppiness: s.sloppiness,
        edges: s.edges,
        rotation: 0,
        text: "",
        fontSize: s.fontSize,
        fontFamily: s.fontFamily,
      });
      const newDraft = useElementStore.getState().draft;
      if (newDraft) beginTextEdit(newDraft.id);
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

  // Double-click a text element, library shape, or labeled arrow (select tool)
  // → edit its label in place.
  const handleDblClick = (e: KonvaEventObject<MouseEvent>) => {
    if (activeTool !== "select") return;
    const pos = e.target.getStage()?.getPointerPosition();
    if (!pos) return;
    const p = toWorld(pos);
    const tol = 4 / useUIStore.getState().viewport.zoom;
    const els = useElementStore.getState().elements;
    const editable = (el: BoardElement) =>
      el.type === "text" ||
      el.type === "shape" ||
      ((el.type === "arrow" || el.type === "line") && el.text !== undefined);
    for (let i = els.length - 1; i >= 0; i--) {
      if (editable(els[i]) && hitTestElement(els[i], p, tol)) {
        useUIStore.getState().setSelectedIds([els[i].id]);
        beginTextEdit(els[i].id);
        return;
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

    // Share our pointer with peers in the room (world coords).
    if (pos) broadcastCursor(toWorld(pos));

    // Laser: extend the trail while dragging (awareness rides the cursor channel)
    if (isLaseringRef.current && pos) appendLocalLaserPoint(toWorld(pos));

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

    // Shape library draw: resize the draft with the controller (Shift/Alt mods)
    if (isShapeDrawingRef.current && pos && shapeCtlRef.current) {
      shapeCtlRef.current.update(toWorld(pos), {
        shift: e.evt.shiftKey,
        alt: e.evt.altKey,
      });
      setShapeDraft(shapeCtlRef.current.getDraft());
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
      // Close the capture window so the next drag is a separate undo step.
      undoManager.stopCapturing();
      return;
    }
    if (isErasingRef.current) {
      isErasingRef.current = false;
      const ids = [...eraseSetRef.current];
      eraseSetRef.current = new Set();
      setEraseSet(new Set());
      if (ids.length > 0) useElementStore.getState().deleteElements(ids);
    }
    if (isShapeDrawingRef.current) {
      isShapeDrawingRef.current = false;
      const ctl = shapeCtlRef.current;
      shapeCtlRef.current = null;
      setShapeDraft(null);
      ctl?.end(); // inserts + selects (one undo step); click = default size
      useUIStore.getState().setActiveTool("select");
      useUIStore.getState().setLibraryShape(null);
      undoManager.stopCapturing();
      return;
    }
    if (isLaseringRef.current) {
      isLaseringRef.current = false;
      const pointer = e.evt as PointerEvent;
      if (laserPointerIdRef.current !== null) {
        (pointer.currentTarget as Element | null)?.releasePointerCapture?.(laserPointerIdRef.current);
      }
      laserPointerIdRef.current = null;
      endLocalLaser();
      // One final awareness update so peers' trails stop at the last point.
      const stage = e.target.getStage();
      const pos = stage?.getPointerPosition();
      if (pos) broadcastCursor(toWorld(pos));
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
      onDragOver={(e) => {
        e.preventDefault(); // allow dropping image files
      }}
      onDrop={(e) => {
        e.preventDefault();
        const file = Array.from(e.dataTransfer.files).find(isImageFile);
        const rect = containerRef.current?.getBoundingClientRect();
        if (!file || !rect) return;
        const at = screenToWorld(
          e.clientX - rect.left,
          e.clientY - rect.top,
          useUIStore.getState().viewport
        );
        void insertImageFile(file, at);
      }}
      style={{
        cursor: isHandMode ? (isPanning ? "grabbing" : "grab") : "crosshair",
        // Touch (Phase 13): keep the browser from scrolling/zooming the page
        // so drags, pinch, and drawing reach the stage instead.
        touchAction: "none",
        backgroundSize: `${spacing}px ${spacing}px`,
        backgroundImage: `radial-gradient(circle at ${dotRadius}px ${dotRadius}px, var(--color-grid) ${dotRadius}px, transparent 0)`,
        backgroundPosition: `${bgPosX}px ${bgPosY}px`,
      }}
    >
      <Stage
        ref={stageRef}
        width={dimensions.width}
        height={dimensions.height}
        onWheel={handleWheel}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onMouseDown={(e) => {
          // Keep focus where it is when clicking the canvas — otherwise the
          // mousedown default action blurs the just-mounted TextEditor and
          // the blur-commit destroys it before the user can type.
          e.evt.preventDefault();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={(e) => {
          if (!isLaseringRef.current) handlePointerUp(e);
          broadcastCursor(null);
        }}
        onDblClick={handleDblClick}
        x={viewport.x}
        y={viewport.y}
        scaleX={viewport.zoom}
        scaleY={viewport.zoom}
      >
        <Layer>
          {elements.map((el) =>
            el.id === editingTextId ? null : (
              <ElementNode
                key={el.id}
                el={el}
                dimmed={eraseSet.has(el.id)}
                hidden={!isElementVisible(el, cullRect)}
              />
            )
          )}
          {draft && draft.id !== editingTextId && (
            <ElementNode key={draft.id} el={draft} />
          )}
          {shapeDraft && (
            <ElementNode
              key="__library_shape_draft"
              el={{ ...fromLib(shapeDraft, libraryAdapter.getStyle()), id: "__library_shape_draft" }}
            />
          )}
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
      {editingEl &&
        (() => {
          const el = editingEl;
          const world = { x: el.x, y: el.y };
          let width = el.width;
          let height = el.height;
          let fontSize = el.fontSize ?? toolSettings.fontSize;
          let color = el.stroke;
          let align: "left" | "center" = "left";
          if (el.type === "shape") {
            // Shape label: centered text inside the shape's own bbox.
            color = el.labelColor ?? el.stroke;
            align = el.labelAlign === "left" ? "left" : "center";
            fontSize = el.fontSize ?? 16;
          }
          if (
            (el.type === "arrow" || el.type === "line") &&
            (el.points?.length ?? 0) >= 4
          ) {
            // Arrow label: overlay the chip at the middle segment.
            const raw = el.points ?? [];
            const pts: Array<{ x: number; y: number }> = [];
            for (let i = 0; i + 1 < raw.length; i += 2) {
              pts.push({ x: raw[i], y: raw[i + 1] });
            }
            const box = arrowLabelBox(pts, el.text ?? "");
            world.x = box.mx - box.tw / 2;
            world.y = box.my - box.th / 2;
            width = box.tw;
            height = box.th;
            fontSize = 13;
            align = "center";
          }
          return (
            <TextEditor
              key={editingTextId}
              text={el.text ?? ""}
              world={world}
              width={width}
              height={height}
              fontSize={fontSize}
              fontFamily={el.fontFamily ?? toolSettings.fontFamily}
              color={color}
              align={align}
              viewport={viewport}
              onChange={handleTextEditChange}
              onCommit={commitTextEdit}
            />
          );
        })()}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
        />
      )}
      {/* Image picker for the image tool (Phase 11) */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const at = insertAtRef.current ?? stageCenterWorld();
          if (file) void insertImageFile(file, at);
          e.target.value = "";
        }}
      />
    </div>
  );
}
