import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.BETTER_AUTH_URL?.trim();
  return origin ? [{ url: new URL("/", origin).href }] : [];
}
