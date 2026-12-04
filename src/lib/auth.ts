import { APIError, createAuthMiddleware } from "better-auth/api";
import { passwordSchema } from "@/lib/rooms/schemas";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { randomIdentityColor } from "@/lib/identity";

/**
 * Better Auth server instance.
 *
 * - Email+password uses Better Auth's standard scrypt hashing (never custom).
 * - The password hash is stored in `accounts.password` (null for OAuth).
 * - Sessions are secure httpOnly cookies managed by Better Auth.
 * - Google is enabled only when both env vars are present, so local/dev
 *   setups without OAuth still work.
 */

function resolveSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET?.trim();
  if (secret && secret.length >= 32) return secret;
  // `next build` evaluates modules without runtime secrets; fail fast at
  // runtime instead of shipping a known default.
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error(
      "BETTER_AUTH_SECRET must be set (32+ chars). Generate one with: openssl rand -base64 32"
    );
  }
  return "development-only-insecure-better-auth-secret-change-me";
}

const baseURL = process.env.BETTER_AUTH_URL?.trim() || undefined;
const trustedOrigins = [
  ...(baseURL ? [baseURL] : []),
  ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
];

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

export const auth = betterAuth({
  appName: "Canvasly",
  logger: {
    level: "error",
    log: () => console.error("[auth] An internal error occurred"),
  },
  baseURL,
  secret: resolveSecret(),
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
    usePlural: true,
  }),
  hooks: {
    before: createAuthMiddleware(async (context) => {
      if (context.path !== "/sign-up/email") return;
      const password = passwordSchema.safeParse(context.body?.password);
      if (!password.success) {
        throw new APIError("BAD_REQUEST", {
          code: "PASSWORD_REQUIREMENTS",
          message: password.error.issues[0].message,
        });
      }
    }),
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: false,
    autoSignIn: true,
  },
  socialProviders:
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        }
      : {},
  user: {
    deleteUser: { enabled: true },
    additionalFields: {
      color: {
        type: "string",
        required: false,
        defaultValue: "#3b82f6",
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: { ...user, color: randomIdentityColor() },
        }),
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24 * 7,
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 8 },
      "/sign-up/email": { window: 60, max: 5 },
      "/delete-user": { window: 60, max: 5 },
      "/sign-in/social": { window: 60, max: 10 },
    },
  },
  trustedOrigins,
});

export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = AuthSession["user"];

export const isGoogleAuthEnabled = Boolean(googleClientId && googleClientSecret);
