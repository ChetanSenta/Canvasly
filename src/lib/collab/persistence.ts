import { IndexeddbPersistence } from "y-indexeddb";
import { ydoc } from "./doc";

let persistence: IndexeddbPersistence | null = null;

/**
 * Bind IndexedDB persistence (Phase 8) to the CURRENT room doc (Phase 9).
 * Storage is keyed per room (`live-board:<roomId>`) so boards never bleed
 * between rooms. Client-only; call AFTER `replaceDoc`.
 *
 * Pass `null` on room exit to detach. Known edge: a clear() issued before
 * `whenSynced` resolves can be undone by the load (the clear deleted nothing
 * yet) — the window is a few ms.
 */
export function setPersistenceRoom(roomId: string | null): IndexeddbPersistence | null {
  if (typeof window === "undefined") return null;
  if (persistence) {
    void persistence.destroy();
    persistence = null;
  }
  if (roomId !== null) {
    persistence = new IndexeddbPersistence(`live-board:${roomId}`, ydoc);
  }
  return persistence;
}
