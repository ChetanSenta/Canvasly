# Live Board: Project Explained

## 1. Overview

### What the app does

Live Board is an Excalidraw-style collaborative whiteboard. A user opens a room
such as `/r/brisk-otter-42`, draws on an infinite canvas, and shares the URL
with other users. People in the same room see board changes, cursors, presence
avatars, and laser-pointer trails in real time.

The intended users are students, teams, designers, and anyone who needs a
shared visual workspace without creating an account. The room name is both the
URL identifier and the WebRTC room name.

### Main features

- **Room lobby:** choose a room name or generate a readable random one.
- **Infinite canvas:** pan, zoom, pinch-zoom, and reset the view.
- **Drawing tools:** select, hand, laser pointer, rectangle, diamond, ellipse,
  line, arrow, pencil, eraser, text, image, and library shapes.
- **Hand-drawn rendering:** rectangles, diamonds, ellipses, and library paths
  use Rough.js; pencil strokes use `perfect-freehand`.
- **Selection editing:** click, shift-click, marquee selection, move, resize,
  rotate, grouping, ungrouping, and bound connector rerouting.
- **Tool Settings:** stroke/fill colors, stroke width, dash style, edges,
  sloppiness, opacity, duplicate/delete, and layer ordering.
- **Text editing:** create text, edit it in place, and place labels inside
  shapes and connectors.
- **Images:** insert by file picker, drag/drop, or paste. Images are stored as
  data URLs.
- **Shape and diagram library:** insert predefined flowchart, UML, architecture,
  symbol, and other library shapes.
- **Real-time collaboration:** Yjs CRDT data synchronized through WebRTC;
  y-webrtc uses a signaling server only to introduce peers.
- **Presence:** live/connecting/offline status, user avatars, remote cursors,
  room link copying, and laser trails.
- **Undo/redo:** Yjs `UndoManager` tracks local board transactions.
- **Persistence:** each room has browser IndexedDB persistence through
  `y-indexeddb`.
- **Export/import:** PNG, SVG, and validated JSON board files.
- **Theme and accessibility:** light/dark themes, keyboard shortcuts, ARIA
  labels, focus rings, tooltips, and reduced-motion support.
- **Performance support:** viewport culling hides elements far outside the
  visible world rectangle.

### Tech stack

| Technology | Purpose and likely reason for choosing it |
|---|---|
| Next.js 16 App Router | Provides the application shell, routes, build system, and production server. |
| React 19 | Builds the lobby, toolbar, panels, dialogs, presence UI, and canvas wrapper. |
| TypeScript | Gives the board element, store, collaboration, and worker code explicit types. `tsconfig.json` enables strict mode. |
| Konva / `react-konva` | Renders the interactive stage, native lines/arrows/text, layers, pointer events, and exportable canvas. |
| Rough.js | Produces deterministic hand-drawn outlines for closed and library shapes. |
| `perfect-freehand` | Converts pencil points into a natural filled stroke outline. |
| Yjs | Supplies the shared CRDT document and ordered `Y.Array` of board elements. |
| `y-webrtc` | Sends Yjs document updates peer-to-peer after signaling. |
| `y-indexeddb` | Keeps a room's Yjs document in local browser storage for offline reloads. |
| Zustand | Holds local UI state: active tool, selection, viewport, settings, theme, room status, and undo indicators. |
| Cloudflare Workers + Durable Objects | Optional custom WebSocket signaling relay for y-webrtc. It relays offers/answers/ICE messages but does not store the board. |
| Tailwind CSS v4 | Utility styling and theme-token usage. |
| shadcn/ui and Radix primitives | Accessible dialogs, dropdowns, sliders, toggles, selects, and tooltips. |
| Lucide React | Consistent toolbar and control icons. |
| `nanoid` | Generates element, group, and room-related IDs. |
| Vitest + Testing Library | Unit tests for pure geometry, selection, persistence helpers, actions, collaboration helpers, and protocol behavior. |

## 2. Folder structure

