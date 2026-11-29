# Deploy Canvasly

**Release status: no-go for public production.** The realtime transport needs application-level authorization before boards can be treated as private or viewer roles can be trusted across peers. See [RELEASE_AUDIT.md](RELEASE_AUDIT.md). Use a disposable staging environment for the steps below.

## Database and application

1. Create a PostgreSQL database and a separate staging database. Set `DATABASE_URL` to your provider’s pooled URL with TLS for the app. Run migrations with a direct connection if your provider recommends it. Set the direct URL only for the migration command.
2. Install with `npm ci --legacy-peer-deps`. Run `npm run db:migrate` against the target database before starting the application. Keep demo seeding confined to isolated local and CI databases.
3. Import this repository into Vercel as a Next.js project on Node 24. Add an HTTPS custom domain. Keep preview and production secrets, databases, signaling deployments, and OAuth credentials separate.
4. Configure the app variables below before the build. Trigger a deployment after changing a `NEXT_PUBLIC_` variable because Next.js embeds these variables in the browser bundle. Verify `/api/health` returns HTTP 200 after deployment.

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

Without Vercel, run `npm run build` then `npm start` behind a TLS reverse proxy. Supply the same variables and canonical origin.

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
