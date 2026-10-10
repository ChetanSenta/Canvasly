/**
 * y-webrtc signaling protocol (JSON text frames over WebSocket), matching
 * y-webrtc's reference server (bin/server.js):
 *
 *   subscribe   { topics: string[] }  — join topic(s)
 *   unsubscribe { topics: string[] }  — leave topic(s)
 *   publish     { topic, data }       — relayed to every topic subscriber,
 *                                        with `clients` (subscriber count) added
 *   ping        {}                    — answered with { type: "pong" }
 *
 * Pure — no Cloudflare APIs — so it stays unit-testable outside workerd.
 */

export type ClientMessage =
  | { type: "subscribe"; topics?: unknown }
  | { type: "unsubscribe"; topics?: unknown }
  | { type: "publish"; topic?: unknown; data?: unknown }
  | { type: "ping" };

/** Parse one client frame; null for garbage or unknown message types. */
export function parseClientMessage(raw: unknown): ClientMessage | null {
  if (typeof raw !== "string") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const type = (parsed as { type?: unknown }).type;
  if (type !== "subscribe" && type !== "unsubscribe" && type !== "publish" && type !== "ping") {
    return null;
  }
  return parsed as ClientMessage;
}

/** Topic names from a subscribe/unsubscribe message (non-strings dropped). */
export function topicsFrom(msg: ClientMessage): string[] {
  if (msg.type !== "subscribe" && msg.type !== "unsubscribe") return [];
  if (!Array.isArray(msg.topics)) return [];
  return msg.topics.filter((t): t is string => typeof t === "string");
}

/** Apply a subscribe ("add") or unsubscribe ("remove") to a socket's topics. */
export function withTopics(current: string[], next: string[], mode: "add" | "remove"): string[] {
  if (mode === "add") return [...new Set([...current, ...next])];
  const drop = new Set(next);
  return current.filter((t) => !drop.has(t));
}

/** Relay envelope for a publish — `clients` = subscriber count (incl. sender). */
export function publishEnvelope(topic: string, data: unknown, clients: number): string {
  return JSON.stringify({ type: "publish", topic, data, clients });
}

export const PONG = JSON.stringify({ type: "pong" });
