# Canvasly signaling relay

The Worker and its Durable Object relay WebRTC signaling. The peers exchange board data directly.

From the repository root, run `npm run signaling:dev` and set `NEXT_PUBLIC_WEBRTC_SIGNALING_URLS=ws://localhost:8787` in `.env.local`. Run `npm run signaling:smoke` to check the relay.

See the [deployment guide](../docs/DEPLOY.md#cloudflare-signaling) for the origin allowlist and WSS setup.
