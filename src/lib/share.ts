/** Shareable room URL helpers (used by the room pill, Share button and more-menu). */

export function shareUrl(roomId: string): string {
  if (typeof window === "undefined") return roomId;
  return `${window.location.origin}/r/${roomId}`;
}

/** Copy the invite link; returns true on success (callers toast on failure). */
export async function copyInviteLink(roomId: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(shareUrl(roomId));
    return true;
  } catch {
    return false;
  }
}
