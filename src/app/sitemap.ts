import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.BETTER_AUTH_URL?.trim();
  return origin ? ["/", "/privacy", "/terms"].map((path) => ({ url: new URL(path, origin).href })) : [];
}
