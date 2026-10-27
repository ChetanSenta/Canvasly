"use client";
/* =====================================================================
   SHAPE + DIAGRAM LIBRARY — section 6: insert · draw · drop logic
   ===================================================================== */
import { useEffect, type RefObject } from "react";
import type { CanvasAdapter, LibElement, Pt, Style } from "./types";
import { SHAPE_MAP } from "./shapes";
import { DIAGRAMS } from "./diagrams";
import { elementsBounds, translate } from "./geometry";

export const LIB_DND_MIME = "application/x-library-item";

export function shapeElement(shapeId: string, s: Style, x: number, y: number, w: number, h: number): LibElement {
  return {
    id: `${shapeId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    type: "shape", shape: shapeId, x, y, w, h,
    stroke: s.stroke, fill: s.fill, strokeWidth: s.strokeWidth,
    dash: s.dash, opacity: s.opacity, sloppiness: s.sloppiness ?? 0, fontSize: 16,
  };
}

export function defaultSize(shapeId: string): { w: number; h: number } {
  const r = SHAPE_MAP[shapeId]?.ratio ?? 1;
  return r >= 1 ? { w: 160, h: 160 / r } : { w: 160 * r, h: 160 };
}

export function insertShape(ad: CanvasAdapter, shapeId: string, at?: Pt): string[] {
  const c = at ?? ad.getViewportCenter(), { w, h } = defaultSize(shapeId);
  const el = shapeElement(shapeId, ad.getStyle(), c.x - w / 2, c.y - h / 2, w, h);
  const ids = ad.addElements([el]);
  ad.selectElements(ids);
  return ids;
}

export function insertDiagram(ad: CanvasAdapter, diagramId: string, at?: Pt, o?: { sql?: string }): string[] {
  const def = DIAGRAMS.find((d) => d.id === diagramId);
  if (!def) return [];
  const raw = def.build(o), b = elementsBounds(raw), c = at ?? ad.getViewportCenter();
  const els = translate(raw, c.x - (b.x + b.w / 2), c.y - (b.y + b.h / 2));
  const ids = ad.addElements(els);
  ad.selectElements(ids);
  ad.zoomToFit?.(els);
  return ids;
}

/** Drag-to-size drawing. Call begin on pointerdown, update on pointermove, end on pointerup. */
export class ShapeDrawController {
  private start: Pt | null = null;
  private draft: LibElement | null = null;
  constructor(private ad: CanvasAdapter, private shapeId: string) {}
  getDraft() { return this.draft; }
  begin(p: Pt) {
    this.start = p;
    this.draft = shapeElement(this.shapeId, this.ad.getStyle(), p.x, p.y, 0, 0);
  }
  update(p: Pt, mod: { shift?: boolean; alt?: boolean } = {}) {
    if (!this.start || !this.draft) return null;
    let dx = p.x - this.start.x, dy = p.y - this.start.y;
    if (mod.shift) { const m = Math.max(Math.abs(dx), Math.abs(dy)); dx = Math.sign(dx || 1) * m; dy = Math.sign(dy || 1) * m; }
    let w = Math.abs(dx), h = Math.abs(dy), x: number, y: number;
    if (mod.alt) { x = this.start.x - w; y = this.start.y - h; w *= 2; h *= 2; }
    else { x = Math.min(this.start.x, this.start.x + dx); y = Math.min(this.start.y, this.start.y + dy); }
    this.draft = { ...this.draft, x, y, w, h };
    return this.draft;
  }
  end(): LibElement | null {
    if (!this.start || !this.draft) return null;
    let el = this.draft;
    if (el.w < 8 && el.h < 8) {                       // plain click → default size centered on click
      const { w, h } = defaultSize(this.shapeId);
      el = { ...el, x: this.start.x - w / 2, y: this.start.y - h / 2, w, h };
    }
    const ids = this.ad.addElements([el]);
    this.ad.selectElements(ids);
    this.start = this.draft = null;
    return el;
  }
  cancel() { this.start = this.draft = null; }
}

/** Make the canvas container accept drops from the library panel. */
export function useLibraryDrop(
  ref: RefObject<HTMLDivElement | null>, ad: CanvasAdapter,
  screenToWorld: (clientX: number, clientY: number) => Pt
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes(LIB_DND_MIME)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }
    };
    const drop = (e: DragEvent) => {
      const raw = e.dataTransfer?.getData(LIB_DND_MIME);
      if (!raw) return;
      e.preventDefault();
      const { kind, id } = JSON.parse(raw) as { kind: "shape" | "diagram"; id: string };
      const at = screenToWorld(e.clientX, e.clientY);
      if (kind === "shape") insertShape(ad, id, at); else insertDiagram(ad, id, at);
    };
    el.addEventListener("dragover", over);
    el.addEventListener("drop", drop);
    return () => { el.removeEventListener("dragover", over); el.removeEventListener("drop", drop); };
  }, [ref, ad, screenToWorld]);
}

/** Shift+S → shapes, Shift+D → diagrams (ignored while typing). */
export function useLibraryHotkeys(h: { onShapes: () => void; onDiagrams: () => void }) {
  const { onShapes, onDiagrams } = h;
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey || !e.shiftKey) return;
      if (e.key === "S") { e.preventDefault(); onShapes(); }
      else if (e.key === "D") { e.preventDefault(); onDiagrams(); }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [onShapes, onDiagrams]);
}
