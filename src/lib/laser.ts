/**
 * Transient laser trails. Nothing is persisted or written to the Yjs doc.
 */

export interface LaserPoint {
  x: number;
  y: number;
  t: number; // timestamp (ms, performance.now-based)
}

export const POINT_LIFETIME_MS = 1000;
const MAX_POINTS_PER_TRAIL = 120;
export const LASER_COLOR = "#ef3a2b";

export interface LaserBroadcast {
  points: Array<{ x: number; y: number; t?: number }>;
  color: string;
}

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

export function appendLaserPoints(
  trail: LaserPoint[],
  points: Array<{ x: number; y: number; t?: number }>,
  now: number
): LaserPoint[] {
  let next = trail;
  for (const point of points) next = appendLaserPoint(next, point, now);
  return next;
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
let localBroadcastPoints: Array<{ x: number; y: number; t: number }> = [];
const remoteTrails = new Map<number, LaserPoint[]>();
const remoteColors = new Map<number, string>();
const remoteLastPointTime = new Map<number, number>();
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
  const now = performance.now();
  const next = appendLaserPoint(localTrail, point, now);
  if (next !== localTrail) {
    localTrail = next;
    localBroadcastPoints = [...localBroadcastPoints, { ...point, t: now }].slice(-24);
    notify();
  }
}

export function endLocalLaser(): void {
  localLaserActive = false;
  localLastPoint = null;
  localBroadcastPoints = [];
}

export function clearLocalLaser(): void {
  localTrail = [];
  localLaserActive = false;
  localLastPoint = null;
  localBroadcastPoints = [];
  notify();
}

/** What to broadcast through awareness while lasering, else null. */
export function getLocalLaserBroadcast(): LaserBroadcast | null {
  if (!localLaserActive || !localLastPoint) return null;
  return { points: localBroadcastPoints, color: LASER_COLOR };
}

/** Add a remote batch; timestamps are local reception times for equal fading. */
export function appendRemoteLaserPoint(
  clientId: number,
  broadcast: LaserBroadcast | null
): void {
  if (!broadcast || broadcast.points.length === 0) return;
  const lastTime = remoteLastPointTime.get(clientId) ?? -Infinity;
  const freshPoints = broadcast.points.filter((point) => (point.t ?? Infinity) > lastTime);
  if (freshPoints.length === 0) return;
  const trail = remoteTrails.get(clientId);
  const next = appendLaserPoints(trail ?? [], freshPoints, performance.now());
  if (next !== trail) {
    remoteTrails.set(clientId, next);
    remoteColors.set(clientId, broadcast.color || LASER_COLOR);
    remoteLastPointTime.set(
      clientId,
      Math.max(...freshPoints.map((point) => point.t ?? 0))
    );
    notify();
  }
}

export function removeRemoteLaserTrail(clientId: number): void {
  if (!remoteTrails.delete(clientId)) return;
  remoteColors.delete(clientId);
  remoteLastPointTime.delete(clientId);
  notify();
}

export function clearLaserTrails(): void {
  localTrail = [];
  localLaserActive = false;
  localLastPoint = null;
  localBroadcastPoints = [];
  remoteTrails.clear();
  remoteColors.clear();
  remoteLastPointTime.clear();
  notify();
}

/** All trails with expired points pruned (for rendering). */
export function readLaserTrails(now: number = performance.now()): {
  local: LaserPoint[];
  remote: Map<number, { points: LaserPoint[]; color: string }>;
} {
  localTrail = pruneLaserTrail(localTrail, now);
  remoteTrails.forEach((trail, id) => {
    const pruned = pruneLaserTrail(trail, now);
    if (pruned.length === 0) remoteTrails.delete(id);
    else if (pruned !== trail) remoteTrails.set(id, pruned);
  });
  return {
    local: localTrail,
    remote: new Map(
      [...remoteTrails].map(([id, points]) => [id, { points, color: remoteColors.get(id) ?? LASER_COLOR }])
    ),
  };
}
