import { NextResponse } from "next/server";
import {
  getRouteSession,
  jsonError,
  parseBody,
  sameOriginError,
} from "@/lib/api";
import { roomIdSchema, updateMemberSchema } from "@/lib/rooms/schemas";
import {
  getRoom,
  getRoomMembership,
  removeRoomMember,
  updateMemberRole,
} from "@/lib/rooms/service";
import { canChangeMember, canManageMembers } from "@/lib/rooms/permissions";

async function loadTargetContext(roomIdRaw: string, userId: string, request: Request) {
  const parsed = roomIdSchema.safeParse(roomIdRaw);
  if (!parsed.success) return { error: jsonError(400, "Invalid room ID") } as const;

  const session = await getRouteSession(request);
  if (!session) return { error: jsonError(401, "Sign in to manage members") } as const;

  const room = await getRoom(parsed.data);
  if (!room) return { error: jsonError(404, "Room not found") } as const;

  const actor = await getRoomMembership(room.id, session.user.id);
  if (!actor || !canManageMembers(actor.role)) {
    return { error: jsonError(403, "Only the owner can change members") } as const;
  }

  const target = await getRoomMembership(room.id, userId);
  if (!target) return { error: jsonError(404, "Member not found") } as const;

  return { room, actor, target, session } as const;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ roomId: string; userId: string }> }
) {
  const originError = sameOriginError(request);
  if (originError) return originError;

  const { roomId, userId } = await params;
  const context = await loadTargetContext(roomId, userId, request);
  if ("error" in context) return context.error;

  const body = await parseBody(request, updateMemberSchema);
  if (!body.ok) return body.response;

  if (
    !canChangeMember({
      actorRole: context.actor.role,
      targetRole: context.target.role,
      isSelf: context.target.userId === context.session.user.id,
      nextRole: body.data.role,
    })
  ) {
    return jsonError(400, "That member cannot be changed");
  }

  try {
    await updateMemberRole(context.room.id, context.target.userId, body.data.role);
    return NextResponse.json({ ok: true, role: body.data.role });
  } catch (error) {
    console.error("[api/rooms/:id/members/:userId] update failed:", error);
    return jsonError(503, "Could not update that member");
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ roomId: string; userId: string }> }
) {
  const originError = sameOriginError(request);
  if (originError) return originError;

  const { roomId, userId } = await params;
  const context = await loadTargetContext(roomId, userId, request);
  if ("error" in context) return context.error;

  if (
    !canChangeMember({
      actorRole: context.actor.role,
      targetRole: context.target.role,
      isSelf: context.target.userId === context.session.user.id,
    })
  ) {
    return jsonError(400, "That member cannot be removed");
  }

  try {
    await removeRoomMember(context.room.id, context.target.userId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/rooms/:id/members/:userId] remove failed:", error);
    return jsonError(503, "Could not remove that member");
  }
}
