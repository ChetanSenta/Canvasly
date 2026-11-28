import { yElements, ydoc } from "./doc";
import { useRoomStore } from "@/lib/store/roomStore";
import { uniqueBoardElements, type BoardElement } from "@/lib/store/elementStore";
import type { IndexeddbPersistence } from "y-indexeddb";

/**
 * DB snapshot persistence (client side).
 *
 * Yjs/WebRTC remains the live sync layer. This module makes Postgres the
 * source of truth for reloads:
 *   1. wait for IndexedDB to hydrate the local doc,
 *   2. load the DB snapshot and replace the local elements if one exists,
 *   3. otherwise bootstrap the DB from an existing local board,
 *   4. debounce-save changes, and flush on pagehide/unmount/last peer leave.
 *
 * Viewers never write snapshots (the API rejects them too).
 */

const SAVE_DEBOUNCE_MS = 1200;

interface SnapshotPayload {
  exists: boolean;
  state: BoardElement[];
  version: number;
  updatedAt: string | null;
}

interface SnapshotBinding {
  roomId: string;
  canEdit: boolean;
  version: number;
  initialized: boolean;
  disposed: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  observer: (() => void) | null;
  disposers: Array<() => void>;
  inFlight: boolean;
  pending: boolean;
  revision: number;
  savedRevision: number;
}

let binding: SnapshotBinding | null = null;

function readSnapshotElements(): BoardElement[] {
  return uniqueBoardElements(yElements.toArray());
}

function sameElements(a: BoardElement[], b: BoardElement[]): boolean {
  if (a.length !== b.length) return false;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

async function saveSnapshot(b: SnapshotBinding, state: BoardElement[], onPageHide = false): Promise<void> {
  if (!b.canEdit || b.disposed || b.revision === b.savedRevision) return;
  if (b.inFlight) {
    b.pending = true;
    return;
  }
  const body = JSON.stringify({ state });
  if (onPageHide && new Blob([body]).size > 60 * 1024) return;
  const revision = b.revision;
  b.inFlight = true;
  try {
    const response = await fetch(`/api/rooms/${b.roomId}/snapshot`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body,
      keepalive: onPageHide,
    });
    if (response.ok) {
      b.savedRevision = revision;
      const data = (await response.json()) as { version?: number };
      if (typeof data.version === "number") b.version = data.version;
    }
  } catch {
    // Offline/transient failure: the next edit (or flush) retries.
  } finally {
    b.inFlight = false;
    if (b.pending && !b.disposed) {
      b.pending = false;
      scheduleSave(b);
    }
  }
}

function scheduleSave(b: SnapshotBinding): void {
  if (!b.canEdit || !b.initialized || b.disposed) return;
  if (b.timer) clearTimeout(b.timer);
  b.timer = setTimeout(() => {
    b.timer = null;
    void saveSnapshot(b, readSnapshotElements());
  }, SAVE_DEBOUNCE_MS);
}

/** Flush immediately (pagehide, leave room, last collaborator left). */
export function flushSnapshot(onPageHide = false): void {
  const b = binding;
  if (!b || !b.canEdit || !b.initialized || b.disposed) return;
  if (b.timer) {
    clearTimeout(b.timer);
    b.timer = null;
  }
  void saveSnapshot(b, readSnapshotElements(), onPageHide);
}

export function disposeSnapshotPersistence(): void {
  const b = binding;
  if (!b) return;
  binding = null;
  b.disposed = true;
  if (b.timer) clearTimeout(b.timer);
  if (b.observer) yElements.unobserve(b.observer);
  for (const dispose of b.disposers) dispose();
  if (b.canEdit && b.initialized && b.revision !== b.savedRevision) {
    // Build the payload synchronously before the next room swaps the doc.
    const body = JSON.stringify({ state: readSnapshotElements() });
    void fetch(`/api/rooms/${b.roomId}/snapshot`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body,
      keepalive: new Blob([body]).size <= 60 * 1024,
    }).catch(() => undefined);
  }
}

export async function bindSnapshotPersistence(input: {
  roomId: string;
  canEdit: boolean;
  persistence: IndexeddbPersistence | null;
}): Promise<void> {
  disposeSnapshotPersistence();

  const b: SnapshotBinding = {
    roomId: input.roomId,
    canEdit: input.canEdit,
    version: 0,
    initialized: false,
    disposed: false,
    timer: null,
    observer: null,
    disposers: [],
    inFlight: false,
    pending: false,
    revision: 0,
    savedRevision: 0,
  };
  binding = b;

  // Let y-indexeddb hydrate first so the DB decision sees the local board.
  if (input.persistence) {
    try {
      await input.persistence.whenSynced;
    } catch {
      /* ignore — DB fetch below still works */
    }
  }
  if (b.disposed || binding !== b) return;

  let remote: SnapshotPayload | null = null;
  try {
    const response = await fetch(`/api/rooms/${b.roomId}/snapshot`, { cache: "no-store" });
    if (response.ok) remote = (await response.json()) as SnapshotPayload;
  } catch {
    /* offline: keep the local doc and retry saves later */
  }
  if (b.disposed || binding !== b) return;

  if (remote?.exists) {
    const remoteState = Array.isArray(remote.state) ? uniqueBoardElements(remote.state) : [];
    if (!sameElements(readSnapshotElements(), remoteState)) {
      ydoc.transact(() => {
        yElements.delete(0, yElements.length);
        yElements.insert(0, remoteState);
      }, "snapshot-load");
    }
    b.version = remote.version ?? 0;
  } else if (b.canEdit && yElements.length > 0) {
    // Migration path for boards created before the DB existed.
    b.initialized = true;
    b.revision += 1;
    void saveSnapshot(b, readSnapshotElements());
  }

  b.initialized = true;
  const onUpdate = () => {
    b.revision += 1;
    scheduleSave(b);
  };
  yElements.observe(onUpdate);
  b.observer = onUpdate;

  if (typeof window !== "undefined") {
    const onPageHide = () => flushSnapshot(true);
    const onOnline = () => scheduleSave(b);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("online", onOnline);
    b.disposers.push(() => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("online", onOnline);
    });
  }

  // "Last user leaves" (awareness drops to just us) → persist immediately.
  b.disposers.push(
    useRoomStore.subscribe((state, previous) => {
      if (previous.peers.length > 1 && state.peers.length <= 1) flushSnapshot();
    })
  );
}
