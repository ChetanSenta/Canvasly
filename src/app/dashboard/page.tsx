import { redirect } from "next/navigation";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { RoomStatusPage } from "@/components/rooms/RoomStatusPage";
import { listRoomsForUser } from "@/lib/rooms/service";
import { getSession, userColor } from "@/lib/session";

export const metadata = { title: "My boards | Canvasly", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=%2Fdashboard");

  let rooms: Awaited<ReturnType<typeof listRoomsForUser>> | null = null;
  try {
    rooms = await listRoomsForUser(session.user.id);
  } catch (error) {
    console.error("[dashboard] could not load boards:", error);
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
