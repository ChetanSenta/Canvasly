import { NextResponse } from "next/server";
import {
  getRouteSession,
  jsonError,
  parseBody,
  sameOriginError,
} from "@/lib/api";
import { roomIdSchema, updateRoomSchema } from "@/lib/rooms/schemas";
import {
  deleteRoom,
  getRoom,
  getRoomMembership,
  updateRoom,
} from "@/lib/rooms/service";
import { canManageRoom } from "@/lib/rooms/permissions";

async function loadOwnerContext(roomIdRaw: string, request: Request) {
  const parsed = roomIdSchema.safeParse(roomIdRaw);
  if (!parsed.success) return { error: jsonError(400, "Invalid room ID") } as const;

  const session = await getRouteSession(request);
  if (!session) return { error: jsonError(401, "Sign in to manage this board") } as const;

  const room = await getRoom(parsed.data);
  if (!room) return { error: jsonError(404, "Room not found") } as const;

  const membership = await getRoomMembership(room.id, session.user.id);
  if (!membership || !canManageRoom(membership.role)) {
    return { error: jsonError(403, "Only the owner can change this board") } as const;
  }

  return { room, userId: session.user.id } as const;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const originError = sameOriginError(request);
  if (originError) return originError;

  const { roomId } = await params;
  const context = await loadOwnerContext(roomId, request);
  if ("error" in context) return context.error;

  const body = await parseBody(request, updateRoomSchema);
  if (!body.ok) return body.response;

  try {
    await updateRoom(context.room.id, body.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/rooms/:id] update failed:", error);
    return jsonError(503, "Could not update the board");
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const originError = sameOriginError(request);
  if (originError) return originError;

  const { roomId } = await params;
  const context = await loadOwnerContext(roomId, request);
  if ("error" in context) return context.error;

  try {
    await deleteRoom(context.room.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/rooms/:id] delete failed:", error);
    return jsonError(503, "Could not delete the board");
  }
}
