/**
 * Awareness → UI projection (Phase 9). Pure and DOM-free so it stays
 * unit-testable; the hook in hooks/usePresence subscribes and calls this.
 */

export interface PresenceUser {
  name: string;
  color: string;
  initials: string;
}

export interface PeerPresence {
  clientId: number;
  user: PresenceUser;
  /** World coords of the remote pointer, or null when not hovering. */
  cursor: { x: number; y: number } | null;
  /** Latest laser pointer position while the peer is dragging, else null. */
  laser: { x: number; y: number } | null;
  isSelf: boolean;
}

/** Structural slice of y-protocols Awareness that we read from. */
export interface AwarenessSnapshot {
  clientID: number;
  getStates(): Map<number, unknown>;
}

interface AwarenessState {
  user?: PresenceUser;
  cursor?: { x: number; y: number } | null;
  laser?: { x: number; y: number } | null;
}

/** Peers that announced a user (states without one — e.g. stale — are skipped). */
export function readPresence(awareness: AwarenessSnapshot): PeerPresence[] {
  const out: PeerPresence[] = [];
  awareness.getStates().forEach((raw, clientId) => {
    const state = raw as AwarenessState | null | undefined;
    if (!state?.user) return;
    out.push({
      clientId,
      user: state.user,
      cursor: state.cursor ?? null,
      laser: state.laser ?? null,
      isSelf: clientId === awareness.clientID,
    });
  });
  // Stable order for React keys; self last (matches the presence bar layout).
  out.sort((a, b) => Number(a.isSelf) - Number(b.isSelf) || a.clientId - b.clientId);
  return out;
}
