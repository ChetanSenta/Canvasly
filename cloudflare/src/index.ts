import { Signaling } from "./signaling";

export { Signaling };

export interface Env {
  SIGNALING: DurableObjectNamespace;
}

/**
 * y-webrtc signaling relay (Phase 10). WebSocket upgrades go to the single
 * Signaling Durable Object; plain HTTP gets a health-check response.
 *
 * Deploy:  npm run signaling:deploy   (wrangler login first)
 * Local:   npm run signaling:dev      → ws://localhost:8787
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const id = env.SIGNALING.idFromName("global");
      return env.SIGNALING.get(id).fetch(request);
    }
    return new Response("live-board signaling — connect via WebSocket\n", {
      status: 200,
      headers: { "content-type": "text/plain" },
    });
  },
} satisfies ExportedHandler<Env>;
