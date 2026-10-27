import { describe, it, expect } from "vitest";
import { readPresence, type AwarenessSnapshot } from "./presence";

function fakeAwareness(
  clientID: number,
  states: Map<number, unknown>
): AwarenessSnapshot {
  return { clientID, getStates: () => states };
}

describe("readPresence", () => {
  it("projects awareness states into peers, flagging self", () => {
    const states = new Map<number, unknown>([
      [1, { user: { name: "Maple-12", color: "#ef4444", initials: "MA" }, cursor: { x: 5, y: 10 } }],
      [2, { user: { name: "Comet-7", color: "#3b82f6", initials: "CO" }, cursor: null }],
    ]);
    const peers = readPresence(fakeAwareness(2, states));

    expect(peers).toHaveLength(2);
    const self = peers.find((p) => p.isSelf);
    expect(self?.clientId).toBe(2);
    expect(self?.cursor).toBeNull();
    expect(peers.find((p) => p.clientId === 1)?.cursor).toEqual({ x: 5, y: 10 });
    // Self sorts last (presence-bar layout)
    expect(peers[peers.length - 1].isSelf).toBe(true);
  });

  it("skips states without user metadata (stale/half-synced)", () => {
    const states = new Map<number, unknown>([
      [1, { user: { name: "A", color: "#fff", initials: "A" }, cursor: null }],
      [2, {}],
      [3, null],
      [4, { cursor: { x: 0, y: 0 } }], // cursor but no user
    ]);
    expect(readPresence(fakeAwareness(1, states))).toHaveLength(1);
  });

  it("defaults a missing cursor to null", () => {
    const states = new Map<number, unknown>([
      [1, { user: { name: "A", color: "#fff", initials: "A" } }],
    ]);
    expect(readPresence(fakeAwareness(1, states))[0].cursor).toBeNull();
  });

  it("projects laser points and defaults them to null", () => {
    const states = new Map<number, unknown>([
      [1, {
        user: { name: "A", color: "#fff", initials: "A" },
        laser: { points: [{ x: 3, y: 4, t: 10 }], color: "#ef3a2b" },
      }],
      [2, { user: { name: "B", color: "#000", initials: "B" } }],
    ]);
    const peers = readPresence(fakeAwareness(1, states));
    expect(peers.find((p) => p.clientId === 1)?.laser).toEqual({
      points: [{ x: 3, y: 4, t: 10 }],
      color: "#ef3a2b",
    });
    expect(peers.find((p) => p.clientId === 2)?.laser).toBeNull();
  });

  it("returns empty when no one (including self) has announced", () => {
    expect(readPresence(fakeAwareness(1, new Map()))).toEqual([]);
  });
});
