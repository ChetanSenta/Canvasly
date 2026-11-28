import { isRoomTopic, parseClientMessage, topicsFrom, withTopics, publishEnvelope, PONG } from "./protocol";

/** Per-socket membership, persisted with serializeAttachment (survives hibernation). */
interface SocketAttachment {
  topics?: string[];
  frameCount?: number;
  windowStart?: number;
}

function topicsOf(ws: WebSocket): string[] {
  const attachment = ws.deserializeAttachment() as SocketAttachment | null;
  return Array.isArray(attachment?.topics) ? attachment.topics : [];
}

/**
 * The signaling relay. One global Durable Object instance for the deployment:
 * every y-webrtc peer connects its signaling WebSocket here.
 *
 * Scaling note: a single DO handles all rooms' traffic (fine at this app's
 * scale — messages are tiny JSON relays). If it ever becomes a bottleneck,
 * shard per topic: this class stays as-is for per-connection acceptance, and
 * topic fan-out moves to topic-scoped DOs reached via stubs.
 *
 * Topic membership lives on each socket (serializeAttachment), never in DO
 * memory — so the platform can hibernate/evict this object between messages
 * without losing subscriptions.
 */
export class Signaling {
  constructor(private readonly ctx: DurableObjectState) {}

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("live-board signaling — connect via WebSocket\n", {
        status: 426,
        headers: { "content-type": "text/plain" },
      });
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    const attachment = (ws.deserializeAttachment() as SocketAttachment | null) ?? {};
    const now = Date.now();
    if (now - (attachment.windowStart ?? 0) >= 10_000) {
      attachment.windowStart = now;
      attachment.frameCount = 0;
    }
    attachment.frameCount = (attachment.frameCount ?? 0) + 1;
    if (attachment.frameCount > 120) {
      ws.close(1008, "Signaling rate exceeded");
      return;
    }
    ws.serializeAttachment(attachment);
    const msg = parseClientMessage(typeof message === "string" ? message : null);
    if (!msg) return; // ignore garbage and unknown types (same as reference server)

    switch (msg.type) {
      case "subscribe":
      case "unsubscribe": {
        const mode = msg.type === "subscribe" ? "add" : "remove";
        const next = withTopics(topicsOf(ws), topicsFrom(msg), mode);
        ws.serializeAttachment({ ...attachment, topics: next });
        break;
      }
      case "publish": {
        const topic = msg.topic;
        if (!isRoomTopic(topic) || !topicsOf(ws).includes(topic)) return;
        const receivers = this.ctx
          .getWebSockets()
          .filter((s) => topicsOf(s).includes(topic));
        if (receivers.length === 0) return;
        const envelope = publishEnvelope(topic, msg.data, receivers.length);
        for (const receiver of receivers) {
          try {
            receiver.send(envelope);
          } catch {
            // Socket closed mid-broadcast — membership reads live, next
            // publish simply won't see it.
          }
        }
        break;
      }
      case "ping":
        try {
          ws.send(PONG);
        } catch {
          // gone — nothing to do
        }
        break;
    }
  }

  webSocketError(ws: WebSocket): void {
    ws.close(1011, "signaling error");
  }
}
