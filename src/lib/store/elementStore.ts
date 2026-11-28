import type * as Y from "yjs";
import { announceBoardAction } from "./boardAnnouncements";
import { create } from "zustand";
import { nanoid } from "nanoid";
import { ydoc, yElements } from "@/lib/collab/doc";
import { undoManager } from "@/lib/collab/undo";
import { normalizeSloppiness, useUIStore } from "@/lib/store/uiStore";
import { useRoomStore } from "@/lib/store/roomStore";

export type ElementType =
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "line"
  | "arrow"
  | "pencil"
  | "text"
  | "image"
  | "shape";

/** Arrow/line end caps used by library shapes & diagram connectors. */
export type ArrowCap = "none" | "arrow" | "triangle" | "dot" | "bar" | "crow";
/** Side of a bound shape an arrow attaches to (top/right/bottom/left). */
export type BindSide = "t" | "r" | "b" | "l";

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
  // Rotation in degrees around the element's local-rect center.
  rotation: number;
  // Locked elements can't be click-selected, moved, or deleted — they can
  // still be right-clicked to unlock (Excalidraw-style).
  locked?: boolean;
  // Grouping (Phase 12): ids of groups this element belongs to, outermost
  // last. Empty/absent = ungrouped. Excalidraw-style — no group entities.
  groupIds?: string[];
  // Text elements (width/height = measured text bbox); `text` also labels
  // library shapes and diagram connectors.
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  // Library shapes (features/library): registry id of the SVG path shape.
  shapeId?: string;
  // Shape label styling (library shapes with text).
  labelColor?: string;
  labelAlign?: "left" | "center";
  labelValign?: "top" | "middle";
  labelLineHeight?: number; // px
  // Bound arrows (library connectors): endpoints referencing shape ids, so
  // arrows follow their shapes when they move/resize (see rerouteBound).
  startId?: string;
  endId?: string;
  startCap?: ArrowCap;
  endCap?: ArrowCap;
  route?: "straight" | "elbow";
  sa?: BindSide;
  sb?: BindSide;
  fixed?: boolean;
  // Image elements only: a data-URL (data:image/...;base64,...) — stored in
  // the Yjs doc so it syncs and persists like any other element.
  src?: string;
}

interface ElementState {
  elements: BoardElement[];
  draft: BoardElement | null;
  startDraft: (el: Omit<BoardElement, "id">) => void;
  updateDraft: (patch: Partial<Omit<BoardElement, "id">>) => void;
  /** Commits the draft; returns its id, or null if it was not meaningful. */
  commitDraft: () => string | null;
  discardDraft: () => void;
  clear: () => void;
  deleteElements: (ids: string[]) => void;
  /** Patch many elements in ONE transaction (move/resize/rotate/nudge). */
  updateElements: (patches: Array<{ id: string; patch: Partial<BoardElement> }>) => void;
  /** Reorder selected ids: to front/back or by one step forward/backward. */
  reorderElements: (ids: string[], mode: "front" | "back" | "forward" | "backward") => void;
  /** Insert elements (paste/duplicate/library) in one transaction; returns
   *  new ids. Elements may carry a pre-assigned `id` (library inserts keep
   *  module-generated ids so bound-arrow references stay valid). */
  addElements: (els: Array<Omit<BoardElement, "id"> & { id?: string }>) => string[];
}

