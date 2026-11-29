# Deploy Canvasly

**Release status: no-go for public production.** The realtime transport needs application-level authorization before boards can be treated as private or viewer roles can be trusted across peers. See [RELEASE_AUDIT.md](RELEASE_AUDIT.md). Use a disposable staging environment for the steps below.

## Render web service and database

1. Create a Render PostgreSQL database for staging. Create a Node Web Service from the GitHub repository on `main`, in the same region. Leave Root Directory blank so Render reads the root `.nvmrc` (Node 24).
2. Set the commands and health check below. Configure the environment variables before the first build, including the HTTPS app origin and the signaling Worker URL.

| Render setting | Value |
| --- | --- |
| Build Command | `npm ci --include=dev --legacy-peer-deps && npm run build` |
| Start Command | `npm start -- --hostname 0.0.0.0` |
| Health Check Path | `/api/health` |
| Pre-Deploy Command (paid service) | `npm run db:migrate` |

3. Set the web service's `DATABASE_URL` to the database's internal URL. If your service has no pre-deploy command, run `npm run db:migrate` from a trusted terminal with the staging database's external URL supplied as `DATABASE_URL` before deploying. Repeat when you add migrations. Use a fresh database for the initial migration and keep demo seeding local or in CI.
4. Deploy and verify `/api/health` returns HTTP 200. Create a test account and board, draw, reload to verify persistence, share, and export. Rebuild after changes to `NEXT_PUBLIC_` variables because Next.js embeds them at build time.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Runtime PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Server-only secret, at least 32 characters. Generate with `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Canonical HTTPS origin, without a path |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Public email address for private questions and account deletion requests |
| `NEXT_PUBLIC_APP_URL` | Optional public origin for canonical and social metadata. Defaults to `BETTER_AUTH_URL` |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Optional comma-separated exact origins for additional trusted deployments |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google OAuth credentials. Register `<app origin>/api/auth/callback/google` |
| `NEXT_PUBLIC_WEBRTC_SIGNALING_URLS` | Comma-separated WSS signaling URLs |
| `NEXT_PUBLIC_WEBRTC_ROOM_KEY` | Optional public signaling password. Treat it as public configuration |

See [Deploy a Next.js App on Render](https://render.com/docs/deploy-nextjs-app) and [Render deploy commands](https://render.com/docs/deploys).

## Cloudflare signaling

1. Add an `ALLOWED_ORIGINS` variable containing the exact app HTTPS origin in the Wrangler configuration for the target environment. Add an explicit allowlist for every deployed Worker. Keep a separate Worker for preview environments.
2. Authenticate Wrangler and run `npm run signaling:deploy`. Confirm the Durable Object migration and inspect logs in the Cloudflare dashboard.
3. Use the Worker’s WSS URL in `NEXT_PUBLIC_WEBRTC_SIGNALING_URLS`. The HTTP endpoint is a liveness probe. A browser smoke test needs a configured origin. For CLI smoke use `SIGNALING_URL` and `SIGNALING_ORIGIN`.
4. Validate collaboration with two independent browser profiles and again on separate networks. STUN may suffice for direct connections. Strict NATs and firewalls can require TURN. Configure a managed TURN service with short-lived credentials, or migrate to an authenticated, server-authoritative WebSocket provider. That transport must enforce roles and revocation before public launch.

References [Next.js environment variables](https://nextjs.org/docs/messages/missing-env-value) and [Cloudflare Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/).

## Release gates

- Apply migrations against a fresh database and verify connectivity on the actual deployment.
- Confirm local and PR lint, typecheck, unit tests, production build, and browser smoke checks.
- Validate realtime access, viewer write prevention, revocation, two-network collaboration, and reconnect behavior.
- Run the dependency advisory scan and review high or critical findings.
- Run the desktop and mobile Lighthouse targets and profile a representative 500-shape board.
- Complete the manual [accessibility checklist](ACCESSIBILITY.md).