```text
.
├── package.json                 # Scripts and runtime/development dependencies
├── package-lock.json            # Locked npm dependency versions
├── README.md                    # User-facing setup, features, and limitations
├── MIGRATION_PLAN.md             # Historical cleanup and architecture decisions
├── .env.example                 # WebRTC signaling and optional password variables
├── next.config.ts               # Next.js configuration
├── tsconfig.json                # Strict TypeScript and @/* path alias
├── eslint.config.mjs            # ESLint configuration
├── postcss.config.mjs           # Tailwind/PostCSS integration
├── components.json              # shadcn/ui configuration
├── vitest.config.ts             # Vitest, jsdom, and @ alias configuration
├── public/                      # Static assets
├── cloudflare/
│   ├── src/index.ts             # Worker HTTP/WebSocket entry point
│   ├── src/signaling.ts         # Durable Object WebSocket relay
│   ├── src/protocol.ts          # Pure signaling protocol parser/helpers
│   ├── src/*.test.ts            # Worker protocol tests
│   ├── smoke.mjs                # Signaling smoke test client
│   ├── wrangler.toml            # Durable Object binding/deployment config
│   └── README.md                # Local/deployment instructions
└── src/
    ├── app/
    │   ├── layout.tsx           # Global metadata, Inter font, CSS
    │   ├── page.tsx             # Room lobby at /
    │   ├── r/[roomId]/page.tsx  # Dynamic room route
    │   └── globals.css          # Tailwind imports, theme variables, base styles
    ├── components/
    │   ├── BoardShell.tsx       # Room composition and lifecycle binding
    │   ├── canvas/              # Konva stage, selection, text, images, cursors, laser
    │   ├── collaboration/       # Presence status/avatars and invite link
    │   ├── sidebars/             # Tool Settings panel
    │   ├── toolbars/             # Tools, export, zoom/history controls
    │   └── ui/                   # Reusable shadcn/Radix-based primitives
    ├── features/library/         # Shape/diagram registry, UI, adapter, insertion, rendering
    ├── hooks/                    # Pointer selection, keyboard, image, and presence hooks
    └── lib/
        ├── actions.ts            # Selection actions and styling operations
        ├── geometry/             # Coordinate, zoom, and pure geometry helpers
        ├── collab/               # Yjs doc, room, persistence, presence, undo
        ├── export/               # PNG/SVG/JSON export and board-file validation
        ├── store/                # Zustand UI, element, room, and theme stores
        ├── render.ts             # Rough.js, pencil, arrows, and text rendering helpers
        ├── selection.ts          # Bounds, handles, move/resize/rotate math
        ├── hitTest.ts            # Element hit testing
        ├── culling.ts            # Viewport visibility calculations
        ├── groups.ts              # Implicit group expansion and ID remapping
        ├── image.ts               # Image validation, decoding, sizing
        └── laser.ts               # Local/remote laser trail buffers
```

The repository also contains generated `.next`, `node_modules`, and local
`.wrangler` state. Those are build/tool state rather than application source.

## 3. Architecture

### Frontend, backend, and real-time layers

There is no normal application database or Next.js API route. The browser is
the primary application. Each browser owns a Yjs document for the current
room. Yjs changes are synchronized directly between browsers through WebRTC.
The optional Cloudflare worker is only a signaling relay.

```mermaid
flowchart LR
  BrowserA["Browser A<br/>Next.js + React + Konva"] --> YA["Y.Doc A<br/>Y.Array elements"]
  BrowserB["Browser B<br/>Next.js + React + Konva"] --> YB["Y.Doc B<br/>Y.Array elements"]
  YA <-->|Yjs updates over WebRTC| YB
  BrowserA -->|WebSocket signaling| Relay["Cloudflare Worker<br/>Durable Object"]
  BrowserB -->|WebSocket signaling| Relay
  Relay -.->|offers, answers, ICE only| BrowserA
  Relay -.->|offers, answers, ICE only| BrowserB
  YA --> IDBA["IndexedDB<br/>live-board:<roomId>"]
  YB --> IDBB["IndexedDB<br/>live-board:<roomId>"]
```

### Request and data flow

```mermaid
sequenceDiagram
  participant User
  participant Lobby as Next.js lobby
  participant Room as /r/[roomId]
  participant Shell as BoardShell
  participant YDoc as Yjs document
  participant Provider as y-webrtc
  participant Peer as Other peer
  participant IDB as y-indexeddb

  User->>Lobby: Enter room name
  Lobby->>Lobby: sanitizeRoomName()
  Lobby->>Room: router.push(/r/<encoded slug>)
  Room->>Shell: Decode roomId and render BoardShell
  Shell->>YDoc: replaceDoc(new Y.Doc())
  Shell->>Provider: new WebrtcProvider(roomId, ydoc, options)
  Shell->>IDB: Bind live-board:<roomId>
  Provider-->>Peer: Signal discovery through configured relay
  Peer-->>Provider: WebRTC connection and Yjs sync
  User->>Shell: Pointer drag
  Shell->>YDoc: transact(..., "commit" or "transform")
  YDoc-->>Peer: CRDT update
  YDoc-->>Shell: Y.Array observer
  Shell->>Shell: Zustand mirror update
  Shell->>User: Konva/Rough.js redraw
  YDoc->>IDB: Persist local room state
```

## 4. Core flows, step by step

### Opening a room (`/r/<room>`)

1. `src/app/page.tsx` renders the lobby and initializes a random name with
   `randomRoomName()`.
2. Submit calls `sanitizeRoomName()` from
   `src/lib/collab/roomName.ts`. It lowercases the text, keeps URL-safe
   characters, collapses separators, removes leading/trailing separators, and
   caps the result at 40 characters.
3. The lobby navigates to
   `"/r/" + encodeURIComponent(slug)`.
4. `src/app/r/[roomId]/page.tsx` awaits the dynamic route parameters, decodes
   the route value, and renders `BoardShell`.
