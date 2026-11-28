import { describe, expect, it } from "vitest";
import { generateRoomId, isValidRoomId, normalizeRoomId, ROOM_ID_LENGTH } from "./id";

describe("room IDs", () => {
  it("generates 12-char lowercase URL-safe IDs", () => {
    for (let i = 0; i < 200; i++) {
      const id = generateRoomId();
      expect(id).toHaveLength(ROOM_ID_LENGTH);
      expect(id).toMatch(/^[a-z0-9]{12}$/);
      expect(isValidRoomId(id)).toBe(true);
    }
  });

  it("does not collide across a small sample", () => {
    const ids = new Set(Array.from({ length: 500 }, () => generateRoomId()));
    expect(ids.size).toBe(500);
  });

  it("normalizes case and whitespace before validating", () => {
    expect(normalizeRoomId("  ABCDEF123456  ")).toBe("abcdef123456");
    expect(isValidRoomId("  ABCDEF123456  ")).toBe(true);
  });

  it("rejects legacy/readable slugs and malformed IDs", () => {
    expect(isValidRoomId("")).toBe(false);
    expect(isValidRoomId("brisk-otter-42")).toBe(false);
    expect(isValidRoomId("abc")).toBe(false);
    expect(isValidRoomId("abcdef12345")).toBe(false); // 11
    expect(isValidRoomId("abcdef1234567")).toBe(false); // 13
    expect(isValidRoomId("abcdef12345!")).toBe(false);
    expect(isValidRoomId("../../etc/passwd")).toBe(false);
  });
});
