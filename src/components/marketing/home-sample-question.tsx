'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { Button, OptionButton, OptionGroup } from '@/components/ui';
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import { cn } from '@/lib/utils';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { FUNNEL_QUESTIONS } from '@/data/funnel-questions';
import type { Variants } from 'framer-motion';
import { EASE_MACHINE, EASE_PRESS, reduce } from './motion';

/** §4.4 verdict beats — panel presses in, teaching staggers, edge strikes. */
const verdictPanel: Variants = {
  initial: { opacity: 0, y: 12 },
  enter: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: EASE_PRESS, when: 'beforeChildren', staggerChildren: 0.06 },
  },
};
const verdictLine: Variants = {
  initial: { opacity: 0, y: 6 },
  enter: { opacity: 1, y: 0, transition: { duration: 0.25, ease: EASE_MACHINE } },
};
const verdictEdge: Variants = {
  initial: { scaleY: 0 },
  enter: { scaleY: 1, transition: { duration: 0.3, ease: EASE_MACHINE, delay: 0.1 } },
};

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
    // A CASED INSTRUMENT (Direction A): machined header strip carrying the
    // spec-plate legend, raised body — the same hardware language as the
    // Control Room's instrument docks.
    <div className="mx-auto flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-surface-1 shadow-lg">
      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-2 px-5 py-2.5 sm:px-6">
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

      <div className="flex flex-col gap-5 p-5 sm:p-8">
      <p className="text-body-lg font-semibold text-text" id="home-sample-stem">
        <TechnicalText text={QUESTION.stem} />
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
              <TechnicalText text={opt} />
            </OptionButton>
          );
        })}
      </OptionGroup>

      {/* THE VERDICT — three beats, ≤0.55s total, a machine responding (not a
          performance): the option press (CSS) → the panel presses in with its
          teaching staggering line by line, CTA last (heat lands last) → the
          edge rule strikes down the left flank. Reset is instant (no exit
          theater). Mount is user-initiated within 500ms of the tap → CLS-exempt. */}
      <AnimatePresence>
        {revealed && (
          <motion.div
            key="feedback"
            initial="initial"
            animate="enter"
            variants={reduced ? reduce(verdictPanel) : verdictPanel}
            className={cn(
              'relative flex flex-col gap-3 overflow-hidden rounded-md py-3 pl-[19px] pr-4',
              correct ? 'bg-success-soft' : 'bg-accent-soft',
            )}
            role="status"
          >
            <motion.span
              aria-hidden="true"
              variants={reduced ? reduce(verdictEdge) : verdictEdge}
              className={cn(
                'absolute inset-y-0 left-0 w-[3px] origin-top',
                correct ? 'bg-success' : 'bg-accent',
              )}
            />
            <motion.p
              variants={reduced ? reduce(verdictLine) : verdictLine}
              className="text-body font-semibold text-text"
            >
              {correct
                ? 'Solid — and notice you still get the full breakdown, not just a checkmark.'
                : "Good — that's a known trap, and here's exactly why it caught you."}
            </motion.p>
            <motion.p
              variants={reduced ? reduce(verdictLine) : verdictLine}
              className="text-[14px] leading-normal text-text-secondary"
            >
              <span className="font-semibold text-text">Why the correct answer is right: </span>
              <TechnicalBlock text={QUESTION.explanation} />
            </motion.p>
            {distractorNote && (
              <motion.p
                variants={reduced ? reduce(verdictLine) : verdictLine}
                className="text-[14px] leading-normal text-text-secondary"
              >
                <span className="font-semibold text-text">
                  Why your specific choice is a common mistake:{' '}
                </span>
                <TechnicalText text={distractorNote} />
              </motion.p>
            )}
            <motion.p
              variants={reduced ? reduce(verdictLine) : verdictLine}
              className="text-[14px] leading-normal text-text-muted"
            >
              A score report tells you <em>that</em> you missed it. Teaching tells you{' '}
              <em>why</em> — for every wrong answer, on every question.
            </motion.p>
            <motion.div variants={reduced ? reduce(verdictLine) : verdictLine} className="mt-1 sm:self-start">
              <Button asChild size="lg">
                <Link href="/onboarding">Start free — get your full path</Link>
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {!revealed && (
        <p className="text-[13px] text-text-muted">
          Tap an answer — wrong answers teach here, they don&apos;t just score.
        </p>
      )}
      </div>
    </div>
  );
}
