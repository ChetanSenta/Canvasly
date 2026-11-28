import { create } from "zustand";
import type { PeerPresence } from "@/lib/collab/presence";
import { canEdit as roleCanEdit, type RoomRole, type RoomVisibility } from "@/lib/rooms/permissions";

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

export interface RoomAccess {
  role: RoomRole;
  isGuest: boolean;
  roomName?: string;
  visibility?: RoomVisibility;
}

interface RoomState {
  roomId: string | null;
  status: ConnectionStatus;
  version: number;
  localUser: LocalUser | null;
  peers: PeerPresence[];
  role: RoomRole | null;
  isGuest: boolean;
  roomName: string | null;
  visibility: RoomVisibility | null;
  /** Server-derived permission mirror; the API is still authoritative. */
  canEdit: boolean;
  beginRoom(roomId: string, localUser: LocalUser, access?: RoomAccess): void;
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
  role: null,
  isGuest: false,
  roomName: null,
  visibility: null,
  // Default true keeps non-room unit tests and the initial canvas usable.
  canEdit: true,
  beginRoom: (roomId, localUser, access = { role: "editor", isGuest: false }) =>
    set((s) => ({
      roomId,
      localUser,
      role: access.role,
      isGuest: access.isGuest,
      roomName: access.roomName ?? null,
      visibility: access.visibility ?? null,
      canEdit: roleCanEdit(access.role),
      status: "connecting",
      version: s.version + 1,
    })),
  setStatus: (status) => set({ status }),
  setPeers: (peers) => set({ peers }),
  endRoom: () =>
    set((s) => ({
      roomId: null,
      localUser: null,
      role: null,
      isGuest: false,
      roomName: null,
      visibility: null,
      canEdit: true,
      status: "idle",
      peers: [],
      version: s.version + 1,
    })),
}));
