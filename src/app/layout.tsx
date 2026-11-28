import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeInit } from "@/components/ThemeInit";
import { Toaster } from "@/components/ui/sonner";

const appOrigin = process.env.BETTER_AUTH_URL?.trim();

export const metadata: Metadata = {
  metadataBase: appOrigin ? new URL(appOrigin) : undefined,
  title: "Live Board",
  description: "A collaborative whiteboard for drawing, planning, and sharing ideas.",
  openGraph: { title: "Live Board", description: "Draw, plan, and share ideas on a collaborative whiteboard.", type: "website" },
  twitter: { card: "summary", title: "Live Board", description: "Draw, plan, and share ideas on a collaborative whiteboard." },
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
