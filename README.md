# Live Board

A collaborative whiteboard inspired by Excalidraw — real-time collaboration, infinite canvas, hand-drawn style tools. Built with Next.js 16, TypeScript, Konva, roughjs, and Yjs.

## Status

Rebuilt from scratch in phased milestones (see `MIGRATION_PLAN.md`). Currently: **Phase 0 complete** — clean foundation (app shell, design tokens, tooling).

## Tech Stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript** (strict)
- **Konva / react-konva** — canvas rendering
- **roughjs** — hand-drawn style shapes
- **perfect-freehand** — pencil strokes
- **Yjs + y-webrtc + y-indexeddb** — CRDT sync, WebRTC P2P, offline persistence
- **Zustand** — ephemeral UI state (viewport, active tool, selection)
- **Tailwind CSS v4** + **shadcn/ui** — styling & primitives
- **Vitest** — unit tests

## Getting Started

```bash
npm install
npm run dev        # http://localhost:3000
```

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript (strict, no emit; includes `cloudflare/`) |
| `npm test` | Vitest (single run) |
| `npm run test:watch` | Vitest watch mode |
| `npm run signaling:dev` | Local signaling worker (`ws://localhost:8787`) |
| `npm run signaling:deploy` | Deploy signaling worker to Cloudflare |
| `npm run signaling:smoke` | Protocol smoke test (needs `signaling:dev` running) |

## Environment Variables

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_WEBRTC_SIGNALING_URLS` | Comma-separated signaling URLs; falls back to public y-webrtc servers |
| `NEXT_PUBLIC_WEBRTC_ROOM_KEY` | Optional room password |

## Known Limitations (by design)

- **Ephemeral rooms**: no server-side storage. Room state lives on connected peers + local IndexedDB. If the last peer leaves without anyone else having joined, the room's content is gone unless persisted locally.
- WebRTC requires peers to be reachable via the signaling server; strict firewalls may block direct P2P connections.

## Project Structure

```
src/
  app/              # Next.js routes (/, /r/[roomId])
  components/
    canvas/         # Konva stage & rendering
    toolbars/       # Top toolbar, bottom pill, avatars
    sidebars/       # Tool settings panel
    collaboration/  # Cursors, participants (Phase 9)
    ui/             # shadcn/ui primitives
  lib/
    store/          # Zustand stores
    geometry/       # Pure math helpers (tested)
    collab/         # Yjs providers & awareness (Phase 9)
    export/         # PNG/SVG/JSON export (Phase 8)
cloudflare/         # Signaling Worker + Durable Object (Phase 10)
```
