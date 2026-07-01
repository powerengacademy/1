'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { Button, OptionButton, OptionGroup } from '@/components/ui';
import { cn } from '@/lib/utils';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { FUNNEL_QUESTIONS } from '@/data/funnel-questions';

/**
 * HomeSampleQuestion — SHOW the teaching, don't describe it (the competitor
 * demos their product twice on their homepage; we previously only talked).
 *
 * One SOPEEC-style sample (the same illustrative 4A item the funnel's hook step
 * already shows anonymous visitors — honestly labeled, never presented as a
 * real exam question). Tap an answer → instant reveal with the full teaching
 * loop: why the right answer is right AND why the choice you actually made is
 * a known trap — the per-distractor feedback a static sample question can't do.
 */

const QUESTION = FUNNEL_QUESTIONS['4A'];

export function HomeSampleQuestion() {
  const reduced = useReducedMotionSafe();
  const [selected, setSelected] = React.useState<number | null>(null);
  const revealed = selected !== null;
  const correct = selected === QUESTION.answerIndex;
  const distractorNote =
    selected !== null && !correct ? QUESTION.distractorNotes[selected] : null;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 rounded-2xl border border-border bg-surface-1 p-6 shadow-card sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-label uppercase tracking-label text-text-muted">
          Paper 4A · SOPEEC-style sample
        </span>
        {revealed && (
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium text-accent underline underline-offset-4"
          >
            <RotateCcw size={14} aria-hidden="true" />
            Try again
          </button>
        )}
      </div>

      <p className="text-body-lg font-semibold text-text" id="home-sample-stem">
        {QUESTION.stem}
      </p>

      <OptionGroup label="Answer choices" aria-labelledby="home-sample-stem">
        {QUESTION.options.map((opt, oi) => {
          const state =
            selected === null
              ? undefined
              : oi === QUESTION.answerIndex
                ? 'correct'
                : oi === selected
                  ? 'wrong'
                  : undefined;
          return (
            <OptionButton
              key={oi}
              optionKey={String.fromCharCode(65 + oi)}
              selected={selected === oi}
              state={state}
              disabled={revealed}
              onClick={() => !revealed && setSelected(oi)}
            >
              {opt}
            </OptionButton>
          );
        })}
      </OptionGroup>

      <AnimatePresence>
        {revealed && (
          <motion.div
            key="feedback"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className={cn(
              'flex flex-col gap-3 rounded-md border-l-[3px] px-4 py-3',
              correct ? 'border-l-success bg-success-soft' : 'border-l-accent bg-accent-soft',
            )}
            role="status"
          >
            <p className="text-body font-semibold text-text">
              {correct
                ? 'Solid — and notice you still get the full breakdown, not just a checkmark.'
                : "Good — that's a known trap, and here's exactly why it caught you."}
            </p>
            <p className="text-[14px] leading-normal text-text-secondary">
              <span className="font-semibold text-text">Why the correct answer is right: </span>
              {QUESTION.explanation}
            </p>
            {distractorNote && (
              <p className="text-[14px] leading-normal text-text-secondary">
                <span className="font-semibold text-text">
                  Why your specific choice is a common mistake:{' '}
                </span>
                {distractorNote}
              </p>
            )}
            <p className="text-[14px] leading-normal text-text-muted">
              A score report tells you <em>that</em> you missed it. Teaching tells you{' '}
              <em>why</em> — for every wrong answer, on every question.
            </p>
            <Button asChild size="lg" className="mt-1 sm:self-start">
              <Link href="/onboarding">Start free — get your full path</Link>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {!revealed && (
        <p className="text-[13px] text-text-muted">
          Tap an answer — wrong answers teach here, they don&apos;t just score.
        </p>
      )}
    </div>
  );
}
