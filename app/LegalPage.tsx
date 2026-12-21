import Link from "next/link";
import { Wordmark } from "./Wordmark";

export const CONTACT_EMAIL = "info@aayhtech.com";
export const UPDATED = "December 20, 2026";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper font-sans text-ink">
      <header className="border-b border-rule bg-sheet">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-5 py-4">
          <Link href="/" aria-label="The Human Text, home">
            <Wordmark ar={false} />
          </Link>
          <Link href="/" className="ms-auto text-sm text-muted hover:text-ink">
            ← Back to the site
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="font-serif text-4xl leading-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated: {UPDATED}</p>
        <div className="legal mt-8 space-y-4 text-[16px] leading-relaxed text-ink/90">{children}</div>
      </main>
      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-sm text-muted">
          <span>The Human Text is operated by AAYHtech.</span>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-ink">{CONTACT_EMAIL}</a>
        </div>
      </footer>
    </div>
  );
}

export function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="pt-6 font-serif text-2xl text-ink">{children}</h2>;
}
