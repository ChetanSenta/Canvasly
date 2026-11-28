/**
 * Room authorization rules. Pure and DB-free so they can be unit tested and
 * shared by server routes and client UI. The server must always re-check these
 * — the client copy only hides controls.
 */

export type RoomRole = "owner" | "editor" | "viewer";
export type RoomVisibility = "public-link" | "private";

export const ROOM_ROLES: RoomRole[] = ["owner", "editor", "viewer"];
export const ROOM_VISIBILITIES: RoomVisibility[] = ["public-link", "private"];

/** Editors and owners may change the board; viewers are read-only. */
export function canEdit(role: RoomRole | null | undefined): boolean {
  return role === "owner" || role === "editor";
}

/** Only owners may rename/delete/change visibility/manage members. */
export function canManageRoom(role: RoomRole | null | undefined): boolean {
  return role === "owner";
}

export function canManageMembers(role: RoomRole | null | undefined): boolean {
  return canManageRoom(role);
}

/**
 * Whether a request may open the room.
 * - public-link: anyone with the ID (signed in or guest)
 * - private: only signed-in members
 */
export function canAccessRoom(input: {
  visibility: RoomVisibility;
  role: RoomRole | null;
  isSignedIn: boolean;
}): boolean {
  if (input.visibility === "public-link") return true;
  return input.isSignedIn && input.role !== null;
}

/** Owners cannot demote/remove themselves; keep one owner per room. */
export function canChangeMember(input: {
  actorRole: RoomRole | null;
  targetRole: RoomRole;
  isSelf: boolean;
  nextRole?: RoomRole;
}): boolean {
  if (!canManageMembers(input.actorRole)) return false;
  if (input.isSelf) return false;
  if (input.targetRole === "owner") return false;
  if (input.nextRole === "owner") return false;
  return true;
}
