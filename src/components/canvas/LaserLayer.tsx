"use client";

import { useEffect, useState } from "react";
import { usePresence } from "@/hooks/usePresence";
import { useUIStore } from "@/lib/store/uiStore";
import {
  appendRemoteLaserPoint,
  laserPointOpacity,
  readLaserTrails,
  subscribeLaser,
} from "@/lib/laser";

interface LaserDot {
  x: number;
  y: number;
  opacity: number;
  isHead: boolean;
}

/**
 * Laser pointer trails (bugfix): red dots that follow a dragged pointer and
 * fade out. Overlay only — never eats pointer events. The local trail is fed
 * by CanvasStage's drag; remote trails are fed from awareness via the peer
 * list. All pruning/opacity math happens in the animation loop — render only
 * reads the snapshot state.
 */
export function LaserLayer() {
  const peers = usePresence();
  const zoom = useUIStore((s) => s.viewport.zoom);
  const vpX = useUIStore((s) => s.viewport.x);
  const vpY = useUIStore((s) => s.viewport.y);
  const [trails, setTrails] = useState<LaserDot[][]>([]);

  // Remote peers' latest laser positions (awareness) → their trail buffers.
  useEffect(() => {
    for (const p of peers) {
      if (p.isSelf || !p.laser) continue;
      appendRemoteLaserPoint(p.clientId, p.laser);
    }
  }, [peers]);

  // Self-stopping animation: re-render every frame while any trail has
  // points left; idle (and out of rAF) when everything has faded.
  useEffect(() => {
    let raf = 0;
    let running = false;
    const loop = () => {
      const { local, remote } = readLaserTrails();
      const now = performance.now();
      const all = [local, ...remote.values()];
      const active = all.some((trail) => trail.length > 0);
      setTrails(
        active
          ? all
              .filter((trail) => trail.length > 0)
              .map((trail) =>
                trail.map((pt, pi) => ({
                  x: pt.x,
                  y: pt.y,
                  opacity: laserPointOpacity(pt, now),
                  isHead: pi === trail.length - 1,
                }))
              )
          : []
      );
      if (active) raf = requestAnimationFrame(loop);
      else running = false;
    };
    const start = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(loop);
    };
    const unsubscribe = subscribeLaser(start);
    return () => {
      unsubscribe();
      if (raf) cancelAnimationFrame(raf);
      running = false;
    };
  }, []);

  if (trails.length === 0) return null;

  return (
    <div className="absolute inset-0 z-40 pointer-events-none overflow-hidden">
      {trails.map((trail, ti) =>
        trail.map((dot, pi) => {
          if (dot.opacity <= 0) return null;
          const size = dot.isHead ? 14 : 9;
          return (
            <div
              key={`${ti}:${pi}`}
              className="absolute rounded-full"
              style={{
                left: dot.x * zoom + vpX - size / 2,
                top: dot.y * zoom + vpY - size / 2,
                width: size,
                height: size,
                backgroundColor: dot.isHead ? "#ef4444" : "#f87171",
                opacity: dot.opacity * 0.9,
                boxShadow: dot.isHead ? "0 0 12px 2px rgba(239, 68, 68, 0.55)" : undefined,
              }}
            />
          );
        })
      )}
    </div>
  );
}
