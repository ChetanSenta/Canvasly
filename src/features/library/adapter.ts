/* =====================================================================
   SHAPE + DIAGRAM LIBRARY — app adapter
   Bridges LibElement ⇄ BoardElement against the real Zustand/Yjs stores.
   ===================================================================== */
import { nanoid } from "nanoid";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { useUIStore } from "@/lib/store/uiStore";
import { screenToWorld, MIN_ZOOM, MAX_ZOOM } from "@/lib/geometry";
import { measureText } from "@/lib/render";
import type { CanvasAdapter, LibElement, Pt, Style } from "./types";
import { elementsBounds, rerouteBound } from "./geometry";

/** Current Tool Settings, as the library sees them. */
export function getStyle(): Style {
  const s = useUIStore.getState().toolSettings;
  return {
    stroke: s.stroke,
    fill: s.fill,
    strokeWidth: s.strokeWidth,
    dash: s.strokeStyle,
    opacity: s.opacity,
    sloppiness: s.sloppiness,
  };
}

/**
 * LibElement → BoardElement. `idMap` remaps module-generated ids referenced by
 * bound arrows (startId/endId) onto the fresh ids the store will mint.
 */
export function fromLib(lib: LibElement, style: Style, idMap?: ReadonlyMap<string, string>): Omit<BoardElement, "id"> {
  const remap = (id?: string) => (id ? idMap?.get(id) ?? id : undefined);
  const base = {
    stroke: lib.stroke ?? style.stroke,
    fill: lib.fill ?? style.fill,
    strokeWidth: lib.strokeWidth ?? style.strokeWidth,
    strokeStyle: lib.dash ?? style.dash,
    opacity: lib.opacity ?? style.opacity,
    sloppiness: lib.sloppiness ?? style.sloppiness ?? 0,
    edges: "straight" as const,
    rotation: 0,
  };

  if (lib.type === "text") {
    return {
      ...base, type: "text", points: null,
      x: lib.x, y: lib.y, width: Math.max(1, lib.w), height: Math.max(1, lib.h),
      text: lib.text ?? "", fontSize: lib.fontSize ?? 16, fontFamily: "Inter",
      groupIds: lib.groupId ? [lib.groupId] : undefined,
    };
  }

  if (lib.type === "arrow" || lib.type === "line") {
    const pts = lib.points ?? [];
    const flat = pts.flatMap((p) => [p.x, p.y]);
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x = xs.length ? Math.min(...xs) : lib.x;
    const y = ys.length ? Math.min(...ys) : lib.y;
    return {
      ...base, type: lib.type, points: flat,
      x, y,
      width: xs.length ? Math.max(...xs) - x : lib.w,
      height: ys.length ? Math.max(...ys) - y : lib.h,
      text: lib.text,
      startId: remap(lib.startId),
      endId: remap(lib.endId),
      startCap: lib.startCap,
      endCap: lib.endCap,
      route: lib.route,
      sa: lib.sa,
      sb: lib.sb,
      fixed: lib.fixed,
      groupIds: lib.groupId ? [lib.groupId] : undefined,
    };
  }

  // shape
  return {
    ...base, type: "shape", points: null, shapeId: lib.shape ?? "rectangle",
    x: lib.x, y: lib.y, width: Math.max(1, lib.w), height: Math.max(1, lib.h),
    text: lib.text,
    fontSize: lib.fontSize,
    fontFamily: "Inter",
    labelColor: lib.textColor,
    labelAlign: lib.align,
    labelValign: lib.valign,
    labelLineHeight: lib.lineHeight,
    groupIds: lib.groupId ? [lib.groupId] : undefined,
  };
}

