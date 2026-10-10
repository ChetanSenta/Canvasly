import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { useUIStore } from "@/lib/store/uiStore";
import { translatePatch } from "@/lib/selection";

/**
 * Selection-level actions shared by keyboard shortcuts, the right-click
 * context menu, and the toolbar's More menu (they must stay in sync).
 * All store reads go through getState() so callers never deal with hooks.
 */

let clipboard: BoardElement[] = [];

function cloneForInsert(el: BoardElement, offset: number): Omit<BoardElement, "id"> {
  return {
    ...el,
    x: el.x + offset,
    y: el.y + offset,
    points: el.points ? el.points.map((v) => v) : null,
  };
}

export function deleteSelection(): void {
  const ids = useUIStore.getState().selectedIds;
  if (ids.length === 0) return;
  useElementStore.getState().deleteElements(ids);
  useUIStore.getState().setSelectedIds([]);
}

export function copySelection(): void {
  const { selectedIds } = useUIStore.getState();
  const { elements } = useElementStore.getState();
  clipboard = elements
    .filter((el) => selectedIds.includes(el.id))
    .map((el) => ({ ...el, points: el.points ? el.points.map((v) => v) : null }));
}

/** Whether Ctrl+V should paste board elements (vs. letting the OS paste through). */
export function hasCopiedElements(): boolean {
  return clipboard.length > 0;
}

export function pasteSelection(): void {
  if (clipboard.length === 0) return;
  const newIds = useElementStore
    .getState()
    .addElements(clipboard.map((el) => cloneForInsert(el, 10)));
  useUIStore.getState().setSelectedIds(newIds);
}

export function duplicateSelection(): void {
  const { selectedIds } = useUIStore.getState();
  const { elements } = useElementStore.getState();
  const copies = elements
    .filter((el) => selectedIds.includes(el.id))
    .map((el) => cloneForInsert(el, 10));
  if (copies.length === 0) return;
  const newIds = useElementStore.getState().addElements(copies);
  useUIStore.getState().setSelectedIds(newIds);
}

export function selectAll(): void {
  const ids = useElementStore.getState().elements.map((el) => el.id);
  useUIStore.getState().setSelectedIds(ids);
}

/** Arrow-key nudge. dx/dy already account for the Shift multiplier. */
export function nudgeSelection(dx: number, dy: number): void {
  const { selectedIds } = useUIStore.getState();
  const { elements } = useElementStore.getState();
  const patches = elements
    .filter((el) => selectedIds.includes(el.id))
    .map((el) => ({ id: el.id, patch: translatePatch(el, dx, dy) }));
  if (patches.length > 0) useElementStore.getState().updateElements(patches);
}

export type LayerAction = "front" | "back" | "forward" | "backward";

export function layerAction(mode: LayerAction): void {
  const ids = useUIStore.getState().selectedIds;
  if (ids.length === 0) return;
  useElementStore.getState().reorderElements(ids, mode);
}

/**
 * Restyle every selected element in ONE transaction (Phase 6 — properties
 * panel). The caller also persists the patch to toolSettings so it becomes
 * the default for the next draw.
 */
export function applyStyleToSelection(patch: Partial<BoardElement>): void {
  const { selectedIds } = useUIStore.getState();
  const { elements } = useElementStore.getState();
  const patches = elements
    .filter((el) => selectedIds.includes(el.id))
    .map((el) => ({ id: el.id, patch }));
  if (patches.length > 0) useElementStore.getState().updateElements(patches);
}
