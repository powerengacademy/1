'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { CONTENT_FACTS, PRICES_CAD, formatCount } from '@/contracts';
import type { ClassLevel } from '@/contracts';
import { INCUMBENT_PRICE_PER_PAPER_CAD } from '@/modules/payments/pricing';
import { StepShell } from '../step-shell';

/**
 * Step 5 — PLAN SELECTION (Paper Pass model, spec Domain 1).
 *
 * Two cards:
 *   Left  — Free ($0)      → start free, see the platform
 *   Right — Paper Pass     → the exact paper, one-time, theirs until they pass
 *
 * "ACCESS UNTIL YOU PASS" is the headline promise. Price is class-aware.
 * Cards stack (Free top, Paper Pass bottom) on mobile.
 */

const FREE_FEATURES = [
  'Your first lesson — free',
  'See your full learning path',
  'Take the placement diagnostic',
] as const;

const PAID_FEATURES = [
  `${formatCount(CONTENT_FACTS.lessonCount)} guided lessons — the complete path from foundation to exam-ready`,
  `${formatCount(CONTENT_FACTS.questionCount)} original questions, independently audited answer keys`,
  'Your tutor, the Chief — knows your weak spots, available at every step',
  `Full exam simulation — ${CONTENT_FACTS.examSimQuestions} questions, real SOPEEC weighting, open-book`,
  'Honest readiness score — tells you when you\'re genuinely ready to sit',
] as const;

interface PriceStepProps {
  weeksToReady: number;
  targetClassName: string;
  targetClass?: ClassLevel | null;
  onSelectPlan: (plan: 'free' | 'paid') => void;
}

export function PriceStep({ weeksToReady, targetClassName, targetClass, onSelectPlan }: PriceStepProps) {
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
      title={`You're ${weeksToReady} weeks from your ${targetClassName} ticket.`}
      subtitle="Choose how you want to start. No credit card required."
    >
      {/* Cards — mobile: stacked. Desktop: side by side */}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-stretch sm:gap-5">
        {/* Free card */}
        <div className="flex flex-1 flex-col gap-5 rounded-2xl border border-border bg-surface-1 p-6">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-label uppercase tracking-label text-text-muted">
              Free
            </span>
            <p className="font-mono text-4xl font-bold text-text">$0</p>
            <p className="text-label text-text-muted">no card required</p>
          </div>

          <ul className="flex flex-1 flex-col gap-2">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-body text-text-secondary">
                <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                {f}
              </li>
            ))}
          </ul>

          <Button variant="ghost" fullWidth onClick={() => onSelectPlan('free')}>
            Start free &rarr;
          </Button>
        </div>

        {/* Paper Pass card — highlighted */}
        <div
          className={[
            'relative flex flex-1 flex-col gap-5 rounded-2xl border-2 border-accent bg-surface-1 px-6 pb-6 pt-8',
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
            {/* Sourced conversion anchor (rank 11) — from a constant, never a literal. */}
            <p className="text-micro text-text-secondary">
              Competing prep runs ~${INCUMBENT_PRICE_PER_PAPER_CAD}+ per paper — for a textbook, no
              teaching, no help when you stall.
            </p>
          </div>

          <ul className="flex flex-1 flex-col gap-2">
            {PAID_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-body text-text-secondary">
                <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                {f}
              </li>
            ))}
          </ul>

          <Button fullWidth onClick={() => onSelectPlan('paid')}>
            Get the Paper Pass &rarr;
          </Button>
        </div>
      </div>

      <p className="text-center text-[14px] leading-normal text-text-muted">
        Start free — see your path and try a real lesson before you pay anything.
      </p>
    </StepShell>
  );
}