/** BoardElement → LibElement (rerouteBound + tests operate on lib space). */
export function toLib(el: BoardElement): LibElement {
  const common = {
    id: el.id,
    x: el.x, y: el.y, w: el.width, h: el.height,
    text: el.text,
    fontSize: el.fontSize,
    stroke: el.stroke,
    fill: el.fill,
    strokeWidth: el.strokeWidth,
    dash: el.strokeStyle,
    opacity: el.opacity,
    groupId: el.groupIds?.[0],
  };
  if (el.type === "shape") {
    return { ...common, type: "shape", shape: el.shapeId, textColor: el.labelColor, align: el.labelAlign, valign: el.labelValign, lineHeight: el.labelLineHeight };
  }
  if (el.type === "arrow" || el.type === "line") {
    const pts: Pt[] = [];
    for (let i = 0; i + 1 < (el.points?.length ?? 0); i += 2) pts.push({ x: el.points![i], y: el.points![i + 1] });
    return {
      ...common, type: el.type, points: pts,
      startId: el.startId, endId: el.endId,
      startCap: el.startCap, endCap: el.endCap,
      route: el.route, sa: el.sa, sb: el.sb, fixed: el.fixed,
    };
  }
  if (el.type === "text") {
    return { ...common, type: "text", valign: "middle" };
  }
  // Native rect/diamond/ellipse → nearest lib shape (bounds are what matter
  // for connector math).
  const shape = el.type === "ellipse" ? "ellipse" : el.type === "diamond" ? "diamond" : "rectangle";
  return { ...common, type: "shape", shape };
}

/**
 * Reroute arrows bound to moved shapes. Returns updateElements patches for
 * the arrows whose geometry changed. `pending` lets callers pass this frame's
 * not-yet-applied shape patches so arrows track without a one-frame lag.
 */
export function rerouteBoundBoard(
  current: BoardElement[],
  movedIds: ReadonlySet<string>,
  pending?: ReadonlyArray<{ id: string; patch: Partial<BoardElement> }>
): Array<{ id: string; patch: Partial<BoardElement> }> {
  if (movedIds.size === 0) return [];
  const byId = new Map(pending?.map((p) => [p.id, p.patch]));
  const applied = current.map((el) => (byId.has(el.id) ? { ...el, ...byId.get(el.id) } : el));
  const lib = applied.map(toLib);
  const routed = rerouteBound(lib, new Set(movedIds));
  const patches: Array<{ id: string; patch: Partial<BoardElement> }> = [];
  for (let i = 0; i < lib.length; i++) {
    if (routed[i] === lib[i]) continue; // unchanged (rerouteBound keeps identity)
    const r = routed[i];
    patches.push({
      id: applied[i].id,
      patch: {
        points: (r.points ?? []).flatMap((p) => [p.x, p.y]),
        x: r.x, y: r.y, width: r.w, height: r.h,
        sa: r.sa, sb: r.sb,
      },
    });
  }
  return patches;
}

/** The app-facing adapter: reads live stores, writes through the same sync
 *  path as normal elements (one Yjs transaction = one undo step + broadcast). */
export const libraryAdapter: CanvasAdapter = {
  getViewportCenter(): Pt {
    return screenToWorld(window.innerWidth / 2, window.innerHeight / 2, useUIStore.getState().viewport);
  },

  getStyle,

  addElements(els: LibElement[]): string[] {
    if (els.length === 0) return [];
    // Fresh ids + in-batch remap so bound arrows reference the stored shapes.
    const idMap = new Map(els.map((e) => [e.id, nanoid(10)]));
    const style = getStyle();
    const board = els.map((e) => ({ ...fromLib(e, style, idMap), id: idMap.get(e.id) }));
    return useElementStore.getState().addElements(board);
  },

  selectElements(ids: string[]): void {
    useUIStore.getState().setSelectedIds(ids);
  },

  /** Zoom out only when the inserted content is larger than the viewport. */
  zoomToFit(els: LibElement[]): void {
    if (els.length === 0) return;
    const b = elementsBounds(els);
    if (!(b.w > 0) || !(b.h > 0)) return;
    const vp = useUIStore.getState().viewport;
    const vw = window.innerWidth, vh = window.innerHeight, pad = 80;
    if (b.w * vp.zoom <= vw - pad && b.h * vp.zoom <= vh - pad) return; // fits already
    const zoom = Math.min(Math.max(Math.min((vw - pad) / b.w, (vh - pad) / b.h), MIN_ZOOM), MAX_ZOOM);
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    useUIStore.getState().setViewport({ zoom, x: vw / 2 - cx * zoom, y: vh / 2 - cy * zoom });
  },
};

/** Measure a label the way CanvasStage overlays the text editor. */
export function measureLabel(el: BoardElement, text: string): { width: number; height: number } {
  const size = el.fontSize ?? 16;
  return measureText(text, size, el.fontFamily ?? "Inter");
}
