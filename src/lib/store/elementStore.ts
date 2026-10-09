import { create } from "zustand";
import { nanoid } from "nanoid";

export type ElementType =
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "line"
  | "arrow"
  | "pencil";

export interface BoardElement {
  id: string;
  type: ElementType;
  // Shapes: bounding box in world coords. Lines/arrows/pencil use x/y as
  // offsets (kept at 0 for now) and `points` as flat [x1,y1,x2,y2,...].
  x: number;
  y: number;
  width: number;
  height: number;
  points: number[] | null;
  stroke: string;
  strokeWidth: number;
  strokeStyle: "solid" | "dashed" | "dotted";
  fill: string;
  opacity: number;
}

interface ElementState {
  elements: BoardElement[];
  draft: BoardElement | null;
  startDraft: (el: Omit<BoardElement, "id">) => void;
  updateDraft: (patch: Partial<Omit<BoardElement, "id">>) => void;
  commitDraft: () => void;
  discardDraft: () => void;
  clear: () => void;
}

function isMeaningful(draft: BoardElement): boolean {
  if (draft.points) {
    // Lines/arrows: endpoints must differ. Pencil: more than a tap.
    if (draft.type === "pencil") return draft.points.length >= 4;
    return (
      Math.hypot(
        draft.points[2] - draft.points[0],
        draft.points[3] - draft.points[1]
      ) > 1
    );
  }
  return draft.width > 1 || draft.height > 1;
}

export const useElementStore = create<ElementState>((set) => ({
  elements: [],
  draft: null,

  startDraft: (el) => set({ draft: { ...el, id: nanoid(10) } }),

  updateDraft: (patch) =>
    set((s) => (s.draft ? { draft: { ...s.draft, ...patch } } : {})),

  commitDraft: () =>
    set((s) => {
      if (!s.draft || !isMeaningful(s.draft)) return { draft: null };
      return { elements: [...s.elements, s.draft], draft: null };
    }),

  discardDraft: () => set({ draft: null }),

  clear: () => set({ elements: [], draft: null }),
}));
