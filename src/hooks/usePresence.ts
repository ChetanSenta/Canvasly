"use client";

import { useRoomStore } from "@/lib/store/roomStore";
import type { PeerPresence } from "@/lib/collab/presence";

/**
 * Live peer list (users + cursors) for the current room. The list is kept
 * fresh by collab/room's awareness listener — this is a plain selector.
 */
export function usePresence(): PeerPresence[] {
  return useRoomStore((s) => s.peers);
}
