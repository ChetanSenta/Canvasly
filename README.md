# Canvasly

Draw, plan, and share ideas together.

Collaborative whiteboard with drawing, shape labels, a component library, sharing, and PNG, SVG, and JSON export. Built with Next.js, Konva, Yjs, Better Auth, and PostgreSQL.

## Local setup

1. Run `npm ci --legacy-peer-deps` and copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL`, `BETTER_AUTH_URL`, and a secret generated with `openssl rand -base64 32`.
3. Run `npm run db:migrate`, then `npm run dev`. Open [localhost:3000](http://localhost:3000).

For a local demo, run `npm run db:seed` and sign in as `demo@liveboard.dev` with `password123`.

## Checks

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. For browser tests, seed the local database, install Chromium with `npx playwright install chromium`, and run `npm run test:a11y`.

On the canvas, use **V** for Select, **H** to pan, **T** for Text, and **?** for shortcuts. Double-click a shape to label it.

## Release

Public deployment is blocked pending realtime authorization. See the [release audit](docs/RELEASE_AUDIT.md), [staging guide](docs/DEPLOY.md), and [accessibility checklist](docs/ACCESSIBILITY.md).
