import { NextResponse } from "next/server";
import {
  getRouteSession,
  jsonError,
  parseBody,
  rateLimit,
  rateLimitError,
  sameOriginError,
} from "@/lib/api";
import { addMemberSchema, roomIdSchema } from "@/lib/rooms/schemas";
import {
  findUserByEmail,
  getRoom,
  getRoomMembership,
  listRoomMembers,
} from "@/lib/rooms/service";
import { canManageMembers } from "@/lib/rooms/permissions";
import { eq, and } from "drizzle-orm";
import { db } from "@/db";
import { roomMembers } from "@/db/schema";

async function loadMemberContext(roomIdRaw: string, request: Request) {
  const parsed = roomIdSchema.safeParse(roomIdRaw);
  if (!parsed.success) return { error: jsonError(400, "Invalid room ID") } as const;

  const session = await getRouteSession(request);
  if (!session) return { error: jsonError(401, "Sign in to manage members") } as const;

  const room = await getRoom(parsed.data);
  if (!room) return { error: jsonError(404, "Room not found") } as const;

  const membership = await getRoomMembership(room.id, session.user.id);
  if (!membership) return { error: jsonError(403, "You are not a member of this board") } as const;

  return { room, session, membership } as const;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const context = await loadMemberContext(roomId, request);
  if ("error" in context) return context.error;

  try {
    const members = await listRoomMembers(context.room.id);
    return NextResponse.json({
      room: {
        id: context.room.id,
        name: context.room.name,
        visibility: context.room.visibility,
        ownerId: context.room.ownerId,
      },
      viewerRole: context.membership.role,
      canManage: canManageMembers(context.membership.role),
      // Emails are deliberately omitted from member responses.
      members: members.map((member) => ({
        userId: member.userId,
        name: member.name,
        color: member.color,
        image: member.image,
        role: member.role,
        joinedAt: member.joinedAt,
      })),
    });
  } catch (error) {
    console.error("[api/rooms/:id/members] list failed:", error);
    return jsonError(503, "Could not load members");
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const originError = sameOriginError(request);
  if (originError) return originError;

  const { roomId } = await params;
  const context = await loadMemberContext(roomId, request);
  if ("error" in context) return context.error;

  if (!canManageMembers(context.membership.role)) {
    return jsonError(403, "Only the owner can invite members");
  }

  const limited = rateLimit(`invite:${context.session.user.id}`, 40, 60_000);
  if (!limited.ok) return rateLimitError(limited.retryAfterSeconds);

  const body = await parseBody(request, addMemberSchema);
  if (!body.ok) return body.response;

  try {
    const user = await findUserByEmail(body.data.email);
    if (!user) {
      return jsonError(404, "No account with that email — ask them to sign up first");
    }
    if (user.id === context.room.ownerId) {
      return jsonError(400, "The owner is already a member");
    }

    const [existing] = await db
      .select({ role: roomMembers.role })
      .from(roomMembers)
      .where(and(eq(roomMembers.roomId, context.room.id), eq(roomMembers.userId, user.id)))
      .limit(1);

    if (existing?.role === "owner") {
      return jsonError(400, "The owner's role cannot be changed");
    }

    await db
      .insert(roomMembers)
      .values({ roomId: context.room.id, userId: user.id, role: body.data.role })
      .onConflictDoUpdate({
        target: [roomMembers.roomId, roomMembers.userId],
        set: { role: body.data.role },
      });

    return NextResponse.json({
      member: { userId: user.id, name: user.name, color: user.color, image: user.image, role: body.data.role },
    });
  } catch (error) {
    console.error("[api/rooms/:id/members] invite failed:", error);
    return jsonError(503, "Could not invite that member");
  }
}
