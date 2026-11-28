"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, Link2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { shareUrl } from "@/lib/share";
import { identityForeground, initialsForName } from "@/lib/identity";
import type { RoomRole, RoomVisibility } from "@/lib/rooms/permissions";

interface Member {
  userId: string;
  name: string;
  color: string;
  image: string | null;
  role: RoomRole;
}

interface ShareResponse {
  room: { id: string; name: string; visibility: RoomVisibility; ownerId: string };
  viewerRole: RoomRole;
  canManage: boolean;
  members: Member[];
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? "Something went wrong";
  } catch {
    return "Something went wrong";
  }
}

export function ShareDialog({
  roomId,
  open,
  onOpenChange,
}: {
  roomId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [roomName, setRoomName] = useState("");
  const [visibility, setVisibility] = useState<RoomVisibility>("public-link");
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"editor" | "viewer">("editor");
  const [inviting, setInviting] = useState(false);
  const [copied, setCopied] = useState<"link" | "id" | null>(null);
  const copyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copyMessage, setCopyMessage] = useState({ text: "", count: 0 });
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch(`/api/rooms/${roomId}/members`, { cache: "no-store" });
        if (cancelled) return;
        if (response.status === 401) {
          setAuthError("Sign in to manage sharing for this board.");
          return;
        }
        if (!response.ok) {
          setAuthError(await readError(response));
          return;
        }
        const data = (await response.json()) as ShareResponse;
        if (cancelled) return;
        setAuthError(null);
        setMembers(data.members);
        setCanManage(data.canManage);
        setOwnerId(data.room.ownerId);
        setRoomName(data.room.name);
        setVisibility(data.room.visibility);
      } catch {
        if (!cancelled) setAuthError("Could not load sharing settings.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, roomId]);

  useEffect(() => () => {
    if (copyTimeout.current) clearTimeout(copyTimeout.current);
  }, []);

  const copyText = async (text: string, kind: "link" | "id") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setCopyMessage(({ count }) => ({ text: kind === "link" ? "Link copied" : "Room ID copied", count: count + 1 }));
      if (copyTimeout.current) clearTimeout(copyTimeout.current);
      copyTimeout.current = setTimeout(() => setCopied(null), 1500);
    } catch {
      toast.error("Clipboard is unavailable");
    }
  };

  const changeVisibility = async (next: RoomVisibility) => {
    const previous = visibility;
    setVisibility(next);
    setSavingVisibility(true);
    try {
      const response = await fetch(`/api/rooms/${roomId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ visibility: next }),
      });
      if (!response.ok) throw new Error(await readError(response));
      toast.success(next === "private" ? "Board is now invite-only" : "Anyone with the link can edit");
    } catch (error) {
      setVisibility(previous);
      toast.error(error instanceof Error ? error.message : "Could not update sharing");
    } finally {
      setSavingVisibility(false);
    }
  };

  const invite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      const response = await fetch(`/api/rooms/${roomId}/members`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as { member: Member };
      setMembers((current) => {
        const rest = current.filter((member) => member.userId !== data.member.userId);
        return [...rest, data.member];
      });
      setInviteEmail("");
      toast.success(`${data.member.name} can now open this board`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not invite that person");
    } finally {
      setInviting(false);
    }
  };

  const changeRole = async (userId: string, role: RoomRole) => {
    const previous = members;
    setMembers((current) =>
      current.map((member) => (member.userId === userId ? { ...member, role } : member))
    );
    try {
      const response = await fetch(`/api/rooms/${roomId}/members/${userId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!response.ok) throw new Error(await readError(response));
      toast.success("Member role updated");
    } catch (error) {
      setMembers(previous);
      toast.error(error instanceof Error ? error.message : "Could not update that member");
    }
  };

  const removeMember = async (userId: string) => {
    const previous = members;
    setMembers((current) => current.filter((member) => member.userId !== userId));
    try {
      const response = await fetch(`/api/rooms/${roomId}/members/${userId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error(await readError(response));
      toast.success("Member removed");
    } catch (error) {
      setMembers(previous);
      toast.error(error instanceof Error ? error.message : "Could not remove that member");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Share “{roomName || "this board"}”</DialogTitle>
          <DialogDescription>
            {visibility === "private"
              ? "Only invited members can open this board. Invite people by email or share the link after switching access."
              : "Anyone with the link can open the board and draw. Switch to invite-only to restrict access."}
          </DialogDescription>
        </DialogHeader>

        <div role="status" aria-live="polite" className="sr-only">
          {open && copied && <span key={copyMessage.count}>{copyMessage.text}</span>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="share-link">Invite link</Label>
          <div className="flex gap-2">
            <Input id="share-link" readOnly value={shareUrl(roomId)} className="font-mono text-xs" />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Copy invite link"
              onClick={() => void copyText(shareUrl(roomId), "link")}
            >
              {copied === "link" ? <Check aria-hidden="true" className="h-4 w-4" /> : <Link2 aria-hidden="true" className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="share-room-id">Room ID</Label>
          <div className="flex gap-2">
            <Input id="share-room-id" readOnly value={roomId} className="font-mono text-xs" />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Copy room ID"
              onClick={() => void copyText(roomId, "id")}
            >
              {copied === "id" ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {authError ? (
          <p className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs text-text-muted">
            {authError}
          </p>
        ) : loading ? (
          <div role="status" className="flex items-center justify-center py-6 text-text-muted">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span className="sr-only">Loading sharing settings</span>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="share-visibility">Who can open this board?</Label>
              <Select
                value={visibility}
                onValueChange={(value) => void changeVisibility(value as RoomVisibility)}
                disabled={!canManage || savingVisibility}
              >
                <SelectTrigger id="share-visibility">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="public-link">Anyone with the link</SelectItem>
                  <SelectItem value="private">Invited people only</SelectItem>
                </SelectContent>
              </Select>
              {!canManage && (
                <p className="text-xs text-text-muted">Only the owner can change access.</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium">Members</h2>
                <span className="text-xs text-text-muted">{members.length}</span>
              </div>
              <ul className="space-y-1.5">
                {members.map((member) => {
                  const isOwner = member.role === "owner" || member.userId === ownerId;
                  return (
                    <li
                      key={member.userId}
                      className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2 py-1.5"
                    >
                      <Avatar className="h-8 w-8">
                        {member.image ? <AvatarImage src={member.image} alt="" /> : null}
                        <AvatarFallback
                          className="text-[10px] font-semibold text-white"
                          style={{ backgroundColor: member.color, color: identityForeground(member.color) }}
                        >
                          {initialsForName(member.name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1 truncate text-sm text-text-strong">
                        {member.name}
                        {isOwner && <span className="ml-1 text-xs text-text-muted">(owner)</span>}
                      </span>
                      {canManage && !isOwner ? (
                        <>
                          <Label htmlFor={`share-role-${member.userId}`} className="sr-only">Role for {member.name}</Label>
                          <Select
                            value={member.role}
                            onValueChange={(value) => void changeRole(member.userId, value as RoomRole)}
                          >
                            <SelectTrigger
                              className="h-8 w-[110px] text-xs"
                              id={`share-role-${member.userId}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="editor">Editor</SelectItem>
                              <SelectItem value="viewer">Viewer</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-text-muted hover:text-danger"
                            aria-label={`Remove ${member.name}`}
                            onClick={() => void removeMember(member.userId)}
                          >
                            <X aria-hidden="true" className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium capitalize text-text-muted">
                          {member.role}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            {canManage && (
              <form onSubmit={(event) => void invite(event)} className="space-y-2">
                <Label htmlFor="invite-role" className="sr-only">Invite role</Label>
                <Label htmlFor="invite-email">Invite by email</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="invite-email"
                    type="email"
                    autoComplete="off"
                    placeholder="teammate@example.com"
                    value={inviteEmail}
                    onChange={(event) => setInviteEmail(event.target.value)}
                    className="flex-1"
                  />
                  <Select
                    value={inviteRole}
                    onValueChange={(value) => setInviteRole(value as "editor" | "viewer")}
                  >
                    <SelectTrigger id="invite-role" className="w-full sm:w-[110px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="editor">Editor</SelectItem>
                      <SelectItem value="viewer">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button type="submit" disabled={inviting || !inviteEmail.trim()}>
                    {inviting ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <UserPlus aria-hidden="true" className="h-4 w-4" />}
                    Invite
                  </Button>
                </div>
                <p className="text-xs text-text-muted">
                  They need an account first. Viewers can open the board but cannot draw.
                </p>
              </form>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
