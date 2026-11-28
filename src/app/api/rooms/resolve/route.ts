import { NextResponse } from "next/server";
import { z } from "zod";
import {
  clientIp,
  getRouteSession,
  jsonError,
  parseBody,
  rateLimit,
  rateLimitError,
  sameOriginError,
} from "@/lib/api";
import { joinInputSchema } from "@/lib/rooms/schemas";
import { parseRoomJoinInput } from "@/lib/rooms/join";
import { getRoom, getRoomMembership } from "@/lib/rooms/service";

/**
 * Join by room ID/link. Rate-limited per IP and generic about private rooms:
 * the response never reveals whether the user simply lacks an invite.
 */
export async function POST(request: Request) {
  const originError = sameOriginError(request);
  if (originError) return originError;

  const limited = rateLimit(`join:${clientIp(request)}`, 30, 60_000);
  if (!limited.ok) return rateLimitError(limited.retryAfterSeconds);

  const body = await parseBody(request, z.object({ input: joinInputSchema }));
  if (!body.ok) return body.response;

  const parsed = parseRoomJoinInput(body.data.input);
  if (!parsed.ok) {
    return jsonError(400, parsed.error === "empty" ? "Enter a room ID or link" : "Enter a valid room ID or link");
  }

  try {
    const room = await getRoom(parsed.roomId);
    if (!room) return jsonError(404, "Room not found", "room_not_found");

    if (room.visibility === "private") {
      const session = await getRouteSession(request);
      const membership = session
        ? await getRoomMembership(room.id, session.user.id)
        : null;
      if (!membership) return jsonError(403, "This board is private", "room_private");
    }

    return NextResponse.json({
      roomId: room.id,
      name: room.name,
      visibility: room.visibility,
    });
  } catch (error) {
    console.error("[api/rooms/resolve] failed:", error);
    return jsonError(503, "Could not look up the room — database unavailable");
  }
}
