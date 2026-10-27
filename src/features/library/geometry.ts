/* =====================================================================
   SHAPE + DIAGRAM LIBRARY — section 3: geometry, connectors, binding
   ===================================================================== */
import type { LibElement, Pt, Cap, Dash, Side } from "./types";
import { uid } from "./types";

const center = (e: LibElement): Pt => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 });

export function sidePoint(e: LibElement, s: Side): Pt {
  switch (s) {
    case "t": return { x: e.x + e.w / 2, y: e.y };
    case "b": return { x: e.x + e.w / 2, y: e.y + e.h };
    case "l": return { x: e.x, y: e.y + e.h / 2 };
    default: return { x: e.x + e.w, y: e.y + e.h / 2 };
  }
}

export function autoSides(a: LibElement, b: LibElement): [Side, Side] {
  const ac = center(a), bc = center(b), dx = bc.x - ac.x, dy = bc.y - ac.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? ["r", "l"] : ["l", "r"];
  return dy >= 0 ? ["b", "t"] : ["t", "b"];
}

function routePoints(a: Pt, sa: Side, b: Pt, sb: Side, route: "straight" | "elbow"): Pt[] {
  if (route !== "elbow") return [a, b];
  const ha = sa === "l" || sa === "r", hb = sb === "l" || sb === "r";
  if (ha && hb) { const mx = (a.x + b.x) / 2; return [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b]; }
  if (!ha && !hb) { const my = (a.y + b.y) / 2; return [a, { x: a.x, y: my }, { x: b.x, y: my }, b]; }
  return ha ? [a, { x: b.x, y: a.y }, b] : [a, { x: a.x, y: b.y }, b];
}

export function bbox(pts: Pt[]) {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function makeArrow(points: Pt[], extra: Partial<LibElement> = {}): LibElement {
  return {
    id: uid("ar"), type: "arrow", ...bbox(points), points,
    stroke: "#475569", strokeWidth: 2, dash: "solid", opacity: 1,
    startCap: "none", endCap: "arrow", ...extra,
  };
}

export function connect(
  a: LibElement, b: LibElement,
  o: { sa?: Side; sb?: Side; route?: "straight" | "elbow"; text?: string; dash?: Dash; startCap?: Cap; endCap?: Cap; stroke?: string } = {}
): LibElement {
  const [da, db] = autoSides(a, b);
  const sa = o.sa ?? da, sb = o.sb ?? db, route = o.route ?? "straight";
  const pts = routePoints(sidePoint(a, sa), sa, sidePoint(b, sb), sb, route);
  return makeArrow(pts, {
    startId: a.id, endId: b.id, route, sa, sb, fixed: !!(o.sa || o.sb),
    text: o.text, dash: o.dash ?? "solid", startCap: o.startCap ?? "none",
    endCap: o.endCap ?? "arrow", stroke: o.stroke ?? "#475569",
  });
}

/** Call after shapes move/resize so bound arrows follow them. */
export function rerouteBound(all: LibElement[], movedIds?: Set<string>): LibElement[] {
  const byId = new Map(all.map((e) => [e.id, e]));
  return all.map((e) => {
    if ((e.type !== "arrow" && e.type !== "line") || !e.startId || !e.endId) return e;
    if (movedIds && !movedIds.has(e.startId) && !movedIds.has(e.endId)) return e;
    const a = byId.get(e.startId), b = byId.get(e.endId);
    if (!a || !b) return e;
    const [da, db] = autoSides(a, b);
    const sa = e.fixed && e.sa ? e.sa : da, sb = e.fixed && e.sb ? e.sb : db;
    const pts = routePoints(sidePoint(a, sa), sa, sidePoint(b, sb), sb, e.route ?? "straight");
    return { ...e, ...bbox(pts), points: pts, sa, sb };
  });
}

export const elementsBounds = (els: LibElement[]) => {
  const parts = els.flatMap((e) => (e.points?.length ? e.points : [{ x: e.x, y: e.y }, { x: e.x + e.w, y: e.y + e.h }]));
  return bbox(parts);
};

export const translate = (els: LibElement[], dx: number, dy: number): LibElement[] =>
  els.map((e) => ({
    ...e, x: e.x + dx, y: e.y + dy,
    points: e.points?.map((p) => ({ x: p.x + dx, y: p.y + dy })),
  }));
