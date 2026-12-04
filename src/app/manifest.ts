import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Canvasly",
    short_name: "Canvasly",
    description: "Draw, plan, and share ideas together.",
    start_url: "/",
    display: "standalone",
    icons: [
      { src: "/icon.png", sizes: "192x192", type: "image/png" },
      { src: "/canvasly-logo.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
