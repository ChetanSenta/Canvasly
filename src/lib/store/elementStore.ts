import { create } from "zustand";
import { nanoid } from "nanoid";
import { ydoc, yElements } from "@/lib/collab/doc";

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
  // Closed shapes (roughjs):
  sloppiness: 0 | 1 | 2; // smooth | natural | rough
  edges: "straight" | "rounded";
}

interface ElementState {
  elements: BoardElement[];
  draft: BoardElement | null;
  startDraft: (el: Omit<BoardElement, "id">) => void;
  updateDraft: (patch: Partial<Omit<BoardElement, "id">>) => void;
  commitDraft: () => void;
  discardDraft: () => void;
  clear: () => void;
  deleteElements: (ids: string[]) => void;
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
  // Mirror of the Y.Array — kept in sync via observeDeep below.
  elements: yElements.toArray(),
  draft: null,

  startDraft: (el) => set({ draft: { ...el, id: nanoid(10) } }),

  updateDraft: (patch) =>
    set((s) => (s.draft ? { draft: { ...s.draft, ...patch } } : {})),

  commitDraft: () => {
    const draft = useElementStore.getState().draft;
    if (!draft || !isMeaningful(draft)) {
      set({ draft: null });
      return;
    }
    // Single transaction — later, Y.UndoManager will capture exactly this.
    yElements.push([draft]);
    set({ draft: null });
  },

  discardDraft: () => set({ draft: null }),

  clear: () => {
    if (yElements.length > 0) yElements.delete(0, yElements.length);
  },

  // Batch delete in ONE transaction — a whole eraser drag = one undo step.
  deleteElements: (ids) => {
    if (ids.length === 0) return;
    const toDelete = new Set(ids);
    ydoc.transact(() => {
      const indices: number[] = [];
      yElements.toArray().forEach((el, i) => {
        if (toDelete.has(el.id)) indices.push(i);
      });
      // Delete back-to-front so indices stay valid.
      for (let i = indices.length - 1; i >= 0; i--) {
        yElements.delete(indices[i], 1);
      }
    }, "eraser");
  },
}));

// Keep the Zustand mirror in sync with the Y.Doc. This also fires for remote
// changes (y-webrtc) and persistence loads (y-indexeddb) added in later phases.
yElements.observe(() => {
  useElementStore.setState({ elements: yElements.toArray() });
});
