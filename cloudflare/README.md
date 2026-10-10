# y-webrtc signaling server (Phase 10)

A Cloudflare Worker + Durable Object that replaces y-webrtc's public
signaling server with one you own. It relays JSON `subscribe` /
`unsubscribe` / `publish` / `ping` messages between peers in the same
topic (room) — WebRTC offers/answers/ICE travel through it, the actual
board data stays peer-to-peer.

## Run locally

```sh
npm run signaling:dev        # wrangler dev → ws://localhost:8787
```

Then point the app at it:

```sh
# .env.local
NEXT_PUBLIC_WEBRTC_SIGNALING_URLS=ws://localhost:8787
```

`NEXT_PUBLIC_WEBRTC_SIGNALING_URLS` accepts comma-separated URLs
(y-webrtc fans out to several). Leave it unset to fall back to
y-webrtc's public default server. `NEXT_PUBLIC_WEBRTC_ROOM_KEY` (see
`.env.example`) optionally encrypts the signaling payloads relayed
through the server.

Smoke-test the relay without a browser:

```sh
node cloudflare/smoke.mjs    # expects signaling:dev running
```

## Deploy

```sh
npx wrangler login           # once
npm run signaling:deploy
# → https://live-board-signaling.<account>.workers.dev
NEXT_PUBLIC_WEBRTC_SIGNALING_URLS=wss://live-board-signaling.<account>.workers.dev
```

## Design notes

- **Single global Durable Object** (`Signaling`): all WebSocket upgrades
  route to one instance via `idFromName("global")`.
- **Hibernation-safe membership**: each socket's topic list is stored with
  `serializeAttachment()`, so the platform may evict the DO between
  messages without losing subscriptions. Reads are live
  (`ctx.getWebSockets()`), so closed sockets need no cleanup.
- **Scale path**: if one DO ever becomes a bottleneck, shard fan-out into
  topic-scoped DOs (per-topic classes calling back into per-connection
  stubs). At this app's scale — tiny JSON relays — one instance is plenty.
- Protocol implementation mirrors y-webrtc's reference server
  (`node_modules/y-webrtc/bin/server.js`); `src/protocol.ts` is pure and
  unit-tested (`cloudflare/src/protocol.test.ts`, run by root `npm test`).
