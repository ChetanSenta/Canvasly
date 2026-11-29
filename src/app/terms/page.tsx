import Link from "next/link";

export const metadata = { title: "Terms | Canvasly" };

export default function TermsPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl space-y-6 px-4 py-8 text-text sm:px-6">
      <Link href="/" className="rounded underline">Back to Canvasly</Link>
      <h1 className="text-3xl font-semibold text-text-strong">Terms</h1>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-strong">Using Canvasly</h2>
        <p>Use Canvasly for lawful collaboration and share only content you have permission to share. Respect other people’s access, privacy, and work.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-strong">Keeping a copy</h2>
        <p>Canvasly is provided as is. Keep an export of work you need to retain and check a board’s access settings before sharing a link.</p>
      </section>
      <p>For questions, <a className="rounded underline" href="https://github.com/ChetanSenta/live_board/issues">contact the project maintainer</a>.</p>
    </main>
  );
}
