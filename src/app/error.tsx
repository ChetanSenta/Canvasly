"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function PageError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-6 text-text-strong">
      <h1 className="text-2xl font-semibold">This page couldn’t load</h1>
      <p className="text-text-muted">Check your connection and try again.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Link href="/" className="rounded-md px-3 py-2 underline">Back to Live Board</Link>
      </div>
    </main>
  );
}
