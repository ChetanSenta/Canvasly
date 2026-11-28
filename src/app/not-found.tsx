import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-6 text-text-strong">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-text-muted">Check the address or return to your boards.</p>
      <Link href="/" className="w-fit rounded-lg bg-text-strong px-4 py-2 text-surface">Back to Live Board</Link>
    </main>
  );
}