5. `BoardShell` calls `enterRoom(roomId)` in an effect. `enterRoom()` in
   `src/lib/collab/room.ts` first leaves an old room if necessary.
6. It creates a fresh `Y.Doc`, swaps the live `ydoc`/`yElements` bindings with
   `replaceDoc()`, attaches the element observer, resets undo, creates a
   `WebrtcProvider`, binds awareness, and binds IndexedDB persistence.
7. A random local user name/color/initials is placed in awareness. The room
   store starts in `connecting`; the provider status changes it to `live` or
   `offline`.
8. Visiting the same room name gives users the same y-webrtc topic. There is no
   server-side room record and no account-based access check.

### Drawing a shape

1. `CanvasStage.tsx` receives pointer events from the Konva `Stage`.
2. `handlePointerDown()` converts screen coordinates to world coordinates with
   `screenToWorld()` and reads the current `toolSettings` from `useUIStore`.
3. For rectangle, diamond, and ellipse, it calls `startDraft()` with a new
   draft containing the current stroke, fill, width, dash, opacity,
   sloppiness, edges, and rotation.
4. `handlePointerMove()` updates draft bounds. Negative drag directions are
   normalized to positive width/height. Pencil and line tools update points
   instead.
5. The draft is rendered immediately because `CanvasStage` reads the current
   draft. This gives a live preview while dragging.
6. On pointer up, `commitDraft()` checks `isMeaningful()`, normalizes
   sloppiness, and inserts the element into the Yjs array in a transaction
   with origin `"commit"`.
7. The Yjs observer in `elementStore.ts` mirrors the array into Zustand.
8. `ElementNode` in `CanvasStage.tsx` chooses the renderer. Closed shapes call
   `drawShapeRough()` in `src/lib/render.ts`; lines and arrows use Konva
   nodes; pencil uses `drawPencil()`.
9. The same Yjs transaction is sent to peers through the WebRTC provider.
   Remote peers receive the update, their Yjs observer refreshes their local
   mirror, and their canvas redraws.

### Real-time collaboration

- **Board data:** the shared `Y.Array<BoardElement>` named `"elements"` in
  `src/lib/collab/doc.ts` is the authoritative collaborative model.
- **Local writes:** `elementStore.ts` wraps commits, deletes, transforms,
  and reorder operations in `ydoc.transact()`. Origins are `"commit"`,
  `"delete"`, `"transform"`, and `"reorder"`.
- **Remote reads:** `elementsObserver()` calls `yElements.toArray()` and
  writes the snapshot to Zustand. It also removes deleted IDs from the local
  selection.
- **Conflict handling:** Yjs applies CRDT merging. There is no custom
  last-write-wins or server conflict handler in this project. Concurrent
  array replacements are therefore resolved by Yjs semantics.
- **Signaling payloads:** y-webrtc sends JSON WebSocket messages such as
  `subscribe`, `unsubscribe`, `publish`, and `ping`. The worker adds a
  `clients` count to publish envelopes. The actual Yjs board updates travel
  peer-to-peer after WebRTC is established.
- **Live indicator:** provider `"status"` events call `setStatus("live")` or
  `setStatus("offline")`; `beginRoom()` initially uses `"connecting"`.
  `PresenceBar.tsx` maps these statuses to colored labels.
- **Presence:** `p.awareness.setLocalState()` sends `{ user, cursor, laser }`.
  `readPresence()` converts awareness states to `PeerPresence` objects,
  including `clientId` and `isSelf`.
- **Avatars:** `PresenceBar.tsx` displays at most five awareness users and a
  `+N` overflow badge.
- **Remote cursors:** `LiveCursors.tsx` converts each peer's world cursor
  through the current local viewport.
- **Laser:** `CanvasStage` updates local laser points; `LaserLayer` collects
  remote awareness laser positions and animates fading dots.

The Cloudflare worker in `cloudflare/src/signaling.ts` stores topic membership
on each socket with `serializeAttachment()`. It broadcasts a publish envelope
to sockets whose stored topics include the message topic. It does not inspect
or persist board content.

### Undo/redo and history

`src/lib/collab/undo.ts` creates a Yjs `UndoManager` for the current
`yElements` array. It tracks only the four local origins, so remote changes do
not enter the local user's undo stack. A 500 ms `captureTimeout` merges rapid
same-origin changes, such as a move drag.

`useUndoKeyboard.ts` handles Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, and Ctrl/Cmd+Y.
`ZoomHistoryBar.tsx` reads `canUndo` and `canRedo` from `useUndoStore` and
disables buttons when the corresponding stack is empty. Room changes destroy
the old manager and create a new empty manager.

### Zoom and pan

The UI store keeps `{ x, y, zoom }`. `worldToScreen()` computes
`world * zoom + pan`; `screenToWorld()` performs the inverse.

