import { Signaling } from "./signaling";

export { Signaling };

export interface Env {
  ALLOWED_ORIGINS?: string;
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
      const origins = (env.ALLOWED_ORIGINS ?? "").split(",").map((origin) => origin.trim()).filter(Boolean);
      const origin = request.headers.get("Origin");
      if (origins.length > 0 && (!origin || !origins.includes(origin))) {
        return new Response("Origin is not allowed", { status: 403 });
      }
      const id = env.SIGNALING.idFromName("global");
      return env.SIGNALING.get(id).fetch(request);
    }
    return new Response("live-board signaling — connect via WebSocket\n", {
      status: 200,
      headers: { "content-type": "text/plain" },
    });
  },
} satisfies ExportedHandler<Env>;
