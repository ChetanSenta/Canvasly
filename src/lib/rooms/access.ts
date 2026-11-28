import { recordRoomOpen, ensureRoomMember, getRoom, getRoomMembership } from "./service";
import type { Room } from "@/db/schema";
import type { RoomMemberView } from "./service";
import type { RoomRole } from "./permissions";

export type RoomAccessResult =
  | { kind: "not-found" }
  | { kind: "private" }
  | {
      kind: "ok";
      room: Room;
      role: RoomRole;
      isGuest: boolean;
      membership: RoomMemberView | null;
    };

/**
 * Server-side room entry check. Public-link rooms auto-add signed-in visitors
 * as editors (idempotent); private rooms require an existing membership.
 */
export async function resolveRoomAccess(
  roomId: string,
  user: { id: string } | null
): Promise<RoomAccessResult> {
  const room = await getRoom(roomId);
  if (!room) return { kind: "not-found" };

  let membership = user ? await getRoomMembership(room.id, user.id) : null;

  if (user && !membership && room.visibility === "public-link") {
    membership = await ensureRoomMember(room.id, user.id, "editor");
  }

  if (room.visibility === "private" && !membership) {
    return { kind: "private" };
  }

  await recordRoomOpen(room.id);
  return {
    kind: "ok",
    room,
    role: membership?.role ?? "editor",
    isGuest: !user,
    membership,
  };
}