- The hand tool and spacebar pan by adding pointer movement to `viewport.x/y`.
- The canvas wheel/gesture logic calls `zoomAroundPoint()` so the world point
  under the chosen screen point stays fixed.
- `MIN_ZOOM` is `0.1` and `MAX_ZOOM` is `4`.
- `ZoomHistoryBar` changes zoom in 10 percentage-point steps, resets to 100%,
  and supports modifier-plus/minus/zero keyboard shortcuts.
- Modifier-wheel zoom currently uses the screen center in
  `ZoomHistoryBar`.
- The dotted grid in `CanvasStage` uses pan and zoom to keep the visual grid
  aligned with the world.

### Tool Settings panel

`ToolSettingsPanel.tsx` reads `toolSettings`, `selectedIds`, and elements from
the two Zustand stores.

- With no selection, `effective` is the default tool settings object.
- With a selection, it displays the first selected element's values.
- `setStyle()` updates the defaults and, if there is a selection, calls
  `applyStyleToSelection()` to patch all selected elements in one Yjs
  transaction.
- Stroke and fill are strings. `"transparent"` is represented explicitly.
- Stroke width is one of 1, 2, 4, or 8 in the panel.
- Stroke style is `"solid"`, `"dashed"`, or `"dotted"`.
- Edges are `"straight"` or `"rounded"` and are used for native rectangle
  path selection.
- Sloppiness is shared through `SLOPPINESS_OPTIONS`: Smooth `0`, Natural `1`,
  Rough `2`. `normalizeSloppiness()` rounds/clamps values and defaults
  missing values to Natural.
- Opacity is a number between 0 and 1 in the element model. The UI displays
  it as a percentage and the slider writes the normalized value.
- Layer buttons call `layerAction()` with `"back"`, `"backward"`, `"forward"`,
  or `"front"`. Array order is z-order; the last item is visually frontmost.
- Duplicate calls `duplicateSelection()`, which offsets copies by 10 world
  units and remaps group IDs. Delete calls `deleteSelection()`.
- The panel hides fields that do not apply to image/text selections and hides
  itself for laser, eraser, and image tools.
- It persists visibility in localStorage under
  `live-board:tool-settings-open`, can be toggled from the toolbar or
  Ctrl/Cmd+`.` and auto-opens when a new selection appears.

### Rendering

`CanvasStage.tsx` renders each element in world coordinates. A Konva `Layer`
contains scene-function nodes for Rough.js output and native nodes for simpler
geometry.

- `roughOptions()` in `src/lib/render.ts` maps stroke, stroke width, dash,
  fill, and sloppiness to Rough.js options. Transparent fill becomes
  `undefined`; other fills use `fillStyle: "solid"`. The element's
  sloppiness still controls outline roughness.
- A deterministic seed is derived from the element ID, so rerenders do not
  make the outline flicker.
- Rectangle, diamond, and ellipse use `drawShapeRough()`. Rounded rectangles
  use `roundedRectPath()`.
- Library shapes use an SVG-path registry in `features/library/shapes.ts` and
  `drawShapePathRough()`.
- Pencil points are converted by `getStroke()` from `perfect-freehand`.
- Plain lines/arrows are native Konva nodes. Special library arrows use a
  custom scene function with caps, elbow routes, and labels.
- Text uses Konva `Text`; `measureText()` keeps editor and renderer dimensions
  aligned.
- SVG export reuses Rough.js SVG generation and `roughOptions()`.
- PNG export temporarily fits the Konva stage to content, reveals culled nodes,
  captures it, and restores the original viewport.
- Library standalone rendering in `features/library/render.ts` uses ordinary
  canvas fill/stroke operations for previews and helper shapes.

### Persistence

| Location | What is stored | What happens on refresh |
|---|---|---|
| Yjs memory (`ydoc`) | Current room's collaborative elements | Recreated when the room is entered |
| Browser IndexedDB | Yjs room document under `live-board:<roomId>` | Loaded for the same browser and room |
| WebRTC peers | Live updates only | Lost when peers disconnect; they reconnect through signaling |
| Zustand memory | Selection, draft, viewport, active tool, settings, room UI | Reset on page reload |
| localStorage | Tool Settings open/closed state and theme choice | Restored on reload |
| Board JSON export | Explicit user-exported board file | Exists only if the user downloads and keeps it |

The room is intentionally ephemeral on the server. If the last peer leaves and
a different browser has never stored the room locally, there is no central
database to recover the board from.

## 5. Data models

### `BoardElement`

`BoardElement` is declared in `src/lib/store/elementStore.ts`. Every element
has these core fields:

