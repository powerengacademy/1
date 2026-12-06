import '@/styles/logsheet.css';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { SITE } from '@/contracts';
import { SkipLink } from '@/components/shell';
import { LsMark } from '@/components/logsheet/ls-link';
import { LS_ROOT } from '@/lib/fonts/logsheet';

/**
 * The buy path: an ENCLOSED checkout (no site nav, no footer links), so the only
 * ways forward are paying or the logo home. Logsheet language.
 */
export default function BuyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${LS_ROOT} flex min-h-dvh flex-col bg-ls-sheet`}>
      <SkipLink />
      <header className="border-b border-ls-ink bg-ls-paper">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between gap-4 px-5">
          <Link href="/" className="flex items-center gap-2.5 text-ls-ink" aria-label="Power Eng Academy, home">
            <LsMark />
            <span className="flex flex-col leading-none">
              <span className="plate text-[12px] tracking-[0.06em]">Power Eng</span>
              <span className="plate mt-[3px] text-[12px] tracking-[0.06em] text-ls-graphite">Academy</span>
            </span>
          </Link>
          <span className="readout flex items-center gap-2 text-[12px] text-ls-graphite">
            <Lock aria-hidden className="h-3.5 w-3.5" /> secure checkout<span className="hidden sm:inline"> by Stripe</span>
          </span>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <footer className="border-t border-ls-rule px-5 py-6 text-center text-[12px] leading-relaxed text-ls-graphite">
        <p className="mx-auto max-w-[70ch]">{SITE.notAffiliatedDisclaimer}</p>
        <p className="mt-2">
          <Link href="/terms" className="underline underline-offset-2">Terms</Link>
          {' · '}
          <Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
        </p>
      </footer>
    </div>
  );
}
