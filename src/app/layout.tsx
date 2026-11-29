import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeInit } from "@/components/ThemeInit";
import { Toaster } from "@/components/ui/sonner";

const appOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.BETTER_AUTH_URL?.trim();

export const metadata: Metadata = {
  metadataBase: appOrigin ? new URL(appOrigin) : undefined,
  title: "Canvasly",
  description: "Draw, plan, and share ideas together.",
  openGraph: { title: "Canvasly", description: "Draw, plan, and share ideas together.", type: "website" },
  twitter: { card: "summary", title: "Canvasly", description: "Draw, plan, and share ideas together." },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f6" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="antialiased">
      <body>
        <ThemeInit />
        {children}
        <Toaster position="top-center" closeButton />
      </body>
    </html>
  );
}
