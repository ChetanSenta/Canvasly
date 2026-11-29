import localFont from "next/font/local";
import Link from "next/link";

export const canvaslyFont = localFont({
  src: "../app/fonts/geist-latin.woff2",
  weight: "100 900",
  display: "swap",
});

export function Wordmark() {
  return (
    <Link prefetch={false} href="/" className={`${canvaslyFont.className} inline-flex shrink-0 items-center gap-2 rounded-lg font-semibold text-text-strong`}>
      <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-text-strong font-black text-surface">C</span>
      Canvasly
    </Link>
  );
}
