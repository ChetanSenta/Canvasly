import { redirect } from "next/navigation";

/** Alias route: the dashboard lives at "/". Proxy protects this entry. */
export default function DashboardPage() {
  redirect("/");
}
