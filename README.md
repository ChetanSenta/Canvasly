# Canvasly

<img src="public/canvasly-logo.png" alt="Canvasly logo" width="160" />

[Download the 4K logo](public/canvasly-logo-4k.png)

**Draw, plan, and share ideas together.**

**Live site** · [canvasly-loss.onrender.com](https://canvasly-loss.onrender.com)

Canvasly is a browser-based collaborative whiteboard for sketching ideas, mapping workflows, and working on diagrams together. Create a board, share its link or room ID, and see collaborators' drawings and cursors as they work.

[Deployment guide](docs/DEPLOY.md) · [Accessibility checklist](docs/ACCESSIBILITY.md)

![Canvasly preview with connected shapes and a collaborator cursor](public/canvas-preview.svg)

## Features

- **Draw and edit.** Create rectangles, diamonds, ellipses, arrows, lines, freehand strokes, text, and images. Select, group, resize, rotate, and reorder elements. Pan, zoom, and undo or redo changes.
- **Label and style shapes.** Double-click a shape to add a label. Adjust text, stroke, fill, opacity, and other settings from the board.
- **Start with reusable elements.** Browse the Shapes, Diagrams, and Components tabs in the Library.
- **Collaborate live.** Share a board link or room ID. Connected peers can see live changes, presence, and cursor positions. Public-link boards support guests. The app also has invite-only sharing and editor/viewer roles, with the realtime authorization limitation below.
- **Save and export.** Signed-in users can organize boards from the dashboard. Canvasly saves board snapshots to PostgreSQL and supports PNG and SVG export, plus JSON export and import.
- **Work with the keyboard.** Press **V** for Select, **H** for Hand, **T** for Text, or **?** for the shortcuts dialog. Canvasly supports light and dark themes and reduced motion.

## Architecture

| Layer | Technology and purpose |
| --- | --- |
| Web app | Next.js App Router, React, and TypeScript provide pages and server APIs. |
| Canvas | Konva renders board elements. Zustand manages client UI and board state. |
| Collaboration | Yjs synchronizes changes over WebRTC. Cloudflare Workers and a Durable Object relay signaling messages so browsers can establish peer connections. |
| Accounts and storage | Better Auth handles sign-in and sessions. Drizzle ORM and PostgreSQL store accounts, sessions, rooms, memberships, and board snapshots. |
| Hosting | Render runs the Next.js web service. Neon hosts PostgreSQL. Cloudflare hosts the signaling Worker. |

## Local setup

Use **Node.js 24**, npm, and an empty PostgreSQL database. The following commands assume a fresh checkout:

```bash
git clone https://github.com/ChetanSenta/Canvasly.git
cd Canvasly
nvm install
nvm use
npm ci --legacy-peer-deps
cp .env.example .env.local
```

If you already have Node 24, you can skip the nvm commands. If `.env.local` already exists, edit it in place. Set these variables using [.env.example](.env.example) as a reference:

| Variable | Local value or purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string for your local Canvasly database. |
| `BETTER_AUTH_SECRET` | Generate with `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | `http://localhost:3000` |
| `NEXT_PUBLIC_WEBRTC_SIGNALING_URLS` | `ws://localhost:8787` for the local signaling Worker. |
| `NEXT_PUBLIC_APP_URL` | Optional canonical origin for metadata. Defaults to `BETTER_AUTH_URL`. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Optional public contact address used on the legal pages. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google sign-in credentials. |

Keep secrets in `.env.local` for development and in your host's environment settings for deployment. Values prefixed with `NEXT_PUBLIC_` are exposed to the browser.

Apply the committed migrations and start the app:

```bash
npm run db:migrate
npm run dev
```

Run `npm run signaling:dev` in a second terminal for local collaboration, then open [localhost:3000](http://localhost:3000). To try the demo accounts, run `npm run db:seed` against a disposable local database and sign in as `demo@liveboard.dev` with `password123`.

## Deploy to staging

The current demo uses **Render Web Service → Neon PostgreSQL**, with a **Cloudflare Worker** for realtime signaling.

1. **Neon:** Apply `npm run db:migrate` using the direct connection string. Use the pooled connection string in Render's `DATABASE_URL`. Both strings should target the same Neon branch and database.
2. **Cloudflare:** Set `ALLOWED_ORIGINS` to the exact Render HTTPS origin and run `npm run signaling:deploy` after authenticating Wrangler. Copy the Worker URL and use its `wss://` form in Render.
3. **Render:** Connect GitHub branch `main` as a Node Web Service. Leave Root Directory blank. Use the commands below and set the health check path to `/api/health`.

   | Setting | Value |
   | --- | --- |
   | Build command | `npm ci --include=dev --legacy-peer-deps && npm run build` |
   | Start command | `npm start -- --hostname 0.0.0.0` |

4. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to the Render HTTPS origin, add a fresh `BETTER_AUTH_SECRET`, and set `NEXT_PUBLIC_WEBRTC_SIGNALING_URLS` to the Worker endpoint. Rebuild after changing any `NEXT_PUBLIC_` value.
5. Check `/api/health`, then test sign-up, board persistence, export, and collaboration from two devices. A healthy response confirms database connectivity. Sign-up also requires the migrated tables.

See the [deployment guide](docs/DEPLOY.md) for the current service URLs and detailed configuration.

## Repository layout

| Path | Contents |
| --- | --- |
| [`src/app/`](src/app) | Next.js pages, API routes, and metadata |
| [`src/components/`](src/components) | Board canvas, controls, auth forms, and shared UI |
| [`src/features/library/`](src/features/library) | Shape, diagram, and component library |
| [`src/lib/collab/`](src/lib/collab) | Yjs documents, presence, persistence, and undo |
| [`src/db/`](src/db), [`drizzle/`](drizzle) | Database client, schema, and versioned migrations |
| [`cloudflare/`](cloudflare) | Signaling Worker and smoke test |
| [`e2e/`](e2e), [`.github/workflows/`](.github/workflows) | Playwright browser tests and CI |
| [`docs/`](docs) | Deployment, accessibility, and release documentation |

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Use a valid `wss://` signaling URL for production configuration. For Playwright, seed an isolated local database, run `npx playwright install chromium`, then run `npm run test:a11y`. The deployment guide describes how to run the signaling smoke test against the hosted Worker.

## Release status

The hosted app is a **staging demo**. The HTTP APIs enforce room permissions, but the realtime transport still needs server-side enforcement for peer writes and access revocation. Use disposable data and resolve the [release audit](docs/RELEASE_AUDIT.md) blockers before a public production launch.
