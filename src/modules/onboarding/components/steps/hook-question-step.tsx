'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, OptionButton, OptionGroup } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { ClassLevel, PaperCode } from '@/contracts';
import { FUNNEL_QUESTIONS, getFunnelQuestion } from '@/data/funnel-questions';
import { StepShell } from '../step-shell';
import { useReducedMotionSafe } from '../motion';

/**
 * Step 1 — HOOK QUESTION. Shows one real SOPEEC-style exam question for the
 * learner's chosen PAPER. On wrong answer, shows why the correct answer is
 * right and why their specific choice is a common mistake.
 * The question is illustrative (unverified) — answering advances to the
 * diagnostic; the answer here is not scored.
 *
 * Fix 5: key off the exact paperCode (FUNNEL_QUESTIONS has all six papers), so
 * picking 4B shows the 4B question — not the class default. Falls back to the
 * class-keyed question only when no paper is known.
 */
export function HookQuestionStep({
  firstName,
  targetClass,
  paperCode,
  onContinue,
  onBack,
  pending,
}: {
  firstName: string;
  targetClass: ClassLevel;
  paperCode?: PaperCode | null;
  onContinue: () => void;
  onBack: () => void;
  pending: boolean;
}) {
  const reduced = useReducedMotionSafe();
  const question =
    (paperCode ? FUNNEL_QUESTIONS[paperCode] : undefined) ?? getFunnelQuestion(targetClass);
  const [selected, setSelected] = React.useState<number | null>(null);

  const revealed = selected !== null;
  const correct = revealed && selected === question.answerIndex;
  const distractorNote =
    revealed && !correct && selected !== null
      ? (question.distractorNotes[selected] ?? null)
      : null;

  const name = firstName.trim();

  return (
    <StepShell
      stepIndex={2}
      eyebrow={`${question.paper} · SOPEEC-style question`}
      title={
        name
          ? `Here's the kind of question you'll face, ${name}.`
          : "Here's the kind of question you'll face."
      }
      subtitle="Answer honestly — this isn't scored. It's the standard your real paper will hold you to."
      footer={
        <>
          <Button
            size="lg"
            fullWidth
            disabled={!revealed || pending}
            loading={pending}
            onClick={onContinue}
          >
            {revealed ? 'Build my starting baseline' : 'Choose an answer to continue'}
          </Button>
          <button
            type="button"
            onClick={onBack}
            disabled={pending}
            className="inline-flex min-h-[44px] items-center justify-center self-center rounded-btn px-4 text-[14px] font-medium text-text-secondary transition-colors duration-fast hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:opacity-50"
          >
            ← Change paper
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-body font-semibold text-text" id="hook-q-stem">
          {question.stem}
        </p>
        <OptionGroup label="Question options" aria-labelledby="hook-q-stem">
          {question.options.map((opt, oi) => {
            const state =
              selected === null
                ? undefined
                : oi === question.answerIndex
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
      </div>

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
                ? "Solid. That's the kind of question you'll face — and you got it right."
                : 'Good to know — this is exactly the kind of gap we close together.'}
            </p>

            <p className="text-[14px] leading-normal text-text-secondary">
              <span className="font-semibold text-text">Why the correct answer is right: </span>
              {question.explanation}
            </p>

            {distractorNote && (
              <p className="text-[14px] leading-normal text-text-secondary">
                <span className="font-semibold text-text">Why your choice is a common mistake: </span>
                {distractorNote}
              </p>
            )}

            {/* Name what they just experienced — the per-distractor note IS the
                product demo (the one thing a static sample question can't match). */}
            <p className="text-[14px] leading-normal text-text-muted">
              {correct
                ? 'The real paper stacks harder ones behind it — the free placement finds which topics would catch you.'
                : "That note answered the exact option you chose — not a generic explanation. That's how the Chief teaches."}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </StepShell>
  );
}
