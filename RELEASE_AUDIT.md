# Live Board release audit

**Public deployment: no-go.** The snapshot API enforces read and write roles. The current WebRTC document transport needs its own authorization before private rooms and viewer roles can be relied on across peers.

| Area | Issue | Severity | Fix | Status |
| --- | --- | --- | --- | --- |
| Dashboard and import | Duplicate default names and lost shape labels | High | Use board-specific names and preserve label styles on import | Fixed |
| Images and autosave | Oversized payloads and dropped saves | High | Resize raster images, bound API bodies, and retry pending saves | Reload passed; large and concurrent saves need testing |
| Realtime | Peer writes and revocation lack role enforcement | High | Move writes to an authenticated, server-authoritative transport | Release blocker |
| Signaling | Unbounded frames and subscriptions | High | Validate origins and topics and limit connections’ traffic | Local relay passed; staging pending |
| Security | Registry scan and distributed rate limits | High | Run the authorized advisory scan and verify shared limits | Pending |
| UI and accessibility | Manual coverage is incomplete | Medium | Test VoiceOver, touch, and 200% browser zoom | Automated checks passed in both themes |
| Deploy and performance | Hosted CI, pooling, and profiling are unverified | Medium | Run staging smoke, Lighthouse, and memory checks | Local build, migration, and smoke passed |

## Verification

- 155 unit tests, 34 browser checks, and separate tablet and production smoke checks passed.
- Fresh PostgreSQL migrations and the local Cloudflare relay passed. Webpack built without warnings; Turbopack hit a local port restriction.
- One desktop pan with 600 shapes averaged 60 fps. Mobile, Lighthouse, and memory checks are pending.
- The npm advisory scan was blocked by the external-data approval check.
