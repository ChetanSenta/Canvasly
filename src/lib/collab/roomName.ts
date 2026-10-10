/**
 * Room-name rules (Phase 9): URL-safe, case-insensitive (normalized to
 * lowercase), because the name is both the share link and the WebRTC room.
 */

const ADJECTIVES = ["brisk", "quiet", "lucky", "sunny", "cosmic", "mellow", "zesty", "nimble"];
const NOUNS = ["otter", "comet", "maple", "falcon", "quartz", "ember", "willow", "pixel"];

const MAX_LENGTH = 40;

/** Normalize user input to a room slug ("My Room!!" → "my-room"). "" if hopeless. */
export function sanitizeRoomName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, MAX_LENGTH);
}

/** Readable random room name, e.g. "brisk-otter-42". */
export function randomRoomName(): string {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${a}-${n}-${Math.floor(Math.random() * 900 + 100)}`;
}