| Field | Meaning |
|---|---|
| `id` | Unique element ID. New IDs normally come from `nanoid(10)`. |
| `type` | `rectangle`, `diamond`, `ellipse`, `line`, `arrow`, `pencil`, `text`, `image`, or library `shape`. |
| `x`, `y` | World-coordinate position or offset. |
| `width`, `height` | Bounding dimensions in world units. |
| `points` | Flat `[x1,y1,x2,y2,...]` for lines, arrows, and pencil; `null` for box/text/image shapes. |
| `stroke` | Stroke or text color. |
| `strokeWidth` | Stroke thickness. |
| `strokeStyle` | `solid`, `dashed`, or `dotted`. |
| `fill` | Fill color or `"transparent"`. |
| `opacity` | Number from 0 to 1. |
| `sloppiness` | `0`, `1`, or `2`: Smooth, Natural, Rough. |
| `edges` | `straight` or `rounded`. |
| `rotation` | Degrees around the element's rectangle center. |
| `groupIds` | Optional implicit group IDs, outermost group last. |
| `text` | Text element content or a shape/connector label. |
| `fontSize`, `fontFamily` | Text styling and measurement values. |
| `shapeId` | Registry ID for a library shape. |
| `labelColor`, `labelAlign`, `labelValign`, `labelLineHeight` | Library shape label styling. |
| `startId`, `endId` | IDs of shapes to which a connector is bound. |
| `startCap`, `endCap` | Connector cap types: none, arrow, triangle, dot, bar, crow. |
| `route` | Connector route: straight or elbow. |
| `sa`, `sb` | Bound connector sides: top, right, bottom, left. |
| `fixed` | Optional connector routing flag. |
| `src` | Image data URL for image elements. |

`elementStore.ts` normalizes sloppiness when committing or adding elements.
`boardFile.ts` performs additional import validation and defaults invalid data.

### Room and user models

`RoomState` in `src/lib/store/roomStore.ts` contains:

```ts
{
  roomId: string | null,
  status: "idle" | "connecting" | "live" | "offline",
  version: number,
  localUser: { name: string, color: string, initials: string } | null,
  peers: PeerPresence[]
}
```

Presence state in `src/lib/collab/presence.ts` contains:

```ts
{
  user: { name, color, initials },
  cursor: { x, y } | null,
  laser: { x, y } | null
}
```

The derived `PeerPresence` adds `clientId` and `isSelf`.

### App/UI state

`UIState` in `src/lib/store/uiStore.ts` contains:

```ts
{
  activeTool: ToolType,
  toolSettings: ToolSettings,
  selectedIds: string[],
  viewport: { x: number, y: number, zoom: number },
  libraryShape: string | null,
  libraryPanel: { open: boolean, tab: "shapes" | "diagrams" | "components" },
  toolSettingsOpen: boolean
}
```

`ToolSettings` contains stroke/fill, stroke width/style, edges, sloppiness,
opacity, and text settings (`fontFamily`, `fontSize`, alignment, bold,
italic, underline, strike). The current canvas renderer visibly uses the
primary fields; some text decoration settings are present in the model but are
not visibly applied by the main `Konva.Text` branch.

## 6. State management

### Zustand stores

- **`useUIStore` (`src/lib/store/uiStore.ts`):** active tool, defaults,
  selected IDs, viewport, library panel, and Tool Settings visibility.
  Components read it with selectors; pointer handlers and toolbar actions
  write it.
- **`useElementStore` (`src/lib/store/elementStore.ts`):** a React-friendly
  mirror of `yElements` plus the current draft. It exposes draft lifecycle,
  add/delete/update/reorder operations. Writes go to Yjs, not directly to an
  independent React array.
- **`useRoomStore` (`src/lib/store/roomStore.ts`):** room ID, connection
  status, local user, and derived peers. `room.ts` writes it; `PresenceBar`,
  `usePresence`, and overlays read it.
- **`useThemeStore` (`src/lib/store/themeStore.ts`):** light/dark theme.
  It reads system preference and localStorage, then toggles the `.dark` class
  on `<html>`.
- **`useUndoStore` (`src/lib/collab/undo.ts`):** `canUndo` and `canRedo`.
  Yjs UndoManager events update it; the zoom/history bar reads it.

### Non-Zustand state

- **Yjs document:** authoritative collaborative board state.
- **React local state:** drafts for marquee/context menus, dimensions, panning,
  text editing, erase sets, library previews, and cursor throttling.
- **Refs:** pointer-drag snapshots, active text ID, stage reference,
  throttling timers, and erase/draw flags.
- **Awareness:** ephemeral collaboration metadata, not board state.

The important design split is that UI state is local to a browser while
elements are shared through Yjs. `attachElementsObserver()` keeps those layers
connected.

## 7. Key files deep dive

1. **`src/components/BoardShell.tsx`**
   - Composes the room UI.
   - Calls `enterRoom()` and `leaveRoom()`.
   - Mounts `CanvasStage`, toolbars, presence, panel, library, cursors, and laser.

2. **`src/components/canvas/CanvasStage.tsx`**
   - Owns the Konva stage and most pointer behavior.
   - Converts screen/world coordinates, creates drafts, handles pan/zoom,
     image paste, text editing, library drawing, and erasing.
   - Maps `BoardElement` variants to rendering nodes.

