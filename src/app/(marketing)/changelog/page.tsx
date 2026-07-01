import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/ui';
import { CONTENT_FACTS, SITE, formatCount } from '@/contracts';
import { absoluteUrl } from '@/modules/marketing';

export const metadata: Metadata = {
  title: 'Changelog — every correction, dated',
  description:
    'The open ledger: every correction made to the question bank and every substantive change to the platform, dated. Publishing our own errors is the point.',
  alternates: { canonical: absoluteUrl('/changelog') },
};

/**
 * /changelog — CALIBRATED trust architecture: the open ledger. The audit claim
 * on the homepage links HERE. Rules for this page (honesty contract):
 *  - Every entry is true and dated; nothing is embellished or invented.
 *  - Bank corrections appear as each one is CONFIRMED AND APPLIED — flagged-
 *    but-unapplied items are disclosed as exactly that, never as done.
 *  - Publishing our own error counts is deliberate: it is the highest-cost,
 *    hardest-to-fake trust signal available to a new academy.
 */

const ENTRIES: { date: string; tag: string; body: string }[] = [
  {
    date: '2026-07-01',
    tag: 'PLATFORM',
    body: 'Marketing site and funnel redesigned (the CALIBRATED system). The question bank, lessons, and answer keys are unchanged by this release.',
  },
  {
    date: '2026-06-30',
    tag: 'AUDIT',
    body: `Independent expert accuracy pass completed across all ${formatCount(
      CONTENT_FACTS.questionCount,
    )} questions (recomputed calculations, checked values, units, formulas, and code references). Result: 130 items flagged for correction — 2 critical, 18 major, 110 minor (most affect explanation wording, not answer keys). Each fix is being confirmed against source references and will appear in this ledger, dated, as it is applied. Until a fix lands, the flagged item stands listed here as flagged — we do not mark corrections done before they are.`,
  },
  {
    date: '2026-06-30',
    tag: 'PLATFORM',
    body: 'Renamed: Power Engineer Pro → Power Eng Academy (powerengacademy.com). Same platform, same bank, same team; the old name was retired after a competing site launched under a nearly identical one.',
  },
];

export default function ChangelogPage() {
  return (
    <Container as="section" className="py-12 sm:py-16">
      <div className="mx-auto flex max-w-2xl flex-col gap-8">
        <header className="flex flex-col gap-3">
          <p className="font-mono text-[11px] uppercase tracking-label text-text-muted">
            The open ledger
          </p>
          <h1 className="font-serif text-[clamp(2rem,7vw,3.25rem)] font-semibold leading-[1.08] text-text">
            Every correction, dated.
          </h1>
          <p className="max-w-prose text-[16px] leading-[1.6] text-text-secondary">
            Any bank of {formatCount(CONTENT_FACTS.questionCount)} questions contains errors — the
            honest question is whether the maker finds them, admits them, and fixes them in the
            open. This page is that record. If we would hide a wrong answer key, you shouldn&apos;t
            trust the rest of them either.
          </p>
        </header>

        <ol className="flex flex-col">
          {ENTRIES.map((e, i) => (
            <li
              key={i}
              className="flex flex-col gap-1.5 border-t border-border py-5 first:border-t-0 first:pt-0"
            >
              <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-label">
                <span className="tabular-nums text-text">{e.date}</span>
                <span
                  className={
                    e.tag === 'AUDIT'
                      ? 'rounded border border-success-border px-1.5 py-0.5 text-success-text'
                      : 'rounded border border-border px-1.5 py-0.5 text-text-muted'
                  }
                >
                  {e.tag}
                </span>
              </p>
              <p className="max-w-prose text-[15px] leading-[1.65] text-text-secondary">{e.body}</p>
            </li>
          ))}
        </ol>

        <div className="flex flex-col gap-2 border-t border-border pt-6">
          <p className="text-[14px] leading-[1.6] text-text-muted">
            Corrections are checked against the same reference data we publish free at{' '}
            <Link href="/tools" className="text-accent underline underline-offset-4">
              /tools
            </Link>
            . {SITE.notAffiliatedDisclaimer}
          </p>
        </div>
      </div>
    </Container>
  );
}
