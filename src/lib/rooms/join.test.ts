import { describe, expect, it } from "vitest";
import { parseRoomJoinInput } from "./join";

const ID = "a1b2c3d4e5f6";

describe("parseRoomJoinInput", () => {
  it("accepts a raw room ID", () => {
    expect(parseRoomJoinInput(ID)).toEqual({ ok: true, roomId: ID });
    expect(parseRoomJoinInput(`  ${ID.toUpperCase()}  `)).toEqual({ ok: true, roomId: ID });
  });

  it("accepts full and partial board links", () => {
    expect(parseRoomJoinInput(`https://canvasly.example/r/${ID}`)).toEqual({ ok: true, roomId: ID });
    expect(parseRoomJoinInput(`http://localhost:3000/r/${ID}/`)).toEqual({ ok: true, roomId: ID });
    expect(parseRoomJoinInput(`https://canvasly.example/r/${ID}?utm=share#top`)).toEqual({
      ok: true,
      roomId: ID,
    });
    expect(parseRoomJoinInput(`canvasly.example/r/${ID}`)).toEqual({ ok: true, roomId: ID });
    expect(parseRoomJoinInput(`/r/${ID}`)).toEqual({ ok: true, roomId: ID });
    expect(parseRoomJoinInput(`r/${ID}`)).toEqual({ ok: true, roomId: ID });
  });

  it("reports empty input separately from invalid input", () => {
    expect(parseRoomJoinInput("   ")).toEqual({ ok: false, error: "empty" });
  });

  it("rejects legacy slugs, wrong paths, whitespace and traversal", () => {
    expect(parseRoomJoinInput("brisk-otter-42")).toEqual({ ok: false, error: "invalid" });
    expect(parseRoomJoinInput("https://canvasly.example/rooms/a1b2c3d4e5f6")).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(parseRoomJoinInput(`https://canvasly.example/r/${ID} extra`)).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(parseRoomJoinInput("../../etc/passwd")).toEqual({ ok: false, error: "invalid" });
    expect(parseRoomJoinInput("https://canvasly.example/r/short")).toEqual({
      ok: false,
      error: "invalid",
    });
  });
});
