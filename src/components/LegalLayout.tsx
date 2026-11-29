import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Link2 } from "lucide-react";
import { REPOSITORY, SITE_CONTAINER, SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { canvaslyFont } from "@/components/Wordmark";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/session";

const configuredEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
const contactEmail = configuredEmail && /^[^\s?<>@]+@[^\s?<>@]+\.[^\s?<>@]+$/.test(configuredEmail) ? configuredEmail : undefined;

export function legalMetadata(title: string, description: string, path: string) {
  const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.BETTER_AUTH_URL?.trim();
  return {
    title: `${title} | Canvasly`,
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: origin ? new URL(path, origin).href : path },
  };
}

export type LegalSection = { id: string; title: string; body: ReactNode };
const legalLink = "rounded underline underline-offset-4 hover:text-text-strong";

export async function LegalLayout({ title, summary, sections, related }: {
  title: string;
  summary: string;
  sections: LegalSection[];
  related: { href: string; label: string };
}) {
  const signedIn = Boolean(await getSession());

  return (
    <div className={`${canvaslyFont.className} legal-page flex min-h-dvh flex-col bg-canvas text-text`}>
      <a href="#legal-content" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-2 focus:z-modal focus:rounded-lg focus:bg-surface focus:p-3 print:hidden">Skip to content</a>
      <div className="sticky top-0 z-toolbar print:hidden"><SiteHeader signedIn={signedIn} /></div>
      <main id="legal-content" tabIndex={-1} className={`${SITE_CONTAINER} flex-1 scroll-mt-20 py-10 sm:py-12`}>
        <div className="mx-auto grid max-w-[720px] gap-10 xl:max-w-none xl:grid-cols-[minmax(0,720px)_1fr] xl:justify-items-start print:block">
          <article className="w-full space-y-8 text-[16px] leading-[1.7] sm:text-[17px]">
            <div>
              <Button asChild variant="ghost" className="mb-4 h-11 px-3 print:hidden">
                <Link href="/"><ArrowLeft aria-hidden="true" />Back</Link>
              </Button>
              <h1 className="text-4xl leading-tight font-semibold tracking-tight text-text-strong">{title}</h1>
              <p className="mt-2 text-sm text-text-muted">Last updated: <time dateTime="2026-09-14">September 14, 2026</time></p>
            </div>
            <aside aria-label="Plain-language summary" className="rounded-xl border border-border bg-surface-2 p-4">
              <p className="font-semibold text-text-strong">Plain-language summary</p>
              <p className="mt-1">{summary}</p>
            </aside>
            {sections.map(({ id, title: heading, body }) => (
              <section key={id} className="space-y-2">
                <h2 id={id} className="scroll-mt-24 text-xl font-semibold text-text-strong">
                  <a href={`#${id}`} className="inline-flex items-baseline gap-2 rounded hover:underline">
                    {heading}<Link2 aria-hidden="true" className="size-3.5 self-center text-text-muted print:hidden" />
                  </a>
                </h2>
                <div className="space-y-3">{body}</div>
              </section>
            ))}
            <p>Related: <Link href={related.href} className={legalLink}>{related.label}</Link>.</p>
            <section className="space-y-2 rounded-2xl border border-border bg-surface p-5">
              <h2 id="contact" className="scroll-mt-24 text-xl font-semibold text-text-strong">
                <a href="#contact" className="inline-flex items-center gap-2 rounded hover:underline">Contact<Link2 aria-hidden="true" className="size-3.5 text-text-muted print:hidden" /></a>
              </h2>
              {contactEmail && <p>Email <a href={`mailto:${contactEmail}`} className={`${legalLink} break-all`}>{contactEmail}</a> for private questions.</p>}
              <p>Use <a href={`${REPOSITORY}/issues`} className={legalLink}>GitHub issues</a> for public feedback. Keep personal details and private board links out of public issues.</p>
            </section>
          </article>
          <nav aria-label="On this page" className="sticky top-24 hidden space-y-2 self-start text-sm text-text-muted xl:block print:hidden">
            <p className="font-semibold text-text-strong">On this page</p>
            <ul className="space-y-2">
              {[...sections.map(({ id, title }) => ({ id, title })), { id: "contact", title: "Contact" }].map(({ id, title }) => (
                <li key={id}><a className="rounded hover:underline" href={`#${id}`}>{title}</a></li>
              ))}
            </ul>
          </nav>
        </div>
      </main>
      <div className="print:hidden"><SiteFooter /></div>
    </div>
  );
}