3. **`src/lib/store/elementStore.ts`**
   - Defines `BoardElement`.
   - Mirrors the Yjs array into Zustand.
   - Provides atomic add, update, delete, reorder, draft, and clear operations.

4. **`src/lib/collab/room.ts`**
   - The room lifecycle boundary.
   - Creates providers and fresh documents, binds awareness and persistence,
     and cleans everything up on room changes.

5. **`src/lib/collab/doc.ts`**
   - Holds the current `Y.Doc` and `Y.Array<BoardElement>`.
   - `replaceDoc()` enables room isolation.

6. **`src/lib/render.ts`**
   - Central renderer helpers.
   - Contains Rough.js options, deterministic seeds, closed-shape rendering,
     pencil outlines, library paths, arrow caps, and text measurement.

7. **`src/lib/store/uiStore.ts`**
   - Defines tool types and default Tool Settings.
   - Contains sloppiness mapping/normalization, selection, viewport, library,
     and panel visibility actions.

8. **`src/lib/actions.ts`**
   - Shared selection commands used by keyboard, context menu, toolbar, and
     Tool Settings.
   - Includes copy/paste/duplicate/delete, grouping, layer ordering, and
     `applyStyleToSelection()`.

9. **`src/components/sidebars/ToolSettingsPanel.tsx`**
   - Reads selected element values or defaults.
   - Applies live style patches, auto-opens on selection, and exposes duplicate,
     delete, close, and layer controls.

10. **`src/lib/export/export.ts`**
    - Registers the Konva stage.
    - Exports viewport-independent PNG, Rough.js SVG, and JSON board files.
    - Temporarily reveals culled nodes during PNG export.

Supporting files that frequently interact with these are
`src/hooks/useSelectInteraction.ts` for selection transforms,
`src/lib/collab/undo.ts` for history, `src/features/library/adapter.ts` for
library-to-board conversion, and `cloudflare/src/signaling.ts` for optional
signaling.

## 8. How to run and build

### Requirements

The repository needs Node.js/npm compatible with the installed Next.js,
React, TypeScript, and Wrangler versions. The exact Node version is not pinned
in the inspected repository, so use a current supported Node LTS version.

### Install and run

```bash
npm install
npm run dev
```

The Next.js app runs at `http://localhost:3000`. Open `/` for the lobby and
then choose a room. The room route is `/r/<roomId>`.

### Validation commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

`npm run typecheck` checks the main app and then
`cloudflare/tsconfig.json`. `npm test` runs Vitest with jsdom.

### Environment variables

Copy `.env.example` to `.env.local` when using custom signaling:

```env
NEXT_PUBLIC_WEBRTC_SIGNALING_URLS=ws://localhost:8787
NEXT_PUBLIC_WEBRTC_ROOM_KEY=
```

- `NEXT_PUBLIC_WEBRTC_SIGNALING_URLS` is a comma-separated list. If unset,
  `room.ts` leaves the provider on y-webrtc's public default signaling
  configuration.
- `NEXT_PUBLIC_WEBRTC_ROOM_KEY` is optional. y-webrtc uses it to encrypt
  signaling payloads; every peer must use the same key.

### Optional custom signaling worker

In one terminal:

```bash
npm run signaling:dev
```

The Wrangler worker normally listens at `ws://localhost:8787`. In another
terminal, set the signaling URL and run Next.js. Deploy with:

```bash
npx wrangler login
npm run signaling:deploy
```

The worker has one globally named Durable Object (`Signaling`) and therefore
is a small relay, not a board database.

## 9. Quality review

### Known bugs or incomplete features

- **No server-side authorization:** room access is based on possession of a
  room name. `room.ts` and the worker do not authenticate users or restrict
  topic subscriptions.
- **Ephemeral server model:** `doc.ts` and `persistence.ts` confirm that the
  server never stores the board. Losing all local IndexedDB copies and peers
  loses the room.
- **Text decoration fields appear incomplete:** `ToolSettings` includes
  `bold`, `italic`, `underline`, and `strike`, but the `Konva.Text` branch in
  `CanvasStage.tsx` does not pass corresponding font/style/decoration props.
- **Text selection display is first-element based:** `ToolSettingsPanel.tsx`
  uses the first selected element for most effective values. Sloppiness has
  explicit mixed handling, but other mixed styles can display one element's
  value rather than a mixed state.
- **Library drop parsing is not guarded:** `useLibraryDrop()` calls
  `JSON.parse(raw)` without a local try/catch. A malformed drag payload could
  throw in the browser event handler.
- **Clipboard failure is intentionally silent:** `PresenceBar.copyLink()`
  ignores clipboard permission errors, giving no visible error notification.
- **Image insertion errors are silent:** `CanvasStage` and `image.ts` return
  without a user-facing message for an invalid or undecodable image.
- **Custom signaling has no CORS/Origin policy:** WebSocket upgrades are
  accepted by `cloudflare/src/signaling.ts`; the protocol parser validates
  message shape only, not origin or authorization.
