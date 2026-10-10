# Live Board

A collaborative whiteboard inspired by Excalidraw — real-time collaboration, infinite canvas, hand-drawn style tools. Built with Next.js 16, TypeScript, Konva, roughjs, and Yjs.

## Status

**All planned phases complete (Phase 0–13).** A usable Excalidraw-style whiteboard:

- **Tools**: select, hand, rectangle/diamond/ellipse, line/arrow, pencil, eraser, text, image (file picker, drag-drop, paste), laser pointer
- **Canvas**: infinite pan/zoom (wheel, trackpad pinch, ⌘+/−, touch pinch), dot grid, rotation-aware selection, resize/rotate handles, marquee multi-select, shift-add, **grouping** (⌘G / ⇧⌘G)
- **Style panel**: stroke/fill colors, width, dashed/dotted, edges, sloppiness, opacity, text fonts
- **Collaboration**: Yjs CRDT sync over WebRTC (y-webrtc), live cursors + remote laser trails, presence avatars, per-room ephemeral sessions
- **Persistence**: offline IndexedDB per room, undo/redo history
- **Export/import**: PNG (transparent/white), SVG, JSON board files
- **Polish**: dark mode (system-aware, ⇧⌘D toggle), viewport culling for large boards, touch/mobile input, a11y (menus, tooltips, reduced motion)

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
    canvas/         # Konva stage, rendering, selection, laser
    toolbars/       # Top toolbar, bottom pill, export dialog
    sidebars/       # Tool settings panel
    collaboration/  # Cursors, presence bar
    ui/             # shadcn/ui primitives
  hooks/            # Pointer interaction, keyboard, image decoding
  lib/
    store/          # Zustand stores (ui, elements, theme, room)
    geometry/       # Pure math helpers (tested)
    culling.ts      # Viewport culling (tested)
    groups.ts       # Grouping helpers (tested)
    collab/         # Yjs providers, awareness, room lifecycle
    export/         # PNG/SVG/JSON export & board-file format
cloudflare/         # Signaling Worker + Durable Object
```
