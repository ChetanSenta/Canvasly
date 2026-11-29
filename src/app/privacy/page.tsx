import Link from "next/link";

export const metadata = { title: "Privacy | Canvasly" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl space-y-6 px-4 py-8 text-text sm:px-6">
      <Link href="/" className="rounded underline">Back to Canvasly</Link>
      <h1 className="text-3xl font-semibold text-text-strong">Privacy</h1>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-strong">Accounts and boards</h2>
        <p>Canvasly uses your account details to sign you in and manage access to boards. Board contents are saved so they can be reopened, and edits and cursor activity are shared during live collaboration.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-strong">Browser storage and sharing</h2>
        <p>Canvasly uses browser storage for preferences and local board copies. People with a public board link can open that board. Avoid adding sensitive information to demo boards.</p>
      </section>
      <p>For privacy questions, <a className="rounded underline" href="https://github.com/ChetanSenta/live_board/issues">contact the project maintainer</a>. Keep personal details and board links out of public issues.</p>
    </main>
  );
}
