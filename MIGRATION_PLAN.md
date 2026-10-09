# Migration Plan

## Audit Findings (2026-10-09)

The repo contained **three generations of code**, ~8,200 lines total:

| Generation | Examples | Status |
|---|---|---|
| Gen-1 (HTML canvas + custom store) | `Canvas.tsx` (900ln), `canvasStore.ts`, `Shape.tsx`, `FileMenu.tsx` | Dead — only reachable from `page.old.tsx` |
| Gen-2 (raw canvas + roughjs) | `CanvasNew.tsx` (716ln), `canvasStore.new.ts`, `renderer.ts` (`@ts-nocheck`), `hitTest.ts` | Dead — imported by nothing |
| Gen-3 (Konva + shadcn shell) | `CanvasStage.tsx`, `TopToolbar`, `LeftPanel`, `BottomPill`, `uiStore.ts` | **Live** — kept as Phase 1 head start |

Pre-existing toolchain: Tailwind v4, shadcn/ui, Inter, ESLint, Vitest all present and functional. All target deps (yjs, y-webrtc, y-indexeddb, konva, roughjs, perfect-freehand, zustand) installed.

## Decisions

1. **Checkpoint commit before deleting anything** — full pre-cleanup state recoverable from git history (`79979e3`).
2. **Deleted ~6,800 lines of dead code** (Gen-1 + Gen-2 + `page.old.tsx` + orphaned helpers).
3. **Kept Gen-3 live shell** (~1,500 lines): pan/zoom + dot grid already work, toolbar/panel/pill match the spec layout. Phases 2–8 build drawing on top of it.
4. **Kept `src/lib/geometry/`** — pure, typed, already unit-tested; Phases 2/5 use it.
5. **ESLint: 107 problems → 0** (fixed `any`s with proper Konva types, removed dead imports, typed sloppiness const array).
6. Added missing `.color-swatch` / `.bg-swatch` helpers referenced by `LeftPanel` (with `prefers-reduced-motion` guard).
7. Added `typecheck` and `test:watch` npm scripts; normalized `lint` to `eslint .`.

## Target Structure

```
src/
  app/                    # routes: "/", "/r/[roomId]" (Phase 9)
  components/
    canvas/               # Konva stage, grid, renderers
    toolbars/             # TopToolbar, BottomPill, avatars
    sidebars/             # Tool settings panel
    collaboration/        # cursors, participants, status (Phase 9)
    ui/                   # shadcn/ui primitives
  lib/
    store/                # Zustand (UI) + element store (Phase 3)
    geometry/             # pure math (kept, tested)
    collab/               # Yjs doc, providers, awareness (Phases 3, 9)
    export/               # PNG/SVG/JSON (Phase 8)
cloudflare/               # signaling Worker + Durable Object (Phase 10)
```

## Verification (Phase 0 exit)

- `npm run typecheck` ✅ (strict, zero errors)
- `npm run lint` ✅ (zero problems)
- `npm test` ✅ (6/6 geometry tests)
- `npm run build` ✅
- `npm run dev` ✅ (HTTP 200 on `/`)
