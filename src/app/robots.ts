import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const origin = process.env.BETTER_AUTH_URL?.trim();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard"] },
    ...(origin && { sitemap: new URL("/sitemap.xml", origin).href }),
  };
}
