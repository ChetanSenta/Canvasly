import * as Y from "yjs";
import type { BoardElement } from "@/lib/store/elementStore";

/**
 * Shared Yjs document. State lives here (not in React) so that persistence
 * (y-indexeddb) and networking (y-webrtc) can attach to the same doc without
 * touching the store API.
 *
 * The doc is room-scoped (Phase 9): `enterRoom` swaps it for a fresh doc via
 * `replaceDoc`. Exports are live bindings (`let`) — importers that read
 * `ydoc`/`yElements` at call time always see the current room's doc.
 *
 * Ephemeral rooms: nothing on this doc is ever sent to a server; it only
 * lives on connected peers and each peer's local IndexedDB.
 */
export let ydoc = new Y.Doc();

/** Ordered element list — array order defines z-order (last = front). */
export let yElements = ydoc.getArray<BoardElement>("elements");

/**
 * Swap in a fresh doc for a new room. Callers must re-attach observers,
 * persistence, undo and networking to the new doc (see collab/room.ts).
 */
export function replaceDoc(doc: Y.Doc): void {
  ydoc = doc;
  yElements = doc.getArray<BoardElement>("elements");
}
