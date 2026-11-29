# Canvasly

Draw, plan, and share ideas together.

Collaborative whiteboard with drawing, shape labels, a component library, sharing, and PNG, SVG, and JSON export. Built with Next.js, Konva, Yjs, Better Auth, and PostgreSQL.

## Local setup

1. Install Node.js 24 (`nvm install && nvm use` if you use nvm) and start PostgreSQL with an empty database for Canvasly.
2. Run `npm ci --legacy-peer-deps`. For a fresh checkout, copy `.env.example` to `.env.local`.
3. Set `DATABASE_URL` to your local database connection, `BETTER_AUTH_URL` to `http://localhost:3000`, and `BETTER_AUTH_SECRET` to the output of `openssl rand -base64 32`. Keep `.env.local` out of Git.
4. Run `npm run db:migrate`, then `npm run dev`. Open [localhost:3000](http://localhost:3000). If you have an existing database created before migrations were committed, use a fresh database for this setup so the initial migration does not conflict with existing tables.
5. To test live collaboration, run `npm run signaling:dev` in a second terminal and use `NEXT_PUBLIC_WEBRTC_SIGNALING_URLS=ws://localhost:8787` in `.env.local`.

For a local demo, run `npm run db:seed` and sign in as `demo@liveboard.dev` with `password123`.

## Checks

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. For a local build check, prefix the build command with `NEXT_PUBLIC_WEBRTC_SIGNALING_URLS=wss://localhost:8787` to satisfy production configuration validation. Use a reachable WSS endpoint when testing live collaboration in a production build. For browser tests, seed the local database, install Chromium with `npx playwright install chromium`, and run `npm run test:a11y`.

On the canvas, use **V** for Select, **H** to pan, **T** for Text, and **?** for shortcuts. Double-click a shape to label it.

## Release

Public deployment is blocked pending realtime authorization. See the [release audit](docs/RELEASE_AUDIT.md), [staging guide](docs/DEPLOY.md), and [accessibility checklist](docs/ACCESSIBILITY.md).