- **Global Durable Object scaling limit:** `wrangler.toml` binds one global
  `Signaling` object. The worker comments acknowledge that all room traffic
  shares it.
- **Large image memory pressure:** images are encoded as data URLs inside Yjs
  (`src/lib/image.ts`), which increases document size, IndexedDB usage, and
  peer synchronization cost even though dimensions are capped.
- **Repeated array replacement:** `updateElements()` deletes and reinserts
  elements in the Y.Array for patches. Large selections or frequent drag
  updates can create considerable CRDT traffic.
- **Viewport culling is conservative:** `CULL_PAD = 1500` world units avoids
  popping but means many off-screen elements remain rendered.
- **Some accessibility consistency gaps:** several toolbar buttons have ARIA
  labels, but not every interactive element visibly has the same explicit
  focus/keyboard treatment.

### Security issues and risks

1. **Room names are bearer capabilities.** They are readable, guessable
   slugs. Anyone who knows or guesses one can join the corresponding
   y-webrtc room.
2. **Signaling is a relay without authorization.** The worker accepts valid
   subscribe/publish messages and does not verify that a publisher is allowed
   to publish to a topic.
3. **No origin allowlist is enforced.** A deployed signaling endpoint can be
   used by arbitrary WebSocket clients unless infrastructure rules are added.
4. **Data URLs are peer-synchronized.** An attacker with room access can send
   very large or numerous images. `boardFile.ts` validates imported images,
   but live Yjs updates do not pass through the same full import sanitizer.
5. **User/presence fields are peer-provided.** `readPresence()` structurally
   reads awareness data; it does not enforce name length, color format, or
   content safety. React text rendering prevents normal HTML injection here,
   but resource and UI-abuse limits are absent.

### Code smells and maintainability concerns

- `MIGRATION_PLAN.md` describes older generations that have already been
  removed; it is useful history but not the current architecture.
- The project has both `BottomPill.tsx` and the newer `ZoomHistoryBar.tsx`;
  the shell uses `ZoomHistoryBar`, so the older component may be legacy.
- Some feature-library code uses compact one-line declarations, making review
  harder than the more explicit core store code.
- Styling is mostly inline Tailwind strings in large components such as
  `ToolSettingsPanel.tsx` and `TopToolbar.tsx`, which can make visual changes
  harder to test.
- The Yjs document and global provider variables are module-level singletons.
  They are correct for one active room, but make multi-room simultaneous
  rendering impossible without a larger refactor.

### Top 10 improvements ranked by impact

1. **Add room authentication or unguessable signed room tokens.** This is the
   highest-impact security improvement.
2. **Add worker origin/rate/payload controls.** Restrict WebSocket origins,
   validate topics, cap message sizes, and rate-limit publish traffic.
3. **Move images to object storage or compress them before synchronization.**
   Keep only a safe URL/asset ID in Yjs.
4. **Add explicit mixed-value UI for every style field.** Avoid misleading
   first-element values when multiple elements differ.
5. **Add end-to-end collaboration tests.** Current tests cover pure helpers and
   protocol logic, but not two connected providers editing the same room.
6. **Throttle or batch transform transactions.** A drag currently repeatedly
   replaces Y.Array entries; batching would reduce CRDT/network pressure.
7. **Implement text formatting fields or remove unused settings.** This avoids
   a mismatch between UI state and actual output.
8. **Add user-visible error notifications.** Surface clipboard, image decode,
   import, and signaling failures instead of silently returning.
9. **Add schema/version validation to live Yjs data.** The JSON importer is
   defensive, but connected peers can send malformed shapes.
10. **Split large interaction/render components.** Extract pointer routing,
    draft drawing, image/text insertion, and render node selection for easier
    maintenance and testing.

## 10. Viva / interview preparation

### Twenty likely questions and answers

1. **What problem does this project solve?**  
   It provides a shared infinite whiteboard where multiple users can draw,
   edit, and see each other's changes in real time.

2. **Why did you choose Next.js?**  
   It provides React routing, build tooling, production bundling, and the
   App Router while still allowing the interactive room to be a client UI.

3. **Is the board rendered with HTML or SVG?**  
   The live board is mainly a Konva canvas. Rough.js draws scene-function
   paths into the Konva canvas; SVG is generated separately for export.

4. **Where is the authoritative board state?**  
   In the current room's Yjs `Y.Array<BoardElement>` named `"elements"`.
   Zustand holds a React mirror for rendering.

5. **What is a CRDT?**  
   A conflict-free replicated data type lets independently edited replicas
   merge changes deterministically. Yjs provides that behavior here.

6. **How do two users find each other?**  
   y-webrtc uses a shared room/topic and a signaling WebSocket to exchange
   connection information; after that, board updates travel over WebRTC.

7. **Does the Cloudflare worker store the drawing?**  
   No. `cloudflare/src/signaling.ts` relays signaling messages only. Yjs data
   remains on peers and in each browser's IndexedDB.

