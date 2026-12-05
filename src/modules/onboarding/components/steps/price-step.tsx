'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { Nameplate } from '@/components/ui';
import { cn } from '@/lib/utils';
import { CONTENT_FACTS, PAPER_META, PRICES_CAD, type ClassLevel, type PaperCode } from '@/contracts';
import { paperPassPrice, quoteBankPlans } from '@/modules/payments/pricing';
import { CHECKED_SUFFIX, MARKET_FACTS } from '@/modules/marketing/market-facts';
import { StepShell } from '../step-shell';

/**
 * Step 6: THE OFFER (bank first, docs/BUSINESS_PLAN.md).
 *
 * Primary: the Question Bank for the exact paper they picked, quoted for THEIR
 * exam date (quoteBankPlans recommends the cheaper cadence, even when that's the
 * lower-revenue monthly plan). Secondary: continue free. The Academy is one small
 * line for anyone who already knows they want lessons.
 */
export type FunnelPlan = 'free' | 'bank_monthly' | 'bank_season';

interface PriceStepProps {
  targetClass?: ClassLevel | null;
  /** The exact paper they picked in step 1. */
  paperCode?: PaperCode | null;
  /** Exam date (YYYY-MM-DD) if they gave one. */
  targetDate?: string;
  /** Today (YYYY-MM-DD) in the learner's zone. */
  today: string;
  onSelectPlan: (plan: FunnelPlan) => void;
}

const DAY_MS = 86_400_000;

function daysBetween(fromIso: string, toIso: string): number | null {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const d = Math.round((b - a) / DAY_MS);
  return d > 0 ? d : null;
}

export function PriceStep({ targetClass, paperCode, targetDate, today, onSelectPlan }: PriceStepProps) {
  const days = targetDate ? daysBetween(today, targetDate) : null;
  const quote = quoteBankPlans(days);
  const [cadence, setCadence] = React.useState<'monthly' | 'season'>(quote.recommended);
  const paperLabel = paperCode ?? 'your paper';
  const academyPrice = targetClass ? paperPassPrice(targetClass) : null;
  const pe101 = MARKET_FACTS.pe101;
  const span = `${quote.months} month${quote.months === 1 ? '' : 's'}`;

  const options = [
    {
      key: 'monthly' as const,
      name: 'Monthly',
      price: `$${PRICES_CAD.PRACTICE_MONTHLY}/mo`,
      total: quote.monthlyTotalCad,
    },
    {
      key: 'season' as const,
      name: 'Exam Season',
      price: `$${PRICES_CAD.PRACTICE_QUARTERLY} per 3 months`,
      total: quote.seasonTotalCad,
    },
  ];

  return (
    <StepShell
      stepIndex={6}
      eyebrow="Your plan"
      title={<>The {paperLabel} bank, priced to your exam.</>}
      subtitle={
        days !== null
          ? `Your exam is about ${span} out. Here's what each way of paying costs to get you there.`
          : `No exam date yet, so this is priced for a typical ${span} of study. Add your date later and we'll re-quote.`
      }
    >
      <div className="relative overflow-hidden rounded-lg bg-surface-1 text-text">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-hivis" />
        <div className="flex flex-col gap-5 p-5 pt-6 sm:p-6 sm:pt-7">
          <div className="flex flex-wrap items-center gap-3">
            {paperCode && <Nameplate>{paperCode}</Nameplate>}
            <div className="flex flex-col">
              <span className="font-serif text-[22px] font-bold leading-tight">Question Bank</span>
              {paperCode && <span className="text-[14px] text-text-secondary">{PAPER_META[paperCode].subject}</span>}
            </div>
          </div>

          <ul className="flex flex-col gap-2 text-[15px] text-text-secondary">
            {[
              `Every verified ${paperLabel} question, each one explained`,
              `${CONTENT_FACTS.examSimQuestions}-question timed mocks, weighted like the real paper`,
              'A readiness number that trusts first-time answers over repeats',
              'Switch to your next paper free. Cancel from your account.',
            ].map((f) => (
              <li key={f} className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                {f}
              </li>
            ))}
          </ul>

          <div role="radiogroup" aria-label="How do you want to pay?" className="grid gap-2 sm:grid-cols-2">
            {options.map((o) => {
              const sel = cadence === o.key;
              const cheaper = quote.recommended === o.key && quote.savingsCad > 0;
              return (
                <button
                  key={o.key}
                  type="button"
                  role="radio"
                  aria-checked={sel}
                  tabIndex={sel ? 0 : -1}
                  onKeyDown={(e) => {
                    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) {
                      e.preventDefault();
                      setCadence(o.key === 'monthly' ? 'season' : 'monthly');
                    }
                  }}
                  onClick={() => setCadence(o.key)}
                  className={cn(
                    'flex min-h-[76px] flex-col gap-1 rounded-md border px-4 py-3 text-left transition-colors',
                    'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2',
                    sel ? 'border-accent bg-accent-soft' : 'border-border bg-surface-1 hover:border-accent',
                  )}
                >
                  <span className="flex items-center gap-2 text-[15px] font-semibold">
                    {o.name}
                    {cheaper && (
                      <span className="rounded-xs bg-hivis px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-text">
                        Cheaper for you
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-[13px] tabular-nums text-text-secondary">{o.price}</span>
                  <span className="font-mono text-[13px] tabular-nums text-text">
                    ${o.total} to exam day
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onSelectPlan(cadence === 'monthly' ? 'bank_monthly' : 'bank_season')}
            className="inline-flex h-14 w-full items-center justify-center rounded-btn bg-hivis px-6 text-[17px] font-semibold text-text transition-colors hover:bg-hivis-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            Get the {paperLabel} bank, {cadence === 'monthly' ? `$${PRICES_CAD.PRACTICE_MONTHLY}/mo` : `$${PRICES_CAD.PRACTICE_QUARTERLY}`}
          </button>
          <p className="text-[13px] leading-relaxed text-text-muted">
            For comparison, {pe101.name} lists practice exams at CA${pe101.practiceMonthlyPerPaperCad} a month
            per paper ({CHECKED_SUFFIX}).
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSelectPlan('free')}
        className="flex min-h-[56px] w-full flex-col items-center justify-center rounded-btn border border-on-iron/30 px-5 py-2 text-on-iron transition-colors hover:border-on-iron/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
      >
        <span className="text-[16px] font-semibold">Continue free</span>
        <span className="text-[13px] text-on-iron-muted">Keep your readiness number and the first lesson. No card.</span>
      </button>

      {academyPrice && (
        <p className="text-center text-[14px] text-on-iron-muted">
          Want guided lessons and a tutor too? The {paperLabel} Academy is ${academyPrice}, one payment.{' '}
          <Link
            href="/pricing#academy"
            className="font-semibold text-on-iron underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright"
          >
            See the Academy
          </Link>
        </p>
      )}
    </StepShell>
  );
}
