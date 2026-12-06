import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { loadBankToday } from '@/modules/bank/console';
import { SET_RULES } from '@/modules/bank/sets';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Practice · Question bank', robots: { index: false } };
export const dynamic = 'force-dynamic';

const n = (x: number) => x.toLocaleString('en-CA');

/**
 * PRACTICE: choose a set. Today's set stays the default on Today; this is for
 * when you want to aim yourself: a paper-weighted mixed set, or one section.
 * Every set is fresh-first and finishable.
 */
export default async function BankPracticePage() {
  const t = await loadBankToday();
  if (!t) return null;
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 lg:px-8 lg:py-10">
      <p className="plate text-ls-graphite">Practice · Paper {t.paperCode}</p>
      <h1 className="w-cond mt-3 text-[44px] font-extrabold uppercase leading-[0.92] sm:text-[60px]">Pick a set.</h1>

      <div className="mt-8 grid gap-px border border-ls-ink bg-ls-ink sm:grid-cols-2">
        <SetCard
          href="/bank/session?kind=mixed"
          plate="Mixed"
          title={`${SET_RULES.MIXED_SIZE} questions across the paper`}
          detail="Weighted like the real exam, fresh questions first."
          primary
        />
        <SetCard
          href="/bank/session?kind=review"
          plate="Review"
          title={t.totals.due > 0 ? `${Math.min(t.totals.due, SET_RULES.REVIEW_SIZE)} due reviews` : 'Nothing due'}
          detail={
            t.totals.due > 0
              ? 'The questions you are about to forget, most overdue first.'
              : 'Misses come back here on a spaced schedule.'
          }
          disabled={t.totals.due === 0}
        />
      </div>

      <section aria-labelledby="sections-h" className="mt-12">
        <div className="flex items-baseline justify-between gap-4 border-b-2 border-ls-ink pb-3">
          <h2 id="sections-h" className="plate">
            Drill one section · {SET_RULES.SECTION_SIZE} questions
          </h2>
          <p className="plate hidden text-ls-graphite sm:block">Fresh left · Right on fresh</p>
        </div>
        <ul>
          {t.sections.map((s) => (
            <li key={s.id} className="border-b border-ls-rule">
              <Link
                href={`/bank/session?kind=section&section=${encodeURIComponent(s.id)}`}
                className="group grid grid-cols-[1fr_auto_auto] items-center gap-x-5 py-4 hover:bg-ls-paper sm:px-2"
              >
                <span className="text-[16px] font-medium">{s.title}</span>
                <span className="readout text-right text-[13px] text-ls-graphite">{n(Math.max(0, s.questions - s.seen))}</span>
                <span
                  className={cn(
                    'readout w-14 text-right text-[15px] font-semibold',
                    s.rate !== null && s.rate < t.passMark ? 'text-ls-pen' : 'text-ls-ink',
                  )}
                >
                  {s.rate === null ? '—' : `${s.rate}%`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function SetCard({
  href,
  plate,
  title,
  detail,
  primary,
  disabled,
}: {
  href: string;
  plate: string;
  title: string;
  detail: string;
  primary?: boolean;
  disabled?: boolean;
}) {
  const inner = (
    <>
      <span className="plate text-ls-graphite">{plate}</span>
      <span className="w-semi mt-3 block text-[24px] font-bold leading-tight">{title}</span>
      <span className="mt-2 block text-[15px] text-ls-graphite">{detail}</span>
      {!disabled && (
        <span
          className={cn(
            'mt-5 inline-flex h-12 items-center gap-2 px-5 text-[15px] font-semibold',
            primary ? 'bg-ls-ink text-ls-paper shadow-[3px_3px_0_0_rgb(var(--ls-mark))]' : 'border-[1.5px] border-ls-ink',
          )}
        >
          Start <ArrowRight aria-hidden className="h-4 w-4" />
        </span>
      )}
    </>
  );
  return disabled ? (
    <div className="bg-ls-paper p-6 opacity-70">{inner}</div>
  ) : (
    <Link href={href} className="bg-ls-paper p-6 hover:bg-ls-sheet">
      {inner}
    </Link>
  );
}
