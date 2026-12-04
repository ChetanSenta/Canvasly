import Image from "next/image";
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
      <Image src="/canvasly-logo.png" alt="" width={32} height={32} />
      Canvasly
    </Link>
  );
}
