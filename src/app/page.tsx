import { Dashboard } from "@/components/dashboard/Dashboard";
import { Landing } from "@/components/dashboard/Landing";
import { RoomStatusPage } from "@/components/rooms/RoomStatusPage";
import { isDatabaseConfigured } from "@/db";
import { listRoomsForUser } from "@/lib/rooms/service";
import { getSession, userColor } from "@/lib/session";

export async function generateMetadata() {
  const session = await getSession();
  return { title: session ? "My boards | Live Board" : "Live Board | Collaborative whiteboard" };
}

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getSession();
  if (!session) return <Landing dbReady={isDatabaseConfigured()} />;

  let rooms: Awaited<ReturnType<typeof listRoomsForUser>> | null = null;
  try {
    rooms = await listRoomsForUser(session.user.id);
  } catch (error) {
    console.error("[home] could not load boards:", error);
  }

  if (!rooms) {
    return <RoomStatusPage kind="setup" signedIn />;
  }

  return (
    <Dashboard
      user={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        color: userColor(session.user),
        image: session.user.image ?? null,
      }}
      rooms={rooms.map((room) => ({
        id: room.id,
        name: room.name,
        role: room.role,
        visibility: room.visibility,
        lastEditedAt: room.lastEditedAt.toISOString(),
      }))}
    />
  );
}
