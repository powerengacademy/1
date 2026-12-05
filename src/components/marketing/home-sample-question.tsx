'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { Nameplate, OptionButton, OptionGroup } from '@/components/ui';
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import { cn } from '@/lib/utils';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { FUNNEL_QUESTIONS } from '@/data/funnel-questions';
import type { Variants } from 'framer-motion';
import { EASE_MACHINE, EASE_PRESS, reduce } from './motion';
import { FreeCheckLink } from './cta';

const verdictPanel: Variants = {
  initial: { opacity: 0, y: 10 },
  enter: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: EASE_PRESS, when: 'beforeChildren', staggerChildren: 0.05 },
  },
};
const verdictLine: Variants = {
  initial: { opacity: 0, y: 6 },
  enter: { opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE_MACHINE } },
};

/**
 * The hero's answerable sample question (BRAND_V3 §4: try before signup).
 * Answering it is the visitor's first micro-commitment; the result screen
 * explains the right answer AND the specific wrong one they picked, then hands
 * them to the free check. The item is the funnel's illustrative 4A sample,
 * labelled as a sample, never presented as a real exam question.
 */
const QUESTION = FUNNEL_QUESTIONS['4A'];
const letter = (i: number) => String.fromCharCode(65 + i);

export function HomeSampleQuestion({ className }: { className?: string }) {
  const reduced = useReducedMotionSafe();
  const [selected, setSelected] = React.useState<number | null>(null);
  const revealed = selected !== null;
  const correct = selected === QUESTION.answerIndex;
  const distractorNote = selected !== null && !correct ? QUESTION.distractorNotes[selected] : null;
  const v = (x: Variants) => (reduced ? reduce(x) : x);

  const choose = (i: number) => {
    if (revealed) return;
    setSelected(i);
  };

  return (
    <div
      className={cn(
        'flex w-full flex-col overflow-hidden rounded-lg border border-border bg-surface-1 text-text',
        className,
      )}
    >
      <div className="flex min-h-12 items-center justify-between gap-3 border-b border-border bg-surface-2 px-4 sm:px-5">
        <div className="flex items-center gap-2.5">
          <Nameplate size="sm">{QUESTION.paper}</Nameplate>
          <span className="text-[13px] font-medium text-text-secondary">Sample question</span>
        </div>
        {revealed ? (
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-[13px] font-medium text-accent underline underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent"
          >
            <RotateCcw size={13} aria-hidden="true" />
            Reset
          </button>
        ) : (
          <span className="font-mono text-[12px] text-text-muted">Tap an answer</span>
        )}
      </div>

      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <p className="text-[17px] font-semibold leading-snug text-text" id="home-sample-stem">
          <TechnicalText text={QUESTION.stem} />
        </p>

        <OptionGroup label="Answer choices" aria-labelledby="home-sample-stem">
          {QUESTION.options.map((opt, oi) => (
            <OptionButton
              key={oi}
              optionKey={letter(oi)}
              selected={selected === oi}
              state={
                selected === null
                  ? undefined
                  : oi === QUESTION.answerIndex
                    ? 'correct'
                    : oi === selected
                      ? 'wrong'
                      : undefined
              }
              disabled={revealed}
              onClick={() => choose(oi)}
            >
              <TechnicalText text={opt} />
            </OptionButton>
          ))}
        </OptionGroup>

        <AnimatePresence>
          {revealed && (
            <motion.div
              key="verdict"
              initial="initial"
              animate="enter"
              variants={v(verdictPanel)}
              role="status"
              className="flex flex-col gap-3"
            >
              <motion.div
                variants={v(verdictLine)}
                className={cn(
                  'flex flex-col gap-2 border-l-[3px] py-1 pl-3.5',
                  correct ? 'border-success' : 'border-danger',
                )}
              >
                <p className="text-[15px] font-semibold text-text">
                  {correct
                    ? `${letter(QUESTION.answerIndex)} is right.`
                    : `Not ${letter(selected!)}. The answer is ${letter(QUESTION.answerIndex)}.`}
                </p>
                <p className="text-[14px] leading-relaxed text-text-secondary">
                  <TechnicalBlock text={QUESTION.explanation} />
                </p>
                {distractorNote && (
                  <p className="text-[14px] leading-relaxed text-text-secondary">
                    <span className="font-semibold text-text">Why {letter(selected!)} catches people: </span>
                    <TechnicalText text={distractorNote} />
                  </p>
                )}
              </motion.div>
              <motion.div
                variants={v(verdictLine)}
                className="flex flex-col gap-3 rounded-md bg-surface-2 p-4"
              >
                <p className="text-[14px] leading-relaxed text-text">
                  Every question in the bank comes with this. The free check runs you through a short
                  set like it and gives you a readiness number before you pay anything.
                </p>
                <FreeCheckLink size="md" className="w-full sm:w-auto sm:self-start" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
