import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Landing } from "@/components/dashboard/Landing";
import { isDatabaseConfigured } from "@/db";
import { getSession } from "@/lib/session";

const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.BETTER_AUTH_URL?.trim();
const canonical = origin ? new URL("/", origin).href : undefined;

export const metadata: Metadata = {
  title: "Canvasly | Collaborative whiteboard",
  alternates: canonical ? { canonical } : undefined,
};

export const dynamic = "force-dynamic";

export default async function Home() {
  if (await getSession()) redirect("/dashboard");

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Canvasly",
    description: "Draw, plan, and share ideas together.",
    applicationCategory: "CollaborationApplication",
    operatingSystem: "Web",
    ...(canonical && { url: canonical }),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
      }} />
      <Landing dbReady={isDatabaseConfigured()} />
    </>
  );
}
