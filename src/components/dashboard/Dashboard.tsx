"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  Clock3,
  Globe2,
  Link2,
  Loader2,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { JoinRoomForm } from "@/components/rooms/JoinRoomForm";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserMenu } from "@/components/auth/UserMenu";
import { shareUrl } from "@/lib/share";
import { formatRelativeTime } from "@/lib/format";
import type { BoardUser } from "@/lib/user";
import type { RoomRole, RoomVisibility } from "@/lib/rooms/permissions";

export interface DashboardRoom {
  id: string;
  name: string;
  role: RoomRole;
  visibility: RoomVisibility;
  lastEditedAt: string;
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? "Something went wrong";
  } catch {
    return "Something went wrong";
  }
}

const ROLE_STYLE: Record<RoomRole, string> = {
  owner: "bg-text-strong text-surface",
  editor: "bg-surface-2 text-text",
  viewer: "bg-surface-2 text-text-muted",
};

export function Dashboard({ user, rooms }: { user: BoardUser; rooms: DashboardRoom[] }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [renameTarget, setRenameTarget] = useState<DashboardRoom | null>(null);
  const renameInput = useRef<HTMLInputElement>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DashboardRoom | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [items, setItems] = useState(rooms);

  const createBoard = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      if (response.status === 401) {
        router.push("/sign-in?next=%2F");
        return;
      }
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as { room: { id: string } };
      router.push(`/r/${data.room.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create a board");
      setCreating(false);
    }
  };

  const copyLink = async (roomId: string) => {
    try {
      await navigator.clipboard.writeText(shareUrl(roomId));
      toast.success("Invite link copied");
    } catch {
      toast.error("Clipboard is unavailable");
    }
  };

  const openRename = (room: DashboardRoom) => {
    setRenameTarget(room);
    setRenameValue(room.name);
  };

  const closeRename = (roomId: string) => {
    setRenameTarget(null);
    requestAnimationFrame(() => document.getElementById(`board-options-${roomId}`)?.focus());
  };

  const submitRename = async (event: React.FormEvent) => {
    event.preventDefault();
    if (renaming || !renameTarget || !renameValue.trim()) return;
    setRenaming(true);
    try {
      const response = await fetch(`/api/rooms/${renameTarget.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: renameValue.trim() }),
      });
      if (!response.ok) throw new Error(await readError(response));
      setItems((current) =>
        current.map((room) =>
          room.id === renameTarget.id ? { ...room, name: renameValue.trim() } : room
        )
      );
      closeRename(renameTarget.id);
      toast.success("Board renamed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not rename the board");
    } finally {
      setRenaming(false);
    }
  };

  const submitDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/rooms/${deleteTarget.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      setItems((current) => current.filter((room) => room.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast.success("Board deleted");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the board");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas text-text">
      <header className="sticky top-0 z-toolbar border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-text-strong text-surface"
              aria-label="Canvasly home"
            >
              <span className="text-base font-black">C</span>
            </Link>
            <span className="text-sm font-semibold text-text-strong">Canvasly</span>
          </div>
          <div className="flex items-center gap-2">
            <JoinRoomForm compact className="w-full sm:w-64" />
            <ThemeToggle />
            <UserMenu user={user} isGuest={false} nextPath="/" compact />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-text-strong">My boards</h1>
            <p className="text-sm text-text-muted">
              Boards you own or joined. Open one, share the link, or start something new.
            </p>
          </div>
          <Button onClick={() => void createBoard()} disabled={creating} className="h-10 shrink-0">
            {creating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
            New board
          </Button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-2 text-text-muted">
              <Users className="h-6 w-6" aria-hidden />
            </span>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-text-strong">No boards yet</h2>
              <p className="max-w-sm text-sm text-text-muted">
                Create your first board, or join one with a room ID from a teammate.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button onClick={() => void createBoard()} disabled={creating}>
                <Plus className="h-4 w-4" aria-hidden /> New board
              </Button>
            </div>
            <div className="w-full max-w-sm pt-2">
              <JoinRoomForm />
            </div>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((room) => (
              <li
                key={room.id}
                className="group relative flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm control-motion transition hover:border-border-strong hover:shadow-toolbar focus-within:border-border-strong"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/r/${room.id}`} className="min-w-0 flex-1 space-y-1">
                    <h2 className="break-words text-sm font-semibold text-text-strong group-hover:underline">
                      {room.name}
                    </h2>
                    <p className="flex items-center gap-1.5 text-xs text-text-muted">
                      <Clock3 className="h-3.5 w-3.5" aria-hidden />
                      <time dateTime={room.lastEditedAt}>Edited {formatRelativeTime(room.lastEditedAt)}</time>
                    </p>
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        id={`board-options-${room.id}`}
                        size="icon"
                        className="h-8 w-8 shrink-0 max-md:h-11 max-md:w-11"
                        aria-label={`Options for ${room.name}, edited ${formatRelativeTime(room.lastEditedAt)} (board ${room.id})`}
                      >
                        <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-[180px]" onCloseAutoFocus={(event) => {
                      if (renameInput.current && renameTarget?.id === room.id) {
                        event.preventDefault();
                        renameInput.current.focus();
                      }
                    }}>
                      <DropdownMenuItem asChild>
                        <Link href={`/r/${room.id}`} className="cursor-pointer">
                          Open board
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => void copyLink(room.id)}>
                        <Link2 className="h-4 w-4" aria-hidden />
                        Copy link
                      </DropdownMenuItem>
                      {room.role === "owner" && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => openRename(room)}>
                            <Pencil className="h-4 w-4" aria-hidden />
                            Rename
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => setDeleteTarget(room)}
                            tone="danger"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                            Delete
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {renameTarget?.id === room.id && (
                  <form className="space-y-2" onSubmit={(event) => void submitRename(event)}>
                    <Label htmlFor="rename-board">Board name</Label>
                    <Input id="rename-board" ref={renameInput} value={renameValue} maxLength={80}
                      readOnly={renaming} onChange={(event) => setRenameValue(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape" && !renaming) {
                          event.preventDefault();
                          closeRename(room.id);
                        }
                      }} />
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button type="button" size="sm" variant="outline" disabled={renaming} onClick={() => closeRename(room.id)}>Cancel</Button>
                      <Button type="submit" size="sm" disabled={renaming || !renameValue.trim()}>
                        {renaming && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                        Save name
                      </Button>
                    </div>
                  </form>
                )}

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${ROLE_STYLE[room.role]}`}
                  >
                    {room.role}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-text-muted">
                    {room.visibility === "private" ? (
                      <Lock className="h-3.5 w-3.5" aria-hidden />
                    ) : (
                      <Globe2 className="h-3.5 w-3.5" aria-hidden />
                    )}
                    {room.visibility === "private" ? "Invite only" : "Anyone with link"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{deleteTarget?.name}”?</DialogTitle>
            <DialogDescription>
              This permanently removes the board, its members and its saved drawing. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void submitDelete()}
              disabled={deleting}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              Delete board
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
