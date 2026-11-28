import { cache } from "react";
import { headers } from "next/headers";
import { auth, type AuthSession } from "@/lib/auth";
import { isDatabaseConfigured } from "@/db";

/**
 * Current Better Auth session (server components/routes). Cached per request.
 * Returns null when the DB is not configured or the cookie is invalid, so the
 * landing page still renders during local setup/build.
 */
export const getSession = cache(async (): Promise<AuthSession | null> => {
  if (!isDatabaseConfigured()) return null;
  try {
    return await auth.api.getSession({ headers: await headers() });
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[auth] getSession failed:", error);
    }
    return null;
  }
});

export function userColor(user: { color?: string | null }): string {
  return user.color?.trim() || "#3b82f6";
}
