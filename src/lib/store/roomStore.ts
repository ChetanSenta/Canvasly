import { create } from "zustand";
import type { PeerPresence } from "@/lib/collab/presence";

/**
 * Room/connection UI state (Phase 9). `version` bumps whenever the underlying
 * doc/provider are (re)bound — hooks re-subscribe to awareness on change.
 * `peers` is kept fresh by collab/room's awareness listener.
 */

export type ConnectionStatus = "idle" | "connecting" | "live" | "offline";

export interface LocalUser {
  name: string;
  color: string;
  initials: string;
}

interface RoomState {
  roomId: string | null;
  status: ConnectionStatus;
  version: number;
  localUser: LocalUser | null;
  peers: PeerPresence[];
  beginRoom(roomId: string, localUser: LocalUser): void;
  setStatus(status: ConnectionStatus): void;
  setPeers(peers: PeerPresence[]): void;
  endRoom(): void;
}

export const useRoomStore = create<RoomState>((set) => ({
  roomId: null,
  status: "idle",
  version: 0,
  localUser: null,
  peers: [],
  beginRoom: (roomId, localUser) =>
    set((s) => ({ roomId, localUser, status: "connecting", version: s.version + 1 })),
  setStatus: (status) => set({ status }),
  setPeers: (peers) => set({ peers }),
  endRoom: () =>
    set((s) => ({
      roomId: null,
      localUser: null,
      status: "idle",
      peers: [],
      version: s.version + 1,
    })),
}));
