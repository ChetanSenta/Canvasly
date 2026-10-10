import { describe, it, expect } from "vitest";
import { sanitizeRoomName, randomRoomName } from "./roomName";

describe("sanitizeRoomName", () => {
  it("normalizes typical input to a URL-safe slug", () => {
    expect(sanitizeRoomName("  My Room!!  ")).toBe("my-room");
    expect(sanitizeRoomName("Team_Beta/2")).toBe("team_beta-2");
    expect(sanitizeRoomName("brisk-otter-42")).toBe("brisk-otter-42");
  });

  it("collapses separators and trims edges", () => {
    expect(sanitizeRoomName("---hello---world---")).toBe("hello-world");
    expect(sanitizeRoomName("a   b ___ c")).toBe("a-b-___-c"); // underscores are URL-safe
  });

  it("returns empty string for hopeless input", () => {
    expect(sanitizeRoomName("   ")).toBe("");
    expect(sanitizeRoomName("!!!")).toBe("");
    expect(sanitizeRoomName("日本語")).toBe("");
  });

  it("caps length at 40 chars", () => {
    expect(sanitizeRoomName("a".repeat(100))).toHaveLength(40);
  });
});

describe("randomRoomName", () => {
  it("produces adjective-noun-number slugs", () => {
    for (let i = 0; i < 20; i++) {
      expect(randomRoomName()).toMatch(/^[a-z]+-[a-z]+-\d{3}$/);
    }
  });

  it("produces varied names", () => {
    const names = new Set(Array.from({ length: 20 }, () => randomRoomName()));
    expect(names.size).toBeGreaterThan(1);
  });
});
