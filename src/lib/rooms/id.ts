import { customAlphabet } from "nanoid";

/**
 * Room IDs are unguessable bearer capabilities in the URL: 12 lowercase
 * base36 characters (~62 bits). They are also the y-webrtc topic.
 */
export const ROOM_ID_LENGTH = 12;
export const ROOM_ID_PATTERN = /^[a-z0-9]{12}$/;

const generate = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", ROOM_ID_LENGTH);

export function generateRoomId(): string {
  return generate();
}

export function normalizeRoomId(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidRoomId(raw: string): boolean {
  return ROOM_ID_PATTERN.test(normalizeRoomId(raw));
}
