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
  unionBounds,
  marqueeIntersects,
  resizeDrag,
  translatePatch,
  scalePatch,
  rotatePatch,
} from "@/lib/selection";
import { hitTestElement } from "@/lib/hitTest";
import { expandGroupSelection } from "@/lib/groups";
import { rerouteBoundBoard } from "@/features/library/adapter";

const HANDLE_HIT_R = 6; // screen px
const CLICK_SLOP = 3; // screen px — drag smaller than this counts as click

type SelectDrag =
  | { kind: "marquee"; start: Point }
  | {
      kind: "move";
      startPointer: Point;
      snapshot: BoardElement[];
      /** Plain-click target set: selection narrows to this on a no-move click. */
      clickTarget?: string[];
    }
  | { kind: "resize"; handle: HandleId; bounds: Rect; startPointer: Point; snapshot: BoardElement[] }
  | { kind: "rotate"; pivot: Point; startPointer: Point; snapshot: BoardElement[] }
  | null;

function toWorldFromEvent(e: KonvaEventObject<MouseEvent>): Point | null {
  const stage = e.target.getStage();
  const pos = stage?.getPointerPosition();
  if (!pos) return null;
  return screenToWorld(pos.x, pos.y, useUIStore.getState().viewport);
}

/** Screen-space distance between the event pointer and a world point. */
function screenDist(e: KonvaEventObject<MouseEvent>, world: Point): number {
  const stage = e.target.getStage();
  const pos = stage?.getPointerPosition();
  if (!pos) return Infinity;
  const vp = useUIStore.getState().viewport;
  const sx = world.x * vp.zoom + vp.x;
  const sy = world.y * vp.zoom + vp.y;
  return Math.hypot(pos.x - sx, pos.y - sy);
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
    return useElementStore.getState().elements.filter((el) => ids.has(el.id));
  };

  /** Topmost element under the pointer (array order = z-order). Locked
   *  elements are not click-selectable (right-click in CanvasStage can
   *  still target them to unlock). */
  const hitTest = (p: Point): BoardElement | null => {
    const tol = 4 / useUIStore.getState().viewport.zoom;
    const els = useElementStore.getState().elements;
    for (let i = els.length - 1; i >= 0; i--) {
      if (els[i].locked) continue;
      if (hitTestElement(els[i], p, tol)) return els[i];
    }
    return null;
  };

  /** Which control (if any) is under the pointer for the current selection. */
  const controlAt = (
    e: KonvaEventObject<MouseEvent>
  ): "rotate" | HandleId | null => {
    const sel = selectedElements();
    if (sel.length === 0) return null;
    const b = unionBounds(sel);

    // Rotate handle: top-center, 30px above the box
    const rotateAt = { x: b.x + b.width / 2, y: b.y - 30 / useUIStore.getState().viewport.zoom };
    if (screenDist(e, rotateAt) <= HANDLE_HIT_R + 2) return "rotate";

    const positions: Record<HandleId, Point> = {
      nw: { x: b.x, y: b.y },
      n: { x: b.x + b.width / 2, y: b.y },
      ne: { x: b.x + b.width, y: b.y },
      e: { x: b.x + b.width, y: b.y + b.height / 2 },
      se: { x: b.x + b.width, y: b.y + b.height },
      s: { x: b.x + b.width / 2, y: b.y + b.height },
      sw: { x: b.x, y: b.y + b.height },
      w: { x: b.x, y: b.y + b.height / 2 },
    };
    for (const id of HANDLES) {
      if (screenDist(e, positions[id]) <= HANDLE_HIT_R) return id;
    }
    return null;
  };

  const onPointerDown = (e: KonvaEventObject<MouseEvent>): boolean => {
    if (e.evt.button !== 0) return false;
    const p = toWorldFromEvent(e);
    if (!p) return false;

    // 1. Controls (resize/rotate handles) beat element hits
    const control = controlAt(e);
    if (control === "rotate") {
      const sel = selectedElements();
      const b = unionBounds(sel);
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
        bounds: unionBounds(sel),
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
        const { anchor, sx, sy } = resizeDrag(
          drag.bounds,
          drag.handle,
          p,
          e.evt.shiftKey
        );
        const patches = drag.snapshot.map((el) => ({
          id: el.id,
          patch: scalePatch(el, anchor, sx, sy),
        }));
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

  return { marquee, selectedIds, onPointerDown, onPointerMove, onPointerUp, cancel };
}
