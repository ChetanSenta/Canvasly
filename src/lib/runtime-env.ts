import { z } from "zod";

const appOrigin = z.url().refine((value) => {
  const url = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  return (url.protocol === "https:" || (loopback && url.protocol === "http:")) &&
    !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash;
}, "Use an HTTPS app origin");

const productionEnv = z.object({
  DATABASE_URL: z.url().refine((url) => /^postgres(?:ql)?:\/\//.test(url), "Use a PostgreSQL URL"),
  BETTER_AUTH_URL: appOrigin,
  BETTER_AUTH_SECRET: z.string().trim().min(32),
  NEXT_PUBLIC_WEBRTC_SIGNALING_URLS: z.string().trim().min(1).refine((urls) =>
    urls.split(",").every((value) => /^wss:\/\//.test(value.trim()) && z.url().safeParse(value.trim()).success),
  "Use a comma-separated list of WSS URLs"),
});

export function validateProductionEnv(env: Record<string, string | undefined>) {
  const result = productionEnv.safeParse(env);
  if (!result.success) {
    throw new Error(`Invalid Live Board production configuration: ${result.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
  }
}
