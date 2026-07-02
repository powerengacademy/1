'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { CONTENT_FACTS, PRICES_CAD, formatCount } from '@/contracts';
import type { ClassLevel } from '@/contracts';
import {
  INCUMBENT_PRICE_PER_PAPER_CAD,
  INCUMBENT_THIRD_CLASS_CAD,
} from '@/modules/payments/pricing';
import { StepShell } from '../step-shell';

/**
 * Step 5 — PLAN SELECTION (Paper Pass model, spec Domain 1).
 *
 * Three plates, center-stage layout on desktop (compromise effect):
 *   Left   — Free ($0)          → quiet iron inset, see the platform
 *   Center — Paper Pass (HERO)  → the exact paper, one-time, theirs until they pass
 *   Right  — All-Access $109/mo → rent everything monthly; NO pass guarantee
 *
 * "ACCESS UNTIL YOU PASS" is the headline promise and stays EXCLUSIVE to the
 * Pass — the monthly plate carries the ~4-month breakeven line so the rent
 * option itself argues for the Pass. Mobile stacks Paper Pass first (primacy).
 */

const FREE_FEATURES = [
  'Your first lesson — free',
  'See your full learning path',
  'Take the placement diagnostic',
] as const;

const PAID_FEATURES = [
  `${formatCount(CONTENT_FACTS.lessonCount)} guided lessons — the complete path from foundation to exam-ready`,
  `${formatCount(CONTENT_FACTS.questionCount)} original questions, every answer key audited`,
  'Your tutor, the Chief — knows your weak spots, available at every step',
  `Full exam simulation — ${CONTENT_FACTS.examSimQuestions} questions, real SOPEEC weighting, open-book`,
  'Honest readiness score — tells you when you\'re genuinely ready to sit',
] as const;

const ALL_ACCESS_FEATURES = [
  'Everything, every class — all lessons, the full bank, the simulator',
  'The Chief at full throttle — 400 messages a day',
  'Cancel anytime, month to month',
] as const;

interface PriceStepProps {
  weeksToReady: number;
  targetClassName: string;
  targetClass?: ClassLevel | null;
  /** The exact paper they picked in step 1 — the promise is about PASSING IT. */
  paperCode?: string | null;
  onSelectPlan: (plan: 'free' | 'paid' | 'all_access') => void;
}

