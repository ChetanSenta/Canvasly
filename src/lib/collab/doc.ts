import * as Y from "yjs";
import type { BoardElement } from "@/lib/store/elementStore";

/**
 * Shared Yjs document. State lives here (not in React) so that later phases
 * can attach persistence (y-indexeddb) and networking (y-webrtc) to the same
 * doc without touching the store API.
 *
 * Ephemeral rooms: nothing on this doc is ever sent to a server; it only
 * lives on connected peers and each peer's local IndexedDB.
 */
export const ydoc = new Y.Doc();

/** Ordered element list — array order defines z-order (last = front). */
export const yElements = ydoc.getArray<BoardElement>("elements");
