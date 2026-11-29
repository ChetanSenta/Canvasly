import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/navigation";

export default async function LegacyAuthPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  redirect(next ? `/sign-in?next=${encodeURIComponent(safeNextPath(next))}` : "/sign-in");
}
