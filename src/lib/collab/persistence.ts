import { IndexeddbPersistence } from "y-indexeddb";
import { ydoc } from "./doc";

let persistence: IndexeddbPersistence | null = null;

/**
 * Load/save the doc from this browser's IndexedDB (Phase 8). Client-only and
 * idempotent — call once from a mount effect. Later phases (y-webrtc) attach
 * to the same doc; local edits merge with whatever the store already has.
 *
 * Known edge: a clear() issued before `whenSynced` resolves can be undone by
 * the load (the clear deleted nothing yet). The window is a few ms; Phase 9's
 * synced-gating will close it properly.
 */
export function initPersistence(): IndexeddbPersistence | null {
  if (typeof window === "undefined" || persistence) return persistence;
  persistence = new IndexeddbPersistence("live-board", ydoc);
  return persistence;
}
