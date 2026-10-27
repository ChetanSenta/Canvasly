"use client";

import { useEffect, useRef } from "react";
import { usePresence } from "@/hooks/usePresence";
import { useUIStore } from "@/lib/store/uiStore";
import {
  appendRemoteLaserPoint,
  LASER_COLOR,
  laserPointOpacity,
  readLaserTrails,
  removeRemoteLaserTrail,
  subscribeLaser,
} from "@/lib/laser";

const MAX_WIDTH = 5;
const MIN_WIDTH = 0.8;

function drawTrail(
  ctx: CanvasRenderingContext2D,
  trail: Array<{ x: number; y: number; t: number }>,
  color: string,
  zoom: number,
  vpX: number,
  vpY: number,
  now: number
): void {
  const pts = trail
    .map((p) => ({
      x: p.x * zoom + vpX,
      y: p.y * zoom + vpY,
      o: laserPointOpacity(p, now),
    }))
    .filter((p) => p.o > 0);
  const n = pts.length;
  if (n === 0) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;

  // Single point: draw a glowing dot
  if (n === 1) {
    ctx.globalAlpha = pts[0].o;
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Segment-by-segment: thick + bright at head, thin + faded at tail
  let prev = { x: pts[0].x, y: pts[0].y };
  for (let i = 1; i < n; i++) {
    const cur = pts[i];
    const next = pts[i + 1];
    const mid = next
      ? { x: (cur.x + next.x) / 2, y: (cur.y + next.y) / 2 }
      : { x: cur.x, y: cur.y };

    const t = i / (n - 1); // 0 = tail, 1 = head
    ctx.globalAlpha = cur.o;
    ctx.lineWidth = MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * Math.min(t, cur.o);

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.quadraticCurveTo(cur.x, cur.y, mid.x, mid.y);
    ctx.stroke();

    prev = mid;
  }
  ctx.restore();
}

/** Temporary laser overlay; it never enters elements, history, or export. */
export function LaserLayer() {
  const peers = usePresence();
  const zoom = useUIStore((s) => s.viewport.zoom);
  const vpX = useUIStore((s) => s.viewport.x);
  const vpY = useUIStore((s) => s.viewport.y);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<number | null>(null);
  const activeRef = useRef(false);
  const startRef = useRef<() => void>(() => {});
  const viewportRef = useRef({ zoom, vpX, vpY });
  const lastLaserKeyRef = useRef<Map<number, string>>(new Map());

  // Keep latest viewport in a ref so the draw loop never needs rebuilding
  useEffect(() => {
    viewportRef.current = { zoom, vpX, vpY };
    startRef.current(); // redraw trails after pan/zoom
  }, [zoom, vpX, vpY]);

  // Sync remote peers' laser points (skip duplicates)
  useEffect(() => {
    const lastKeys = lastLaserKeyRef.current;
    const activePeers = new Set<number>();

    for (const peer of peers) {
      if (peer.isSelf) continue;
      activePeers.add(peer.clientId);
      if (!peer.laser) continue;

      const key = JSON.stringify(peer.laser);
      if (lastKeys.get(peer.clientId) === key) continue;
      lastKeys.set(peer.clientId, key);
      appendRemoteLaserPoint(peer.clientId, peer.laser);
    }

    const { remote } = readLaserTrails();
    for (const clientId of remote.keys()) {
      if (!activePeers.has(clientId)) {
        removeRemoteLaserTrail(clientId);
        lastKeys.delete(clientId);
      }
    }
  }, [peers]);

  // Canvas setup + animation loop (runs once)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = canvas?.parentElement;
    if (!canvas || !container) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    const draw = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const now = performance.now();
      const { zoom: z, vpX: x, vpY: y } = viewportRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

      const { local, remote } = readLaserTrails(now);
      drawTrail(ctx, local, LASER_COLOR, z, x, y, now);
      for (const { points, color } of remote.values()) {
        drawTrail(ctx, points, color, z, x, y, now);
      }

      const active =
        local.length > 0 ||
        [...remote.values()].some(({ points }) => points.length > 0);
      if (active) {
        frameRef.current = requestAnimationFrame(draw);
      } else {
        frameRef.current = null;
        activeRef.current = false;
      }
    };

    const start = () => {
      if (activeRef.current) return;
      activeRef.current = true;
      frameRef.current = requestAnimationFrame(draw);
    };
    startRef.current = start;

    const unsubscribe = subscribeLaser(start);
    start();

    return () => {
      unsubscribe();
      observer.disconnect();
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      activeRef.current = false;
      startRef.current = () => {};
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-overlay"
      aria-hidden="true"
    />
  );
}