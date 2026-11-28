import { NextResponse } from "next/server";
import {
  clientIp,
  getRouteSession,
  jsonError,
  parseBody,
  rateLimit,
  rateLimitError,
  sameOriginError,
} from "@/lib/api";
import { createRoomForUser } from "@/lib/rooms/service";
import { createRoomSchema } from "@/lib/rooms/schemas";

export async function POST(request: Request) {
  const originError = sameOriginError(request);
  if (originError) return originError;

  const session = await getRouteSession(request);
  if (!session) return jsonError(401, "Sign in to create a board");

  const limited = rateLimit(`create-room:${session.user.id}`, 20, 60_000);
  if (!limited.ok) return rateLimitError(limited.retryAfterSeconds);

  const body = await parseBody(request, createRoomSchema);
  if (!body.ok) return body.response;

  try {
    const room = await createRoomForUser({
      ownerId: session.user.id,
      name: body.data.name,
      visibility: body.data.visibility,
    });
    return NextResponse.json({ room: { id: room.id, name: room.name, visibility: room.visibility } }, { status: 201 });
  } catch (error) {
    console.error("[api/rooms] create failed:", error);
    return jsonError(503, "Could not create the board — database unavailable");
  }
}

export async function GET(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`list-rooms:${ip}`, 60, 60_000);
  if (!limited.ok) return rateLimitError(limited.retryAfterSeconds);
  const session = await getRouteSession(request);
  if (!session) return jsonError(401, "Sign in to list your boards");
  // The dashboard renders this list server-side; this endpoint is a small
  // convenience for clients and intentionally returns no email addresses.
  const { listRoomsForUser } = await import("@/lib/rooms/service");
  const rooms = await listRoomsForUser(session.user.id);
  return NextResponse.json({
    rooms: rooms.map((room) => ({
      id: room.id,
      name: room.name,
      role: room.role,
      visibility: room.visibility,
      lastEditedAt: room.lastEditedAt,
    })),
  });
}
