"use client";

import { useRef, useState } from "react";
import type { KonvaEventObject } from "konva/lib/Node";
import { useUIStore } from "@/lib/store/uiStore";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { screenToWorld } from "@/lib/geometry";
import {
  type Point,
  type Rect,
  type HandleId,
  HANDLES,
  ROTATION_HANDLE_OFFSET,
  SELECTION_HANDLE_HIT_RADIUS,
  selectionHandlePositions,
  selectionFrame,
  linearEditHandles,
  rotatePointDeg,
  marqueeIntersects,
  resizeDrag,
  translatePatch,
  scalePatch,
  rotatePatch,
} from "@/lib/selection";
import type { CursorTarget } from "@/lib/canvasCursor";
import { hitTestElement } from "@/lib/hitTest";
import { expandGroupSelection } from "@/lib/groups";
import { rerouteBoundBoard } from "@/features/library/adapter";

const CLICK_SLOP = 3; // screen px — drag smaller than this counts as click

type SelectDrag =
  | { kind: "marquee"; start: Point }
  | { kind: "endpoint"; element: BoardElement; index: number; start: Point; origin: Point; insert: boolean }
  | {
      kind: "move";
      startPointer: Point;
      snapshot: BoardElement[];
      /** Plain-click target set: selection narrows to this on a no-move click. */
      clickTarget?: string[];
    }
  | { kind: "resize"; handle: HandleId; bounds: Rect; rotation: number; startPointer: Point; snapshot: BoardElement[] }
  | { kind: "rotate"; pivot: Point; startPointer: Point; snapshot: BoardElement[] }
  | null;

function toWorldFromEvent(e: KonvaEventObject<MouseEvent>): Point | null {
  const stage = e.target.getStage();
  const pos = stage?.getPointerPosition();
  if (!pos) return null;
  return screenToWorld(pos.x, pos.y, useUIStore.getState().viewport);
}

/**
 * Select-tool interaction: click/shift-click, marquee, move, resize,
 * rotate. Owns its drag state machine; CanvasStage forwards pointer events
 * only while the select tool is active.
 */
