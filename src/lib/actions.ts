import { nanoid } from "nanoid";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { useUIStore } from "@/lib/store/uiStore";
import { measureText } from "@/lib/render";
import { translatePatch } from "@/lib/selection";
import { outermostGroupId, remapGroupIds } from "@/lib/groups";
import { fitLabelShape, isBoardLabel, preferredLabelFontSize } from "@/features/library/render";
import { rerouteBoundBoard } from "@/features/library/adapter";
import { undoManager } from "@/lib/collab/undo";

/**
 * Selection-level actions shared by keyboard shortcuts, the right-click
 * context menu, and the toolbar's More menu (they must stay in sync).
 * All store reads go through getState() so callers never deal with hooks.
 */

let clipboard: BoardElement[] = [];

function cloneForInsert(el: BoardElement, offset: number): Omit<BoardElement, "id"> {
  // addElements now preserves ids — clones must mint fresh ones.
  const rest: Partial<BoardElement> = {
    ...el,
    x: el.x + offset,
    y: el.y + offset,
    points: el.points ? el.points.map((v) => v) : null,
  };
  delete rest.id;
  return rest as Omit<BoardElement, "id">;
}

export function deleteSelection(): void {
  const ids = useUIStore.getState().selectedIds;
  if (ids.length === 0) return;
  // Locked elements survive deletion (unlock via right-click first).
  const lockedIds = new Set(
    useElementStore.getState().elements.filter((el) => el.locked).map((el) => el.id)
  );
  const kill = ids.filter((id) => !lockedIds.has(id));
  if (kill.length === 0) return;
  useElementStore.getState().deleteElements(kill);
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
  // Copies form their own groups (fresh ids) instead of sharing originals'.
  const copies = remapGroupIds(
    clipboard.map((el) => cloneForInsert(el, 10)),
    () => nanoid(10)
  );
  const newIds = useElementStore.getState().addElements(copies);
  useUIStore.getState().setSelectedIds(newIds);
}

export function duplicateSelection(): void {
  const { selectedIds } = useUIStore.getState();
  const { elements } = useElementStore.getState();
  const copies = remapGroupIds(
    elements
      .filter((el) => selectedIds.includes(el.id))
      .map((el) => cloneForInsert(el, 10)),
    () => nanoid(10)
  );
  if (copies.length === 0) return;
  const newIds = useElementStore.getState().addElements(copies);
  useUIStore.getState().setSelectedIds(newIds);
}

export function selectAll(): void {
  const ids = useElementStore.getState().elements.filter((el) => !el.locked).map((el) => el.id);
  useUIStore.getState().setSelectedIds(ids);
}

/** Lock or unlock the selection (mixed selection locks; all-locked unlocks). */
export function toggleLockSelection(): void {
  const { selectedIds } = useUIStore.getState();
  const { elements } = useElementStore.getState();
  const sel = elements.filter((el) => selectedIds.includes(el.id));
  if (sel.length === 0) return;
  const allLocked = sel.every((el) => el.locked);
  useElementStore.getState().updateElements(
    sel.map((el) => ({ id: el.id, patch: { locked: !allLocked } }))
  );
}

/** True when every selected element is locked. */
export function isSelectionLocked(): boolean {
  const { selectedIds } = useUIStore.getState();
  const { elements } = useElementStore.getState();
  const sel = elements.filter((el) => selectedIds.includes(el.id));
  return sel.length > 0 && sel.every((el) => el.locked);
}

/** Arrow-key nudge. dx/dy already account for the Shift multiplier. */
export function nudgeSelection(dx: number, dy: number): void {
  const { selectedIds } = useUIStore.getState();
  const { elements } = useElementStore.getState();
  const patches = elements
    .filter((el) => selectedIds.includes(el.id))
    .map((el) => ({ id: el.id, patch: translatePatch(el, dx, dy) }));
  if (patches.length === 0) return;
  // Arrows bound to the moved shapes must follow them (same transaction).
  const moved = new Set(patches.map((p) => p.id));
  const bound = rerouteBoundBoard(elements, moved, patches);
  useElementStore.getState().updateElements([...patches, ...bound]);
}

export type LayerAction = "front" | "back" | "forward" | "backward";

export function layerAction(mode: LayerAction): void {
  const ids = useUIStore.getState().selectedIds;
  if (ids.length === 0) return;
  useElementStore.getState().reorderElements(ids, mode);
}

// ---- Grouping (Phase 12) ----

/** Wrap the current selection (≥2 elements) in a new outer group. */
export function groupSelection(): void {
  const { selectedIds } = useUIStore.getState();
  const elements = useElementStore
    .getState()
    .elements.filter((el) => selectedIds.includes(el.id));
  if (elements.length < 2) return;
  const gid = nanoid(10);
  undoManager.stopCapturing(); // group = its own undo step
  useElementStore
    .getState()
    .updateElements(
      elements.map((el) => ({ id: el.id, patch: { groupIds: [...(el.groupIds ?? []), gid] } }))
    );
}

/** Remove the outermost group from every grouped element in the selection. */
export function ungroupSelection(): void {
  const { selectedIds } = useUIStore.getState();
  const { elements } = useElementStore.getState();
  const outerIds = new Set<string>();
  for (const el of elements) {
    if (!selectedIds.includes(el.id)) continue;
    const gid = outermostGroupId(el);
    if (gid) outerIds.add(gid);
  }
  if (outerIds.size === 0) return;
  undoManager.stopCapturing(); // ungroup = its own undo step
  useElementStore.getState().updateElements(
    elements
      .filter((el) => (el.groupIds ?? []).some((g) => outerIds.has(g)))
      .map((el) => ({
        id: el.id,
        patch: { groupIds: (el.groupIds ?? []).filter((g) => !outerIds.has(g)) },
      }))
  );
}

/**
 * Restyle every selected element in ONE transaction (Phase 6 — properties
 * panel). The caller also persists the patch to toolSettings so it becomes
 * the default for the next draw.
 */
export function applyStyleToSelection(patch: Partial<BoardElement>): void {
  const { selectedIds } = useUIStore.getState();
  const { elements } = useElementStore.getState();
  const resizedIds = new Set<string>();
  const patches = elements
    .filter((el) => selectedIds.includes(el.id))
    .map((el) => {
      if (isBoardLabel(el) && el.text && patch.fontFamily !== undefined && patch.fontFamily !== el.fontFamily) {
        const fitted = fitLabelShape({ ...el, ...patch }, el.text, preferredLabelFontSize(el));
        if (fitted.width !== el.width || fitted.height !== el.height) {
          resizedIds.add(el.id);
          const { x, y, width, height, fontSize } = fitted;
          return { id: el.id, patch: { ...patch, x, y, width, height, fontSize } };
        }
      }
      if (el.type !== "text" || (patch.fontSize === undefined && patch.fontFamily === undefined)) {
        return { id: el.id, patch };
      }
      const dimensions = measureText(
        patch.text ?? el.text ?? "",
        patch.fontSize ?? el.fontSize ?? 20,
        patch.fontFamily ?? el.fontFamily ?? "Inter",
      );
      return { id: el.id, patch: { ...patch, ...dimensions } };
    });
  if (patches.length > 0) {
    const connectors = resizedIds.size ? rerouteBoundBoard(elements, resizedIds, patches) : [];
    const updates = new Map(patches.map(({ id, patch }) => [id, patch]));
    for (const { id, patch } of connectors) {
      updates.set(id, { ...updates.get(id), ...patch });
    }
    useElementStore.getState().updateElements(Array.from(updates, ([id, patch]) => ({ id, patch })));
  }
}
