import { BoardShell } from "@/components/BoardShell";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  return <BoardShell roomId={decodeURIComponent(roomId)} />;
}