8. **How is a room identified?**  
   The sanitized URL slug is passed to `new WebrtcProvider(roomId, ydoc, ...)`
   and therefore becomes the WebRTC room/topic identifier.

9. **How does drawing become a saved element?**  
   Pointer down creates a draft, pointer move changes it, and pointer up calls
   `commitDraft()`, which inserts it into Yjs if it is meaningful.

10. **How is screen position converted to board position?**  
    `screenToWorld()` subtracts pan and divides by zoom. The reverse is
    `worldToScreen()`.

11. **How does undo avoid undoing remote users' work?**  
    `UndoManager` tracks only local transaction origins such as `"commit"` and
    `"transform"`. Remote origins are not in the tracked-origin set.

12. **How is z-order represented?**  
    The order of elements in the Y.Array is the z-order. The last element is
    frontmost, and layer actions reorder the array.

13. **How are selections represented?**  
    The UI store keeps selected element IDs. `useSelectInteraction()` performs
    hit testing, marquee selection, movement, resizing, and rotation.

14. **How does the hand-drawn effect stay stable?**  
    `roughOptions()` derives a deterministic seed from the element ID, so
    re-rendering the same element uses the same Rough.js variation.

15. **What does sloppiness change?**  
    Values 0, 1, and 2 are normalized as Smooth, Natural, and Rough. In the
    current renderer they control Rough.js outline roughness; fills are solid.

16. **How is offline persistence implemented?**  
    `IndexeddbPersistence("live-board:" + roomId, ydoc)` stores the room's Yjs
    updates in the browser and reloads them when that room is reopened.

17. **Why is the canvas dynamically imported?**  
    `BoardShell` uses `next/dynamic` with `ssr: false` because Konva depends on
    browser APIs such as `window` and canvas.

18. **How are images synchronized?**  
    Files are converted to `data:image/...` URLs and stored in image elements,
    so the data is included in Yjs persistence and peer synchronization.

19. **How do bound arrows follow moved shapes?**  
    `rerouteBoundBoard()` converts elements to library form, recalculates
    connector points for moved IDs, and returns patches in the same transaction.

20. **What would you improve first?**  
    I would add authenticated room access and signaling protections, then
    reduce image/transform payload costs and add multi-peer integration tests.

### Two-minute spoken summary

“Live Board is a collaborative Excalidraw-style whiteboard built with Next.js,
React, TypeScript, Konva, Rough.js, and Yjs. The user first chooses a room name
on the lobby. That name becomes the URL and the WebRTC room identifier. When a
room opens, the application creates a room-scoped Yjs document and an ordered
Y.Array of board elements. Zustand stores the local UI state, such as the
active tool, selection, viewport, and Tool Settings, while Yjs is the shared
source for board elements.

When a user draws, Konva pointer events convert screen coordinates into world
coordinates. A draft is updated while the pointer moves, and on pointer up the
draft is committed in a Yjs transaction. The Yjs observer mirrors the shared
array into Zustand, and CanvasStage renders each element. Rough.js gives closed
shapes a stable hand-drawn outline, perfect-freehand renders pencil strokes,
and Konva handles native lines, arrows, text, and image nodes.

Y-webrtc synchronizes Yjs changes between peers. A signaling server only
introduces peers; the board itself is peer-to-peer. Awareness carries temporary
presence data such as user identity, cursors, and laser pointers. IndexedDB
persists a local copy per room, so there is intentionally no central board
database. The app also supports undo/redo through Yjs UndoManager, pan/zoom,
layer ordering, grouping, text, images, a shape library, and PNG, SVG, and
JSON export. The main future improvements would be authenticated rooms,
signaling security, stronger input limits, better large-board performance, and
integration tests with multiple connected peers.” 

### Five resume bullets

- Built a collaborative Excalidraw-style whiteboard with Next.js, React,
  TypeScript, Konva, and Rough.js.
- Implemented Yjs CRDT synchronization over WebRTC with live cursors, user
  presence, laser trails, and room-scoped IndexedDB persistence.
- Created drawing, selection, resize/rotate, grouping, bound connectors,
  text, image, shape-library, layer-order, and undo/redo workflows.
- Added validated PNG, SVG, and JSON export/import plus an optional Cloudflare
  Durable Object signaling relay.
- Added strict TypeScript, Vitest coverage for pure logic, Tailwind/shadcn
  accessible controls, theme support, keyboard shortcuts, and viewport culling.

---

### Summary of findings

This is a browser-first collaborative whiteboard. Next.js hosts the UI and
routes, Konva/Rough.js render the board, Zustand manages local UI state, Yjs
stores shared elements, y-webrtc synchronizes peers, IndexedDB provides local
room persistence, and the Cloudflare worker optionally relays signaling. The
largest architectural/security limitation is intentional ephemeral,
unauthenticated room access: there is no central board database or user
authentication.

### File created

- `PROJECT_EXPLAINED.md`
