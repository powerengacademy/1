'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { PRICES_CAD } from '@/contracts';
import { quoteBankPlans, type BankPlanQuote } from '@/modules/payments/pricing';

/**
 * "When's your exam?" -> what the Question Bank would actually cost THIS learner
 * through exam day, monthly vs Exam Season, and which one is cheaper. Honest by
 * construction: it recommends the cheaper cadence even when that is the
 * lower-revenue monthly plan (quoteBankPlans owns that rule).
 *
 * The date input works without JS as a plain field; the quote renders a sensible
 * default (a typical 3-month prep) until a date is picked, so SSR and the first
 * client paint match.
 */

const DAY_MS = 86_400_000;

/** Whole days from local today to a YYYY-MM-DD date (null when blank/invalid/past). */
export function daysUntil(isoDate: string, now: Date = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  const target = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((target - today) / DAY_MS);
  return days > 0 ? days : null;
}

/** One plain sentence explaining the quote. No adjectives, just the arithmetic. */
export function quoteSentence(q: BankPlanQuote, hasDate: boolean): string {
  const span = `${q.months} month${q.months === 1 ? '' : 's'}`;
  const lead = hasDate ? `Your exam is about ${span} out.` : 'No date yet? Most people give a paper about 3 months.';
  if (q.savingsCad === 0) {
    return `${lead} Both cost $${q.monthlyTotalCad} to get you there, so take monthly. Less commitment.`;
  }
  if (q.recommended === 'season') {
    return `${lead} Exam Season gets you there for $${q.seasonTotalCad}. Paying monthly would cost $${q.monthlyTotalCad}.`;
  }
  return `${lead} Monthly gets you there for $${q.monthlyTotalCad}. Exam Season would cost $${q.seasonTotalCad}, so it isn't worth it for you.`;
}

export interface BankQuoteProps {
  /** Visual ground the widget sits on. */
  tone?: 'light' | 'iron';
  /** Show the "get this plan" link under the quote (off where the page has its own CTA). */
  showAction?: boolean;
  className?: string;
  /** id prefix for the label/input pair (two widgets on one page must not collide). */
  idPrefix?: string;
}

export function BankQuote({ tone = 'light', showAction = true, className, idPrefix = 'bank-quote' }: BankQuoteProps) {
  const [date, setDate] = React.useState('');
  const [min, setMin] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    setMin(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
  }, []);

  const days = daysUntil(date);
  const quote = quoteBankPlans(days);
  const iron = tone === 'iron';
  const inputId = `${idPrefix}-date`;

  const rows: { key: 'monthly' | 'season'; name: string; detail: string; total: number }[] = [
    {
      key: 'monthly',
      name: 'Monthly',
      detail: `$${PRICES_CAD.PRACTICE_MONTHLY} × ${quote.months}`,
      total: quote.monthlyTotalCad,
    },
    {
      key: 'season',
      name: 'Exam Season',
      detail: `$${PRICES_CAD.PRACTICE_QUARTERLY} × ${Math.ceil(quote.months / PRICES_CAD.PRACTICE_QUARTERLY_MONTHS)}`,
      total: quote.seasonTotalCad,
    },
  ];

  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-lg border p-5 sm:p-6',
        iron ? 'border-iron-700 bg-iron-800 text-on-iron' : 'border-border bg-surface-1 text-text',
        className,
      )}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className={cn('text-[15px] font-semibold', iron ? 'text-on-iron' : 'text-text')}>
          When is your exam?
        </label>
        <input
          id={inputId}
          type="date"
          value={date}
          min={min}
          onChange={(e) => setDate(e.target.value)}
          className={cn(
            'h-12 w-full rounded-md border px-3 font-mono text-[15px] tabular-nums focus-visible:outline-none focus-visible:ring-[3px]',
            iron
              ? 'border-iron-700 bg-iron text-on-iron [color-scheme:dark] focus-visible:ring-accent-bright'
              : 'border-border-strong bg-surface-1 text-text focus-visible:ring-accent',
          )}
        />
      </div>

      <dl
        className={cn('divide-y rounded-md border', iron ? 'divide-iron-700 border-iron-700' : 'divide-border border-border')}
        aria-live="polite"
      >
        {rows.map((r) => {
          const pick = quote.recommended === r.key;
          return (
            <div key={r.key} className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="flex flex-col">
                <span className="flex items-center gap-2 text-[15px] font-semibold">
                  {r.name}
                  {pick && (
                    <span
                      className={cn(
                        'rounded-xs px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em]',
                        'bg-hivis text-text',
                      )}
                    >
                      Cheaper for you
                    </span>
                  )}
                </span>
                <span className={cn('font-mono text-[12px] tabular-nums', iron ? 'text-on-iron-muted' : 'text-text-muted')}>
                  {r.detail}
                </span>
              </dt>
              <dd className={cn('font-mono text-[22px] font-bold tabular-nums', !pick && (iron ? 'text-on-iron-muted' : 'text-text-muted'))}>
                ${r.total}
              </dd>
            </div>
          );
        })}
      </dl>

      <p className={cn('text-[14px] leading-relaxed', iron ? 'text-on-iron-muted' : 'text-text-secondary')}>
        {quoteSentence(quote, days !== null)}
      </p>

      {showAction && (
        <Link
          href={`/subscribe?plan=${quote.recommended}`}
          className={cn(
            'inline-flex min-h-11 w-fit items-center rounded-sm text-[15px] font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px]',
            iron ? 'text-on-iron hover:text-white focus-visible:ring-accent-bright' : 'text-accent hover:text-accent-hover focus-visible:ring-accent',
          )}
        >
          {quote.recommended === 'season' ? 'Get Exam Season for your paper' : 'Get the bank monthly for your paper'}
        </Link>
      )}
    </div>
  );
}
