import * as Y from "yjs";
import { WebrtcProvider, type ProviderOptions } from "y-webrtc";
import { replaceDoc, ydoc } from "./doc";
import { resetUndoManager } from "./undo";
import { setPersistenceRoom } from "./persistence";
import { readPresence } from "./presence";
import { attachElementsObserver } from "@/lib/store/elementStore";
import { useRoomStore, type LocalUser, type RoomAccess } from "@/lib/store/roomStore";
import type { IndexeddbPersistence } from "y-indexeddb";

/**
 * Room lifecycle (Phase 9): enterRoom swaps in a fresh Y.Doc, re-binds
 * observers/undo/persistence, and opens a y-webrtc provider scoped to the
 * room name. Rooms are isolated: different names never sync with each other
 * (default public signaling server — replaced by our own in Phase 10).
 *
 * Everything here is client-only; call it from effects.
 */

/** y-webrtc's .d.ts omits destroy() even though the class implements it. */
type ProviderWithDestroy = WebrtcProvider & { destroy(): void };

let provider: WebrtcProvider | null = null;
let currentRoom: string | null = null;
let detachPeers: (() => void) | null = null;

const PALETTE = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6"];
const NAMES = ["Maple", "Comet", "Quartz", "Ember", "Otter", "Willow", "Falcon", "Onyx"];

function randomLocalUser(): LocalUser {
  const name = `${NAMES[Math.floor(Math.random() * NAMES.length)]}-${Math.floor(
    10 + Math.random() * 90
  )}`;
  return {
    name,
    color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    initials: name.slice(0, 2).toUpperCase(),
  };
}

const onStatus = ({ connected }: { connected: boolean }): void => {
  useRoomStore.getState().setStatus(connected ? "live" : "offline");
};

/**
 * Provider options from NEXT_PUBLIC_* env (inlined at build time):
 *  - WEBRTC_SIGNALING_URLS: comma-separated servers; unset → y-webrtc's
 *    public default (our own worker is opt-in, see .env.example / cloudflare/)
 *  - WEBRTC_ROOM_KEY: optional password — encrypts signaling payloads
 *    (offers/answers) relayed through the server; every peer must share it.
 */
function providerOptions(): ProviderOptions {
  const opts: ProviderOptions = {};
  const urls = (process.env.NEXT_PUBLIC_WEBRTC_SIGNALING_URLS ?? "")
    .split(",")
    .map((u) => u.trim())
    .filter((u) => u.length > 0);
  if (urls.length > 0) opts.signaling = urls;
  const password = process.env.NEXT_PUBLIC_WEBRTC_ROOM_KEY?.trim();
  if (password) opts.password = password;
  return opts;
}

/** Join (or switch to) a room. No-op if already connected to it. */
export function enterRoom(
  roomId: string,
  localUser?: LocalUser,
  access: RoomAccess = { role: "editor", isGuest: false }
): IndexeddbPersistence | null {
  if (currentRoom === roomId && provider) return null;
  leaveRoom();

  replaceDoc(new Y.Doc());
  attachElementsObserver();
  resetUndoManager();

  const p = new WebrtcProvider(roomId, ydoc, providerOptions());
  provider = p;
  p.on("status", onStatus);
  // Keep the room store's peer list (avatars + cursors) fresh from awareness.
  const syncPeers = () => useRoomStore.getState().setPeers(readPresence(p.awareness));
  p.awareness.on("change", syncPeers);
  detachPeers = () => p.awareness.off("change", syncPeers);
  const persistence = setPersistenceRoom(roomId);

  currentRoom = roomId;
  const identity = localUser ?? randomLocalUser();
  useRoomStore.getState().beginRoom(roomId, identity, access);
  p.awareness.setLocalState({ user: identity, cursor: null });
  syncPeers();
  return persistence;
}

/** Leave the current room and tear down everything bound to its doc. */
export function leaveRoom(): void {
  if (!currentRoom) return;
  const p = provider;
  provider = null;
  currentRoom = null;
  if (p) {
    detachPeers?.();
    detachPeers = null;
    p.off("status", onStatus);
    (p as ProviderWithDestroy).destroy();
    // Awareness runs a heartbeat interval that destroy() doesn't clear.
    p.awareness.destroy();
  }
  setPersistenceRoom(null);
  useRoomStore.getState().endRoom();
}

/**
 * Broadcast our pointer position (world coords) to peers. No-op outside a
 * room. Pass null when the pointer leaves the canvas.
 */
export function setLocalCursor(world: { x: number; y: number } | null): void {
  const awareness = provider?.awareness;
  if (!awareness) return;
  const state = awareness.getLocalState();
  awareness.setLocalState({
    ...(state ?? {}),
    cursor: world,
  });
}
