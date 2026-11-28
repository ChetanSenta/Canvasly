import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  boardSnapshots,
  roomMembers,
  rooms,
  users,
  type Room,
} from "@/db/schema";
import { generateRoomId } from "@/lib/rooms/id";
import type { RoomRole, RoomVisibility } from "@/lib/rooms/permissions";
import type { BoardElement } from "@/lib/store/elementStore";

export interface RoomListItem {
  id: string;
  name: string;
  ownerId: string;
  visibility: RoomVisibility;
  role: RoomRole;
  createdAt: Date;
  updatedAt: Date;
  lastOpenedAt: Date | null;
  lastEditedAt: Date;
}

export interface RoomMemberView {
  userId: string;
  name: string;
  color: string;
  image: string | null;
  role: RoomRole;
  joinedAt: Date;
}

export async function getRoom(roomId: string): Promise<Room | null> {
  const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId)).limit(1);
  return room ?? null;
}

export async function getRoomMembership(
  roomId: string,
  userId: string
): Promise<RoomMemberView | null> {
  const [row] = await db
    .select({
      userId: users.id,
      name: users.name,
      color: users.color,
      image: users.image,
      role: roomMembers.role,
      joinedAt: roomMembers.joinedAt,
    })
    .from(roomMembers)
    .innerJoin(users, eq(users.id, roomMembers.userId))
    .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.userId, userId)))
    .limit(1);
  return row ? { ...row, role: row.role as RoomRole } : null;
}

export async function listRoomsForUser(userId: string): Promise<RoomListItem[]> {
  const rows = await db
    .select({
      id: rooms.id,
      name: rooms.name,
      ownerId: rooms.ownerId,
      visibility: rooms.visibility,
      createdAt: rooms.createdAt,
      updatedAt: rooms.updatedAt,
      lastOpenedAt: rooms.lastOpenedAt,
      role: roomMembers.role,
      snapshotUpdatedAt: boardSnapshots.updatedAt,
    })
    .from(roomMembers)
    .innerJoin(rooms, eq(rooms.id, roomMembers.roomId))
    .leftJoin(boardSnapshots, eq(boardSnapshots.roomId, rooms.id))
    .where(eq(roomMembers.userId, userId))
    .orderBy(desc(sql`coalesce(${boardSnapshots.updatedAt}, ${rooms.updatedAt})`));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    ownerId: row.ownerId,
    visibility: row.visibility as RoomVisibility,
    role: row.role as RoomRole,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastOpenedAt: row.lastOpenedAt,
    lastEditedAt: row.snapshotUpdatedAt ?? row.updatedAt,
  }));
}

export async function createRoomForUser(input: {
  ownerId: string;
  name?: string;
  visibility: RoomVisibility;
}): Promise<Room> {
  const id = generateRoomId();
  return db.transaction(async (tx) => {
    const [room] = await tx
      .insert(rooms)
      .values({ id, name: input.name ?? `Board ${id.toUpperCase()}`, ownerId: input.ownerId, visibility: input.visibility })
      .returning();
    await tx.insert(roomMembers).values({ roomId: id, userId: input.ownerId, role: "owner" });
    return room;
  });
}

export async function ensureRoomMember(
  roomId: string,
  userId: string,
  role: Exclude<RoomRole, "owner"> = "editor"
): Promise<RoomMemberView> {
  await db
    .insert(roomMembers)
    .values({ roomId, userId, role })
    .onConflictDoNothing({ target: [roomMembers.roomId, roomMembers.userId] });
  const member = await getRoomMembership(roomId, userId);
  if (!member) throw new Error("Failed to add room member");
  return member;
}

export async function recordRoomOpen(roomId: string): Promise<void> {
  await db.update(rooms).set({ lastOpenedAt: new Date() }).where(eq(rooms.id, roomId));
}

export async function listRoomMembers(roomId: string): Promise<RoomMemberView[]> {
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      color: users.color,
      image: users.image,
      role: roomMembers.role,
      joinedAt: roomMembers.joinedAt,
    })
    .from(roomMembers)
    .innerJoin(users, eq(users.id, roomMembers.userId))
    .where(eq(roomMembers.roomId, roomId))
    .orderBy(
      sql`case ${roomMembers.role} when 'owner' then 0 when 'editor' then 1 else 2 end`,
      roomMembers.joinedAt
    );
  return rows.map((row) => ({ ...row, role: row.role as RoomRole }));
}

export async function findUserByEmail(
  email: string
): Promise<{ id: string; name: string; color: string; image: string | null } | null> {
  const [row] = await db
    .select({ id: users.id, name: users.name, color: users.color, image: users.image })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return row ?? null;
}

export async function updateRoom(
  roomId: string,
  patch: { name?: string; visibility?: RoomVisibility }
): Promise<void> {
  await db
    .update(rooms)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(rooms.id, roomId));
}

export async function deleteRoom(roomId: string): Promise<void> {
  await db.delete(rooms).where(eq(rooms.id, roomId));
}

export async function updateMemberRole(
  roomId: string,
  userId: string,
  role: Exclude<RoomRole, "owner">
): Promise<void> {
  await db
    .update(roomMembers)
    .set({ role })
    .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.userId, userId)));
}

export async function removeRoomMember(roomId: string, userId: string): Promise<void> {
  await db
    .delete(roomMembers)
    .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.userId, userId)));
}

export async function getSnapshot(roomId: string) {
  const [row] = await db
    .select()
    .from(boardSnapshots)
    .where(eq(boardSnapshots.roomId, roomId))
    .limit(1);
  return row ?? null;
}

export async function saveSnapshot(input: {
  roomId: string;
  state: BoardElement[];
  userId: string | null;
}) {
  const [row] = await db
    .insert(boardSnapshots)
    .values({
      roomId: input.roomId,
      state: input.state,
      version: 1,
      updatedBy: input.userId,
    })
    .onConflictDoUpdate({
      target: boardSnapshots.roomId,
      set: {
        state: input.state,
        version: sql`${boardSnapshots.version} + 1`,
        updatedAt: new Date(),
        updatedBy: input.userId,
      },
    })
    .returning();

  await db.update(rooms).set({ updatedAt: new Date() }).where(eq(rooms.id, input.roomId));
  return row;
}