export function useSelectInteraction() {
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const dragRef = useRef<SelectDrag>(null);

  const selectedIds = useUIStore((s) => s.selectedIds);
  const setSelectedIds = useUIStore((s) => s.setSelectedIds);

  const selectedElements = (): BoardElement[] => {
    const ids = new Set(useUIStore.getState().selectedIds);
    if (ids.size === 0) return [];
    return useElementStore.getState().elements.filter((el) => ids.has(el.id));
  };

  /** Topmost element under the pointer (array order = z-order). Locked
   *  elements are not click-selectable (right-click in CanvasStage can
   *  still target them to unlock). */
  const hitTest = (p: Point, includeLocked = false): BoardElement | null => {
    const tol = 4 / useUIStore.getState().viewport.zoom;
    const els = useElementStore.getState().elements;
    for (let i = els.length - 1; i >= 0; i--) {
      if (els[i].locked && !includeLocked) continue;
      if (hitTestElement(els[i], p, tol)) return els[i];
    }
    return null;
  };

  /** Which control (if any) is under the pointer for the current selection. */
  const controlAt = (
    point: Point
  ): "rotate" | HandleId | null => {
    const sel = selectedElements();
    if (sel.length === 0 || sel.some((element) => element.locked)) return null;
    const { bounds: b, rotation } = selectionFrame(sel);
    const center = { x: b.x + b.width / 2, y: b.y + b.height / 2 };

    const zoom = useUIStore.getState().viewport.zoom;
    const distance = (world: Point) =>
      Math.hypot(point.x - world.x, point.y - world.y) * zoom;
    // Rotate handle: top-center, 30px above the box
    const rotateAt = { x: b.x + b.width / 2, y: b.y - ROTATION_HANDLE_OFFSET / zoom };
    if (distance(rotatePointDeg(rotateAt, center, rotation)) <= SELECTION_HANDLE_HIT_RADIUS + 2) return "rotate";

    if (sel.length === 1 && linearEditHandles(sel[0]).length) return null;
    const positions = selectionHandlePositions(b);
    for (const id of HANDLES) {
      if (distance(rotatePointDeg(positions[id], center, rotation)) <= SELECTION_HANDLE_HIT_RADIUS) return id;
    }
    return null;
  };

  function endpointAt(point: Point) {
    const selected = selectedElements();
    if (selected.length !== 1) return null;
    const element = selected[0];
    const radius = SELECTION_HANDLE_HIT_RADIUS / useUIStore.getState().viewport.zoom;
    const handle = linearEditHandles(element).find((candidate) =>
      Math.hypot(point.x - candidate.x, point.y - candidate.y) <= radius);
    return handle ? { element, handle } : null;
  }

  const onPointerDown = (e: KonvaEventObject<MouseEvent>, canEdit: boolean): boolean => {
    if (e.evt.button !== 0) return false;
    const p = toWorldFromEvent(e);
    if (!p) return false;

    if (!canEdit) {
      const hit = hitTest(p, true);
      setSelectedIds(hit ? [hit.id] : []);
      return true;
    }

    const endpoint = endpointAt(p);
    if (endpoint) {
      const { element, handle } = endpoint;
      dragRef.current = {
        kind: "endpoint", element, index: handle.index, start: p,
        origin: handle, insert: handle.insert,
      };
      return true;
    }

    // 1. Controls (resize/rotate handles) beat element hits
    const control = controlAt(p);
    if (control === "rotate") {
      const sel = selectedElements();
      const { bounds: b } = selectionFrame(sel);
      dragRef.current = {
        kind: "rotate",
        pivot: { x: b.x + b.width / 2, y: b.y + b.height / 2 },
        startPointer: p,
        snapshot: sel.map((el) => ({ ...el, points: el.points ? [...el.points] : null })),
      };
      return true;
    }
    if (control) {
      const sel = selectedElements();
      dragRef.current = {
        kind: "resize",
        handle: control,
        ...selectionFrame(sel),
        startPointer: p,
        snapshot: sel.map((el) => ({ ...el, points: el.points ? [...el.points] : null })),
      };
      return true;
    }

    // 2. Element hit — picking any member picks its whole outermost group
    const hit = hitTest(p);
    if (hit) {
      const targetIds = expandGroupSelection(useElementStore.getState().elements, [hit.id]);
      const ids = new Set(useUIStore.getState().selectedIds);
      if (e.evt.shiftKey) {
        // Toggle the whole group: remove all members only if all are selected.
        const allSelected = targetIds.every((id) => ids.has(id));
        for (const id of targetIds) {
          if (allSelected) ids.delete(id);
          else ids.add(id);
        }
      } else {
        // Drag-ready: keep the selection while it already contains the
        // target (so pressing and dragging moves the whole selection).
        // A no-move click narrows to the target at pointerup (clickTarget).
        const contains = targetIds.every((id) => ids.has(id));
        if (!contains) {
          ids.clear();
          for (const id of targetIds) ids.add(id);
        }
      }
      setSelectedIds([...ids]);
      const sel = selectedElements();
      if (ids.size > 0) {
        dragRef.current = {
          kind: "move",
          startPointer: p,
          snapshot: sel.map((el) => ({ ...el, points: el.points ? [...el.points] : null })),
          ...(e.evt.shiftKey ? {} : { clickTarget: targetIds }),
        };
      }
      return true;
    }

    if (!e.evt.shiftKey && insideMultiSelection(p)) {
      dragRef.current = { kind: "move", startPointer: p, snapshot: selectedElements() };
      return true;
    }

    // 3. Empty canvas → marquee
    if (!e.evt.shiftKey) setSelectedIds([]);
    dragRef.current = { kind: "marquee", start: p };
    setMarquee({ x: p.x, y: p.y, width: 0, height: 0 });
    return true;
  };

  const onPointerMove = (e: KonvaEventObject<MouseEvent>): boolean => {
    const drag = dragRef.current;
    if (!drag) return false;
    const p = toWorldFromEvent(e);
    if (!p) return false;
    const store = useElementStore.getState();

    switch (drag.kind) {
      case "endpoint": {
        const dx = p.x - drag.start.x;
        const dy = p.y - drag.start.y;
        if (drag.insert && Math.hypot(dx, dy) * useUIStore.getState().viewport.zoom < CLICK_SLOP) return true;
        const points = [...(drag.element.points ?? [])];
        points.splice(drag.index, drag.insert ? 0 : 2,
          drag.origin.x - drag.element.x + dx, drag.origin.y - drag.element.y + dy);
        store.updateElements([{ id: drag.element.id, patch: { points } }]);
        return true;
      }
      case "marquee": {
        setMarquee({
          x: Math.min(drag.start.x, p.x),
          y: Math.min(drag.start.y, p.y),
          width: Math.abs(p.x - drag.start.x),
          height: Math.abs(p.y - drag.start.y),
        });
        return true;
      }
      case "move": {
        const dx = p.x - drag.startPointer.x;
        const dy = p.y - drag.startPointer.y;
        const patches = drag.snapshot.map((el) => ({
          id: el.id,
          patch: translatePatch(el, dx, dy),
        }));
        // Bound arrows follow the moved shapes in the same transaction.
        const moved = new Set(patches.map((pt) => pt.id));
        const bound = rerouteBoundBoard(store.elements, moved, patches);
        store.updateElements([...patches, ...bound]);
        return true;
      }
      case "resize": {
        const { bounds, rotation } = drag;
        const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
        const start = rotatePointDeg(drag.startPointer, center, -rotation);
        const pointer = rotatePointDeg(p, center, -rotation);
        const handle = selectionHandlePositions(bounds)[drag.handle];
        const { anchor, sx, sy } = resizeDrag(bounds, drag.handle, {
          x: handle.x + pointer.x - start.x,
          y: handle.y + pointer.y - start.y,
        }, e.evt.shiftKey);
        const patches = drag.snapshot.map((el) => {
          const patch = scalePatch(el, anchor, sx, sy);
          if (rotation && patch.x !== undefined && patch.y !== undefined &&
              patch.width !== undefined && patch.height !== undefined) {
            const nextCenter = rotatePointDeg(
              { x: patch.x + patch.width / 2, y: patch.y + patch.height / 2 }, center, rotation
            );
            patch.x = nextCenter.x - patch.width / 2;
            patch.y = nextCenter.y - patch.height / 2;
          }
          return { id: el.id, patch };
        });
        const moved = new Set(patches.map((pt) => pt.id));
        const bound = rerouteBoundBoard(store.elements, moved, patches);
        store.updateElements([...patches, ...bound]);
        return true;
      }
      case "rotate": {
        const a0 = Math.atan2(
          drag.startPointer.y - drag.pivot.y,
          drag.startPointer.x - drag.pivot.x
        );
        const a1 = Math.atan2(p.y - drag.pivot.y, p.x - drag.pivot.x);
        let deg = ((a1 - a0) * 180) / Math.PI;
        if (e.evt.shiftKey) deg = Math.round(deg / 15) * 15; // snap 15°
        store.updateElements(
          drag.snapshot.map((el) => ({ id: el.id, patch: rotatePatch(el, drag.pivot, deg) }))
        );
        return true;
      }
    }
  };

  const onPointerUp = (e: KonvaEventObject<MouseEvent>): void => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;

    if (drag.kind === "marquee") {
      const p = toWorldFromEvent(e);
      setMarquee(null);
      if (!p) return;
      const w = Math.abs(p.x - drag.start.x);
      const h = Math.abs(p.y - drag.start.y);
      // Tiny marquee = plain click on empty space → deselect (handled at
      // pointerdown when shift wasn't held), nothing to select here.
      const zoom = useUIStore.getState().viewport.zoom;
      if (w * zoom < CLICK_SLOP && h * zoom < CLICK_SLOP) return;
      const rect: Rect = {
        x: Math.min(drag.start.x, p.x),
        y: Math.min(drag.start.y, p.y),
        width: w,
        height: h,
      };
      const hits = expandGroupSelection(
        useElementStore.getState().elements,
        useElementStore
          .getState()
          .elements.filter((el) => !el.locked && marqueeIntersects(el, rect))
          .map((el) => el.id)
      );
      if (e.evt.shiftKey) {
        setSelectedIds([...new Set([...useUIStore.getState().selectedIds, ...hits])]);
      } else {
        setSelectedIds(hits);
      }
    } else if (drag.kind === "move" && drag.clickTarget) {
      // No-move click on an element already in a larger selection → narrow
      // to the clicked target (dragging keeps the full selection instead).
      const p = toWorldFromEvent(e);
      const zoom = useUIStore.getState().viewport.zoom;
      if (p) {
        const dx = (p.x - drag.startPointer.x) * zoom;
        const dy = (p.y - drag.startPointer.y) * zoom;
        if (Math.abs(dx) < CLICK_SLOP && Math.abs(dy) < CLICK_SLOP) {
          const cur = useUIStore.getState().selectedIds;
          const same =
            drag.clickTarget.length === cur.length &&
            drag.clickTarget.every((id) => cur.includes(id));
          if (!same) setSelectedIds(drag.clickTarget);
        }
      }
    }
  };

  /** Abort an in-progress drag without committing anything (pinch takeover). */
  const cancel = () => {
    dragRef.current = null;
    setMarquee(null);
  };

  function insideMultiSelection(point: Point) {
    const selected = selectedElements();
    if (selected.length < 2 || selected.some((element) => element.locked)) return false;
    const { bounds } = selectionFrame(selected);
    return point.x >= bounds.x && point.x <= bounds.x + bounds.width &&
      point.y >= bounds.y && point.y <= bounds.y + bounds.height;
  }

  function cursorTarget(point: Point): CursorTarget {
    if (endpointAt(point)) return "endpoint";
    const control = controlAt(point);
    if (control === "rotate") return control;
    if (control) return { handle: control, rotation: selectionFrame(selectedElements()).rotation };
    const hit = hitTest(point, true);
    if (hit?.locked) return "locked";
    return hit || insideMultiSelection(point) ? "object" : "empty";
  }

  function cursorDrag(): CursorTarget | "marquee" | undefined {
    const drag = dragRef.current;
    if (drag?.kind === "resize") return { handle: drag.handle, rotation: drag.rotation };
    if (drag?.kind === "move") return "object";
    return drag?.kind;
  }

  return { cursorTarget, cursorDrag, marquee, selectedIds, onPointerDown, onPointerMove, onPointerUp, cancel };
}
