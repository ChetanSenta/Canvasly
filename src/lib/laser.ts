/**
 * Laser pointer trails (bugfix — the toolbar advertised a laser tool since
 * Phase 2, but nothing was ever implemented). Trails are transient: points
 * live for POINT_LIFETIME_MS and fade away. Nothing is persisted or written
 * to the Yjs doc — only the current laser position travels through y-webrtc
 * awareness alongside the cursor (see collab/room's setLocalCursor).
 */

export interface LaserPoint {
  x: number;
  y: number;
  t: number; // timestamp (ms, performance.now-based)
}

export const POINT_LIFETIME_MS = 700;
const MAX_POINTS_PER_TRAIL = 120;

/** Drop expired points; returns the same array when nothing was pruned. */
export function pruneLaserTrail(trail: LaserPoint[], now: number): LaserPoint[] {
  const cutoff = now - POINT_LIFETIME_MS;
  let i = 0;
  while (i < trail.length && trail[i].t < cutoff) i++;
  return i === 0 ? trail : trail.slice(i);
}

/**
 * Append a point to a trail: prunes expired points, skips sub-pixel
 * duplicates (awareness can echo the same position), caps trail length.
 * Pure — never mutates the input.
 */
export function appendLaserPoint(
  trail: LaserPoint[],
  point: { x: number; y: number },
  now: number
): LaserPoint[] {
  const pruned = pruneLaserTrail(trail, now);
  const last = pruned[pruned.length - 1];
  if (last && Math.abs(last.x - point.x) < 0.5 && Math.abs(last.y - point.y) < 0.5) {
    return pruned;
  }
  const next = [...pruned, { x: point.x, y: point.y, t: now }];
  return next.length > MAX_POINTS_PER_TRAIL
    ? next.slice(next.length - MAX_POINTS_PER_TRAIL)
    : next;
}

/** 1 for a fresh point, fading linearly to 0 at expiry. */
export function laserPointOpacity(point: LaserPoint, now: number): number {
  const age = now - point.t;
  if (age >= POINT_LIFETIME_MS) return 0;
  return 1 - age / POINT_LIFETIME_MS;
}

// ---- Store: local trail + remote trails + React subscriptions ----

type LaserListener = () => void;

let localTrail: LaserPoint[] = [];
let localLaserActive = false;
let localLastPoint: { x: number; y: number } | null = null;
const remoteTrails = new Map<number, LaserPoint[]>();
const listeners = new Set<LaserListener>();

function notify(): void {
  listeners.forEach((cb) => cb());
}

export function subscribeLaser(cb: LaserListener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function beginLocalLaser(): void {
  localLaserActive = true;
}

export function appendLocalLaserPoint(point: { x: number; y: number }): void {
  localLastPoint = point;
  const next = appendLaserPoint(localTrail, point, performance.now());
  if (next !== localTrail) {
    localTrail = next;
    notify();
  }
}

export function endLocalLaser(): void {
  localLaserActive = false;
  localLastPoint = null;
}

/** What to broadcast through awareness: our point while lasering, else null. */
export function getLocalLaserBroadcast(): { x: number; y: number } | null {
  return localLaserActive ? localLastPoint : null;
}

/** A remote peer's latest laser position (null = not lasering; trail fades). */
export function appendRemoteLaserPoint(
  clientId: number,
  point: { x: number; y: number } | null
): void {
  if (!point) return;
  const trail = remoteTrails.get(clientId);
  const next = appendLaserPoint(trail ?? [], point, performance.now());
  if (next !== trail) {
    remoteTrails.set(clientId, next);
    notify();
  }
}

/** All trails with expired points pruned (for rendering). */
export function readLaserTrails(now: number = performance.now()): {
  local: LaserPoint[];
  remote: Map<number, LaserPoint[]>;
} {
  localTrail = pruneLaserTrail(localTrail, now);
  remoteTrails.forEach((trail, id) => {
    const pruned = pruneLaserTrail(trail, now);
    if (pruned.length === 0) remoteTrails.delete(id);
    else if (pruned !== trail) remoteTrails.set(id, pruned);
  });
  return { local: localTrail, remote: new Map(remoteTrails) };
}
