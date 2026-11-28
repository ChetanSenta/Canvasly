import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";

/** Small JSON response helpers shared by the room APIs. */
export function jsonError(status: number, message: string, code?: string): NextResponse {
  return NextResponse.json({ error: message, ...(code ? { code } : {}) }, { status });
}

export async function parseBody<T extends z.ZodType>(
  request: Request,
  schema: T,
  maxBytes?: number
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; response: NextResponse }> {
  let raw: unknown;
  try {
    if (maxBytes === undefined || !request.body) {
      raw = await request.json();
    } else {
      const reader = request.body.getReader();
      const decoder = new TextDecoder("utf-8", { fatal: true });
      let size = 0;
      let text = "";
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          if (size > maxBytes) {
            await reader.cancel();
            return { ok: false, response: jsonError(413, "Request body is too large") };
          }
          text += decoder.decode(chunk.value, { stream: true });
        }
        raw = JSON.parse(text + decoder.decode());
      } finally {
        reader.releaseLock();
      }
    }
  } catch {
    return { ok: false, response: jsonError(400, "Invalid JSON body") };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid input";
    return { ok: false, response: jsonError(400, message) };
  }
  return { ok: true, data: parsed.data };
}

function allowedOrigins(): Set<string> {
  const origins = new Set<string>();
  const appUrl = process.env.BETTER_AUTH_URL?.trim();
  if (appUrl) {
    try {
      origins.add(new URL(appUrl).origin);
    } catch {
      /* ignore malformed env */
    }
  }
  for (const raw of (process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "").split(",")) {
    const value = raw.trim();
    if (!value) continue;
    try {
      origins.add(new URL(value).origin);
    } catch {
      /* ignore malformed env */
    }
  }
  return origins;
}

/**
 * CSRF guard for custom mutating routes: require a same-origin Origin header
 * (browsers always send one for non-GET fetch). Better Auth enforces its own
 * origin check for auth endpoints; this covers our room/snapshot APIs.
 */
export function sameOriginError(request: Request): NextResponse | null {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return null;

  const origin = request.headers.get("origin");
  if (!origin) return jsonError(403, "Missing origin");

  try {
    const parsed = new URL(origin);
    if (allowedOrigins().has(parsed.origin)) return null;
    if (process.env.NODE_ENV !== "production" && parsed.origin === new URL(request.url).origin) return null;
  } catch {
    return jsonError(403, "Invalid origin");
  }
  return jsonError(403, "Cross-origin request rejected");
}

export async function getRouteSession(request: Request) {
  try {
    return await auth.api.getSession({ headers: request.headers });
  } catch {
    return null;
  }
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/**
 * Best-effort fixed-window limiter. Per server instance only — adequate for a
 * single Node deployment; a shared Redis/Upstash store is the follow-up for
 * multi-instance/serverless deployments.
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(k);
    }
  }
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSeconds: 0 };
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  return { ok: true, retryAfterSeconds: 0 };
}

export function rateLimitError(retryAfterSeconds: number): NextResponse {
  const response = jsonError(429, "Too many requests — please try again shortly");
  response.headers.set("Retry-After", String(retryAfterSeconds));
  return response;
}