export function PriceStep({ weeksToReady, targetClassName, targetClass, paperCode, onSelectPlan }: PriceStepProps) {
  // Paper Pass price by class (4th = $399, 3rd = $449, fallback $399).
  const paperPassPrice =
    targetClass && targetClass in PRICES_CAD.PAPER_PASS
      ? PRICES_CAD.PAPER_PASS[targetClass as keyof typeof PRICES_CAD.PAPER_PASS]
      : PRICES_CAD.PAPER_PASS['4th'];

  return (
    // Fix 1: StepShell (stepIndex 6) carries the shared counter + rail; the bespoke
    // "Step 6 of 7" label is gone.
    <StepShell
      stepIndex={6}
      eyebrow="Your plan"
      // The promise names what they actually chose: passing THEIR paper —
      // "your {class} ticket" was false for a single-paper purchase (founder).
      title={
        paperCode ? (
          <>
            You&apos;re <em className="not-italic text-accent-bright">{weeksToReady} weeks</em> from
            passing Paper {paperCode}.
          </>
        ) : (
          <>
            You&apos;re <em className="not-italic text-accent-bright">{weeksToReady} weeks</em> from
            passing your {targetClassName} exam.
          </>
        )
      }
      subtitle="Choose how you want to start. No credit card required."
    >
      <AnchorStrip paperPassPrice={paperPassPrice} />

      {/* MICRO-SEGMENTATION (one question, not a quiz): drill-only intent
          branches to the Practice Subscription BEFORE parsing the tiers —
          placed right after the anchor teaches cost, before the choice-set.
          Quiet mono row: it must never compete with the one hot action. */}
      <Link
        href="/subscribe"
        className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-on-iron/15 bg-on-iron/5 px-4 py-2.5 transition-colors hover:bg-on-iron/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
      >
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
          Just want practice questions, not the full paper?
        </span>
        <span className="text-[14px] font-medium text-on-iron">
          The Practice Subscription — ${PRICES_CAD.PRACTICE_MONTHLY}/mo →
        </span>
      </Link>

      {/* Plates — DOM order PAID FIRST: mobile stacks Paper Pass on top (primacy +
          first keyboard stop), then All-Access, then Free. Desktop reorders to
          Free | Paper Pass | All-Access so the hero sits center-stage. */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-3 lg:items-stretch lg:gap-5">
        {/* Paper Pass plate — THE lit instrument, the one hot action. */}
        <div
          className={[
            'relative flex flex-col gap-5 rounded-2xl border-2 border-accent bg-surface-1 px-6 pb-0 pt-8 lg:order-2',
            'shadow-[0_0_0_4px_var(--color-accent-soft),0_4px_24px_rgba(194,65,12,0.15)]',
          ].join(' ')}
        >
          {/* "ACCESS UNTIL YOU PASS" badge — pt-8 on card ensures content clears it.
              Opaque backdrop: the Badge's soft (translucent) fill let the card's
              2px accent border strike straight through the text. */}
          <span className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 rounded-pill bg-surface-1 px-0.5">
            <Badge tone="live" mono className="whitespace-nowrap">
              ACCESS UNTIL YOU PASS
            </Badge>
          </span>

          <div className="flex flex-col gap-1">
            <span className="font-mono text-label uppercase tracking-label text-accent">
              Paper Pass
            </span>
            <div className="flex items-baseline gap-1.5">
              <p className="font-mono text-4xl font-bold text-text">${paperPassPrice}</p>
            </div>
            <p className="text-label text-text-muted">one payment · no monthly clock</p>
          </div>

          <ul className="flex flex-1 flex-col gap-2">
            {PAID_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-body text-text-secondary">
                <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                {f}
              </li>
            ))}
          </ul>

          <Button fullWidth size="lg" onClick={() => onSelectPlan('paid')}>
            Get the Paper Pass &rarr;
          </Button>

          {/* The guarantee engraved into the hardware — the promise already
              published on the marketing page, closing the plate's bottom edge. */}
          <div className="-mx-6 mt-1 rounded-b-xl border-t border-border bg-surface-2 px-6 py-3">
            <p className="font-mono text-[10px] uppercase leading-relaxed tracking-[0.16em] text-text-secondary">
              Fail the sitting? Show us the result —{' '}
              <span className="text-success-text">access reopens free.</span>
            </p>
          </div>
        </div>

        {/* All-Access plate — the monthly alternative, paper but UNLIT (no accent
            border, ghost CTA). Its own breakeven line argues for the Pass: the
            compromise effect works because the rent option is genuinely good AND
            visibly worse on the one axis that matters (yours until you pass). */}
        <div className="flex flex-col gap-5 rounded-2xl border border-border bg-surface-1 px-6 pb-0 pt-6 lg:order-3">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-label uppercase tracking-label text-text-secondary">
              All-Access
            </span>
            <div className="flex items-baseline gap-1.5">
              <p className="font-mono text-4xl font-bold text-text">
                ${PRICES_CAD.ALL_ACCESS_MONTHLY}
              </p>
              <span className="text-label text-text-muted">/ mo</span>
            </div>
            <p className="text-label text-text-muted">rent the whole academy monthly</p>
          </div>

          <ul className="flex flex-1 flex-col gap-2">
            {ALL_ACCESS_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-body text-text-secondary">
                <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                {f}
              </li>
            ))}
            <li className="flex items-start gap-2 text-body text-text-muted">
              <X aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
              <span className="line-through decoration-text-muted/50">
                Access-until-you-pass guarantee
              </span>
            </li>
          </ul>

          <Button fullWidth variant="ghost" onClick={() => onSelectPlan('all_access')}>
            Go All-Access &rarr;
          </Button>

          {/* The breakeven engraving — four months of rent buys the Pass outright. */}
          <div className="-mx-6 mt-1 rounded-b-xl border-t border-border bg-surface-2 px-6 py-3">
            <p className="font-mono text-[10px] uppercase leading-relaxed tracking-[0.16em] text-text-secondary">
              ~4 months of rent = one Paper Pass —{' '}
              <span className="text-text">the Pass is yours until you pass.</span>
            </p>
          </div>
        </div>

        {/* Free plate — demoted to a quiet iron inset; one saturation on screen. */}
        <div className="flex flex-col gap-5 rounded-2xl border border-on-iron/15 bg-on-iron/5 p-6 lg:order-1">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-label uppercase tracking-label text-on-iron-muted">
              Free
            </span>
            <p className="font-mono text-3xl font-bold text-on-iron">$0</p>
            <p className="text-label text-on-iron-muted">no card required</p>
          </div>

          <ul className="flex flex-1 flex-col gap-2">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-[14px] text-on-iron-muted">
                <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-on-iron-muted" />
                {f}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => onSelectPlan('free')}
            className="h-12 w-full rounded-btn border border-on-iron/25 font-medium text-on-iron transition-colors hover:border-accent-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
          >
            Start free &rarr;
          </button>
        </div>
      </div>

      <p className="text-center text-[14px] leading-normal text-on-iron-muted">
        Start free — see your path and try a real lesson before you pay anything.
      </p>
    </StepShell>
  );
}

/**
 * The price anchor engraved on iron ABOVE the ask — all three figures from
 * constants, nothing fabricated. (ControlBand StripCell pattern.)
 */
function AnchorStrip({ paperPassPrice }: { paperPassPrice: number }) {
  return (
    <dl className="grid border-y border-on-iron/10 sm:grid-cols-3">
      {(
        [
          ['Elsewhere', `$${INCUMBENT_PRICE_PER_PAPER_CAD}+ / paper`, false],
          ['A full 3rd class', `$${INCUMBENT_THIRD_CLASS_CAD.toLocaleString('en-CA')} in textbooks`, false],
          ['Here', `$${paperPassPrice} · until you pass`, true],
        ] as const
      ).map(([label, value, hot]) => (
        <div
          key={label}
          className="border-t border-on-iron/10 px-1 py-3 font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted first:border-t-0 sm:border-t-0 sm:[&+div]:border-l sm:[&+div]:border-on-iron/10"
        >
          <dt className="inline">{label} </dt>
          <dd className={`inline font-semibold ${hot ? 'text-accent-bright' : 'text-on-iron'}`}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
