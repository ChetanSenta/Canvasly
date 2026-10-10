import { describe, it, expect } from "vitest";
import {
  parseClientMessage,
  topicsFrom,
  withTopics,
  publishEnvelope,
  PONG,
} from "./protocol";

describe("parseClientMessage", () => {
  it("accepts the four protocol messages", () => {
    expect(parseClientMessage('{"type":"subscribe","topics":["r1"]}')).toEqual({
      type: "subscribe",
      topics: ["r1"],
    });
    expect(parseClientMessage('{"type":"unsubscribe","topics":[]}')).toEqual({
      type: "unsubscribe",
      topics: [],
    });
    expect(parseClientMessage('{"type":"publish","topic":"r1","data":{}}')).toEqual({
      type: "publish",
      topic: "r1",
      data: {},
    });
    expect(parseClientMessage('{"type":"ping"}')).toEqual({ type: "ping" });
  });

  it("rejects garbage", () => {
    expect(parseClientMessage("not json {")).toBeNull();
    expect(parseClientMessage('"a string"')).toBeNull();
    expect(parseClientMessage("null")).toBeNull();
    expect(parseClientMessage("[1,2]")).toBeNull(); // array: no type field
    expect(parseClientMessage('{"type":"announce"}')).toBeNull(); // server-only type
    expect(parseClientMessage('{"nope":1}')).toBeNull();
    expect(parseClientMessage(12345)).toBeNull(); // binary frames aren't JSON text
  });
});

describe("topicsFrom", () => {
  it("keeps only string topic names", () => {
    expect(
      topicsFrom({ type: "subscribe", topics: ["a", 1, null, "b", { x: 1 }] })
    ).toEqual(["a", "b"]);
  });

  it("returns empty for malformed or non-topic messages", () => {
    expect(topicsFrom({ type: "subscribe" })).toEqual([]);
    expect(topicsFrom({ type: "subscribe", topics: "not-an-array" })).toEqual([]);
    expect(topicsFrom({ type: "ping" })).toEqual([]);
    expect(topicsFrom({ type: "publish", topic: "t", data: 1 })).toEqual([]);
  });
});

describe("withTopics", () => {
  it("adds without duplicates", () => {
    expect(withTopics(["a"], ["a", "b", "c"], "add")).toEqual(["a", "b", "c"]);
  });

  it("removes only the requested topics", () => {
    expect(withTopics(["a", "b", "c"], ["b", "zzz"], "remove")).toEqual(["a", "c"]);
    expect(withTopics([], ["a"], "remove")).toEqual([]);
  });
});

describe("publishEnvelope / PONG", () => {
  it("builds the relay envelope the y-webrtc client expects", () => {
    const envelope = JSON.parse(
      publishEnvelope("room-1", { type: "announce", from: "peer-a" }, 3)
    );
    expect(envelope).toEqual({
      type: "publish",
      topic: "room-1",
      data: { type: "announce", from: "peer-a" },
      clients: 3,
    });
  });

  it("replies to ping with pong", () => {
    expect(JSON.parse(PONG)).toEqual({ type: "pong" });
  });
});
