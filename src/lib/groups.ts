import type { BoardElement } from "@/lib/store/elementStore";

/**
 * Grouping (Phase 12). Groups are implicit — members reference group ids
 * via `element.groupIds` (outermost last), so there are no group entities
 * to keep in sync with the doc. All helpers here are pure.
 */

export function outermostGroupId(el: BoardElement): string | null {
  const ids = el.groupIds ?? [];
  return ids.length > 0 ? ids[ids.length - 1] : null;
}

/** Whether any element in the set belongs to a group (ungroup eligibility). */
export function hasGroupedElements(elements: BoardElement[]): boolean {
  return elements.some((el) => (el.groupIds?.length ?? 0) > 0);
}

/**
 * Expand picked ids: touching any member of a group picks the whole
 * outermost group; ungrouped elements pass through unchanged.
 */
export function expandGroupSelection(
  elements: BoardElement[],
  ids: Iterable<string>
): string[] {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const groupsToExpand = new Set<string>();
  const out = new Set<string>();
  for (const id of ids) {
    const el = byId.get(id);
    if (!el) continue;
    const gid = outermostGroupId(el);
    if (gid) groupsToExpand.add(gid);
    else out.add(id);
  }
  if (groupsToExpand.size > 0) {
    for (const el of elements) {
      const gid = outermostGroupId(el);
      if (gid !== null && groupsToExpand.has(gid)) out.add(el.id);
    }
  }
  return [...out];
}

/**
 * Fresh group ids for a duplicated/pasted set, so copies form their own
 * groups (originals keep theirs). Nested ids map consistently within the set.
 */
export function remapGroupIds<T extends Pick<BoardElement, "groupIds">>(
  els: T[],
  newId: () => string
): T[] {
  const map = new Map<string, string>();
  return els.map((el) => ({
    ...el,
    groupIds: (el.groupIds ?? []).map((g) => {
      let fresh = map.get(g);
      if (!fresh) {
        fresh = newId();
        map.set(g, fresh);
      }
      return fresh;
    }),
  }));
}
