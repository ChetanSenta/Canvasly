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
import {
  MAX_SNAPSHOT_BYTES,
  roomIdSchema,
  snapshotSchema,
} from "@/lib/rooms/schemas";
import {
  getRoom,
  getRoomMembership,
  getSnapshot,
  saveSnapshot,
} from "@/lib/rooms/service";
import { canEdit } from "@/lib/rooms/permissions";
import type { BoardElement } from "@/lib/store/elementStore";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const parsed = roomIdSchema.safeParse(roomId);
  if (!parsed.success) return jsonError(400, "Invalid room ID");

  try {
    const room = await getRoom(parsed.data);
    if (!room) return jsonError(404, "Room not found");

    if (room.visibility === "private") {
      const session = await getRouteSession(request);
      const membership = session ? await getRoomMembership(room.id, session.user.id) : null;
      if (!membership) return jsonError(403, "This board is private");
    }

    const snapshot = await getSnapshot(room.id);
    if (!snapshot) {
      return NextResponse.json({ exists: false, state: [], version: 0, updatedAt: null });
    }
    return NextResponse.json({
      exists: true,
      state: snapshot.state,
      version: snapshot.version,
      updatedAt: snapshot.updatedAt,
    });
  } catch (error) {
    console.error("[api/rooms/:id/snapshot] load failed:", error);
    return jsonError(503, "Could not load the board snapshot");
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const originError = sameOriginError(request);
  if (originError) return originError;

  const { roomId } = await params;
  const parsed = roomIdSchema.safeParse(roomId);
  if (!parsed.success) return jsonError(400, "Invalid room ID");

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_SNAPSHOT_BYTES) {
    return jsonError(413, "Board snapshot is too large");
  }

  try {
    const room = await getRoom(parsed.data);
    if (!room) return jsonError(404, "Room not found");

    const session = await getRouteSession(request);
    const membership = session ? await getRoomMembership(room.id, session.user.id) : null;

    if (room.visibility === "private" && !membership) {
      return jsonError(403, "This board is private");
    }
    if (membership && !canEdit(membership.role)) {
      return jsonError(403, "Viewers cannot edit this board");
    }

    const limited = rateLimit(
      `snapshot:${session?.user.id ?? clientIp(request)}`,
      120,
      60_000
    );
    if (!limited.ok) return rateLimitError(limited.retryAfterSeconds);

    const body = await parseBody(request, snapshotSchema, MAX_SNAPSHOT_BYTES);
    if (!body.ok) return body.response;

    const snapshot = await saveSnapshot({
      roomId: room.id,
      state: body.data.state as unknown as BoardElement[],
      userId: session?.user.id ?? null,
    });

    return NextResponse.json({ ok: true, version: snapshot.version, updatedAt: snapshot.updatedAt });
  } catch (error) {
    console.error("[api/rooms/:id/snapshot] save failed:", error);
    return jsonError(503, "Could not save the board snapshot");
  }
}
