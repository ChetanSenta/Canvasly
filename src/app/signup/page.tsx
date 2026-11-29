import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/navigation";

export default async function LegacyAuthPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  redirect(next ? `/sign-up?next=${encodeURIComponent(safeNextPath(next))}` : "/sign-up");
}
