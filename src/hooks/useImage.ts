"use client";

import { useEffect, useState } from "react";

/**
 * Decode a data-URL image once and share it across every element using it.
 * Returns null while loading (or forever, if the image is broken — the
 * element still exists, is selectable, and renders nothing).
 */

type Entry = { status: "pending" | "loaded" | "failed"; img: HTMLImageElement | null };

const cache = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();

function notify(src: string): void {
  listeners.get(src)?.forEach((cb) => cb());
}

function ensureLoading(src: string): Entry {
  const existing = cache.get(src);
  if (existing) return existing;
  const entry: Entry = { status: "pending", img: null };
  cache.set(src, entry);
  listeners.set(src, new Set());
  const img = new Image();
  img.onload = () => {
    entry.status = "loaded";
    entry.img = img;
    notify(src);
  };
  img.onerror = () => {
    entry.status = "failed";
    notify(src);
  };
  img.src = src;
  return entry;
}

/** The decoded image for a data-URL, or null while loading / if broken. */
export function useImage(src: string | null): HTMLImageElement | null {
  const [, forceRender] = useState(0);

  useEffect(() => {
    if (!src) return;
    ensureLoading(src);
    const cb = () => forceRender((n) => n + 1);
    const set = listeners.get(src);
    set?.add(cb);
    return () => {
      set?.delete(cb);
    };
  }, [src]);

  if (!src) return null;
  const entry = ensureLoading(src);
  return entry.status === "loaded" ? entry.img : null;
}
