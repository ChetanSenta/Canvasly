import { BoardShell } from "@/components/BoardShell";
import { RoomStatusPage } from "@/components/rooms/RoomStatusPage";
import { isDatabaseConfigured } from "@/db";
import { resolveRoomAccess } from "@/lib/rooms/access";
import { isValidRoomId } from "@/lib/rooms/id";
import { getSession, userColor } from "@/lib/session";

export const metadata = { title: "Whiteboard | Live Board", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId: rawRoomId } = await params;

  let roomId = rawRoomId;
  try {
    roomId = decodeURIComponent(rawRoomId);
  } catch {
    return <RoomStatusPage kind="not-found" signedIn={false} />;
  }

  const session = await getSession();

  if (!isValidRoomId(roomId)) {
    return <RoomStatusPage kind="not-found" signedIn={Boolean(session)} roomId={roomId} />;
  }

  if (!isDatabaseConfigured()) {
    return <RoomStatusPage kind="setup" signedIn={Boolean(session)} />;
  }

  let access: Awaited<ReturnType<typeof resolveRoomAccess>> | null = null;
  try {
    access = await resolveRoomAccess(roomId, session?.user ?? null);
  } catch (error) {
    console.error("[room] access check failed:", error);
  }

  if (!access) {
    return <RoomStatusPage kind="setup" signedIn={Boolean(session)} />;
  }
  if (access.kind === "not-found") {
    return <RoomStatusPage kind="not-found" signedIn={Boolean(session)} roomId={roomId} />;
  }
  if (access.kind === "private") {
    return <RoomStatusPage kind="private" signedIn={Boolean(session)} roomId={roomId} />;
  }

  return (
    <BoardShell
      roomId={access.room.id}
      roomName={access.room.name}
      visibility={access.room.visibility as "public-link" | "private"}
      role={access.role}
      isGuest={access.isGuest}
      user={
        session
          ? {
              id: session.user.id,
              name: session.user.name,
              email: session.user.email,
              color: userColor(session.user),
              image: session.user.image ?? null,
            }
          : null
      }
    />
  );
}