function isMeaningful(draft: BoardElement): boolean {
  if (draft.type === "text") {
    // Text is meaningful once it has non-whitespace content.
    return (draft.text ?? "").trim().length > 0;
  }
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

/**
 * Read-only guard (viewers): every write path funnels through the store, so
 * this blocks drawing, text edits, deletes, transforms, paste and reorder even
 * if a keyboard/context-menu path slips past the disabled toolbar. The API
 * independently rejects snapshot writes from viewers.
 */
function editingAllowed(): boolean {
  return useRoomStore.getState().canEdit;
}

/** Snapshot loads in separate Yjs replicas can yield the same logical element twice. */
export function uniqueBoardElements(elements: BoardElement[]): BoardElement[] {
  const ids = new Set<string>();
  return elements.filter(({ id }) => {
    if (ids.has(id)) return false;
    ids.add(id);
    return true;
  });
}

export const useElementStore = create<ElementState>((set) => ({
  // Mirror of the Y.Array — kept in sync via observeDeep below.
  elements: uniqueBoardElements(yElements.toArray()),
  draft: null,

  startDraft: (el) => {
    if (!editingAllowed()) return;
    useUIStore.getState().markInteracted(); // first pointer gesture hides the empty state
    set({ draft: { ...el, id: nanoid(10) } });
  },

  updateDraft: (patch) =>
    set((s) => (s.draft ? { draft: { ...s.draft, ...patch } } : {})),

  commitDraft: (): string | null => {
    const draft = useElementStore.getState().draft;
    if (!draft || !editingAllowed() || !isMeaningful(draft)) {
      set({ draft: null });
      return null;
    }
    // Single transaction — the UndoManager captures exactly this as one step.
    const committed = { ...draft, sloppiness: normalizeSloppiness(draft.sloppiness) };
    ydoc.transact(() => yElements.push([committed]), "commit");
    undoManager.stopCapturing(); // next shape starts a new undo step
    set({ draft: null });
    useUIStore.getState().markInteracted(); // first real content → hide empty state
    return draft.id;
  },

  discardDraft: () => set({ draft: null }),

  clear: () => {
    if (!editingAllowed()) return;
    if (yElements.length > 0) {
      ydoc.transact(() => yElements.delete(0, yElements.length), "delete");
      undoManager.stopCapturing(); // clear is its own undo step
    }
  },

  // Batch delete in ONE transaction — a whole eraser drag = one undo step.
  // Deleting a shape also deletes arrows bound to it (no dangling connectors).
  deleteElements: (ids) => {
    if (!editingAllowed() || ids.length === 0) return;
    const toDelete = new Set(ids);
    ydoc.transact(() => {
      const current = yElements.toArray();
      // Cascade: bound arrows of removed shapes go too (one-way: deleting an
      // arrow never deletes the shapes it connects).
      for (const el of current) {
        if (el.type !== "arrow" && el.type !== "line") continue;
        if ((el.startId && toDelete.has(el.startId)) || (el.endId && toDelete.has(el.endId))) {
          toDelete.add(el.id);
        }
      }
      const indices: number[] = [];
      current.forEach((el, i) => {
        if (toDelete.has(el.id)) indices.push(i);
      });
      // Delete back-to-front so indices stay valid.
      for (let i = indices.length - 1; i >= 0; i--) {
        yElements.delete(indices[i], 1);
      }
    }, "delete");
    undoManager.stopCapturing(); // whole eraser drag = one undo step
  },

  // Batch patch in ONE transaction (Yjs items are immutable: replace in place).
  updateElements: (patches) => {
    if (!editingAllowed() || patches.length === 0) return;
    const byId = new Map(patches.map((p) => [p.id, p.patch]));
    ydoc.transact(() => {
      const current = yElements.toArray();
      // Collect (index, replacement) then apply back-to-front.
      const swaps: Array<{ index: number; el: BoardElement }> = [];
      current.forEach((el, i) => {
        const patch = byId.get(el.id);
        if (patch) swaps.push({ index: i, el: { ...el, ...patch } });
      });
      for (let i = swaps.length - 1; i >= 0; i--) {
        yElements.delete(swaps[i].index, 1);
        yElements.insert(swaps[i].index, [swaps[i].el]);
      }
    }, "transform");
  },

  // Reorder within one transaction. Array order = z-order (last = front).
  reorderElements: (ids, mode) => {
    if (!editingAllowed() || ids.length === 0) return;
    const idSet = new Set(ids);
    ydoc.transact(() => {
      const arr = yElements.toArray();
      const selected = arr.filter((el) => idSet.has(el.id));
      const rest = arr.filter((el) => !idSet.has(el.id));
      let next: BoardElement[];
      switch (mode) {
        case "front":
          next = [...rest, ...selected];
          break;
        case "back":
          next = [...selected, ...rest];
          break;
        case "forward": {
          next = arr.slice();
          // Walk from front to back, swapping selected elements forward
          // past their unselected neighbors.
          for (let i = next.length - 2; i >= 0; i--) {
            if (idSet.has(next[i].id) && !idSet.has(next[i + 1].id)) {
              [next[i], next[i + 1]] = [next[i + 1], next[i]];
            }
          }
          break;
        }
        case "backward": {
          next = arr.slice();
          for (let i = 1; i < next.length; i++) {
            if (idSet.has(next[i].id) && !idSet.has(next[i - 1].id)) {
              [next[i], next[i - 1]] = [next[i - 1], next[i]];
            }
          }
          break;
        }
      }
      yElements.delete(0, yElements.length);
      yElements.insert(0, next);
    }, "reorder");
  },

  addElements: (els) => {
    if (!editingAllowed() || els.length === 0) return [];
    // Preserve pre-assigned ids (library inserts); otherwise mint fresh ones
    // (paste/duplicate must never collide with the originals).
    const withIds = els.map((el) => ({
      ...el,
      id: el.id ?? nanoid(10),
      sloppiness: normalizeSloppiness(el.sloppiness),
    }));
    ydoc.transact(() => yElements.push(withIds), "commit");
    undoManager.stopCapturing(); // paste/duplicate = one undo step
    useUIStore.getState().markInteracted(); // hide the empty state
    return withIds.map((el) => el.id);
  },
}));

// Keep the Zustand mirror in sync with the Y.Doc. This also fires for remote
// changes (y-webrtc) and persistence loads (y-indexeddb).
export function elementKindLabel(element: BoardElement): string {
  const kind = element.shapeId || element.type;
  return kind[0].toUpperCase() + kind.slice(1).replaceAll("-", " ");
}

function elementsObserver(_event: Y.YArrayEvent<BoardElement>, transaction: Y.Transaction): void {
  const previous = useElementStore.getState().elements;
  const next = uniqueBoardElements(yElements.toArray());
  useElementStore.setState({ elements: next });
  // Prune the selection when elements disappear (delete/undo/remote edit).
  const ui = useUIStore.getState();
  if (ui.selectedIds.length > 0) {
    const alive = new Set(next.map((el) => el.id));
    const filtered = ui.selectedIds.filter((id) => alive.has(id));
    if (filtered.length !== ui.selectedIds.length) ui.setSelectedIds(filtered);
  }
  if (transaction.origin === "commit") {
    const previousIds = new Set(previous.map(({ id }) => id));
    const added = next.filter(({ id }) => !previousIds.has(id));
    if (added.length === 1) announceBoardAction(`${elementKindLabel(added[0])} added`);
    else if (added.length > 1) announceBoardAction(`${added.length} elements added`);
  } else if (transaction.origin === "delete" && previous.length > next.length) {
    const count = previous.length - next.length;
    announceBoardAction(count === 1 ? "Element removed" : `${count} elements removed`);
  }
}

let observedArray: typeof yElements | null = null;

/**
 * Observe the CURRENT room's element array (replaces any previous observer).
 * Called at module load for the initial doc and again by `enterRoom` after a
 * room switch swaps the doc.
 */
export function attachElementsObserver(): void {
  if (observedArray === yElements) return;
  if (observedArray) observedArray.unobserve(elementsObserver);
  observedArray = yElements;
  observedArray.observe(elementsObserver);
}

attachElementsObserver();
