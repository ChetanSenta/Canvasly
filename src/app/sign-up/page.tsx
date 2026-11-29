import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { isGoogleAuthEnabled } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { safeNextPath } from "@/lib/navigation";

export const metadata = { title: "Create account | Canvasly", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const session = await getSession();
  if (session) redirect("/dashboard");

  return <AuthForm mode="signup" nextPath={next} googleEnabled={isGoogleAuthEnabled} />;
}
