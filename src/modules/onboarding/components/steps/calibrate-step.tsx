'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, OptionButton, OptionGroup } from '@/components/ui';
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import {
  DIAGNOSTIC_QUESTIONS,
  isCorrect,
  type DiagnosticAnswer,
  type DiagnosticQuestion,
} from '@/modules/auth/diagnostic';
import { StepShell } from '../step-shell';
import { itemVariants, useReducedMotionSafe } from '../motion';

/**
 * Step 5 — CALIBRATE. The full diagnostic, one question at a time. Shows
 * specific teaching feedback after each answer: why the correct answer is
 * right, and (on a miss) why the chosen option is a common mistake.
 * Collected answers are passed to scoreDiagnostic — we wrap, never replace.
 */

export function CalibrateStep({
  firstName,
  onComplete,
  onBack,
  pending,
}: {
  firstName: string;
  onComplete: (answers: DiagnosticAnswer[]) => void;
  onBack: () => void;
  pending: boolean;
}) {
  const reduced = useReducedMotionSafe();
  const questions = DIAGNOSTIC_QUESTIONS;
  const [index, setIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, number>>({});
  const [revealed, setRevealed] = React.useState<number | null>(null);

  const q: DiagnosticQuestion = questions[index]!;
  const isLast = index === questions.length - 1;
  const selected = revealed;

  const choose = (oi: number): void => {
    if (revealed !== null) return;
    setRevealed(oi);
    setAnswers((prev) => ({ ...prev, [q.id]: oi }));
  };

  const next = (): void => {
    if (isLast) {
      const payload: DiagnosticAnswer[] = Object.entries(answers).map(
        ([questionId, selectedIndex]) => ({ questionId, selectedIndex }),
      );
      onComplete(payload);
      return;
    }
    setIndex((i) => i + 1);
    setRevealed(null);
  };

  const correct = revealed !== null && isCorrect(q, revealed);
  const distractorNote =
    revealed !== null && !correct && q.distractorNotes
      ? (q.distractorNotes[revealed] ?? null)
      : null;

  return (
    <StepShell
      stepIndex={3}
      eyebrow="Calibrating your baseline"
      title={
        firstName.trim()
          ? `Let's see where you're starting, ${firstName.trim()}.`
          : "Let's see where you're starting."
      }
      subtitle="Answer honestly — these readings set your baseline, so you can see real movement from day one."
      footer={
        <>
          <Button
            size="lg"
            fullWidth
            disabled={revealed === null || pending}
            loading={pending && isLast}
            onClick={next}
          >
            {isLast ? 'Build my path' : 'Next question'}
          </Button>
          {/* Zeigarnik pull — the readings left, engraved under the one action. */}
          {revealed !== null && (
            <p className="text-center font-mono text-[11px] tracking-[0.08em] text-on-iron-muted">
              {isLast
                ? 'Last reading — next, your needle gets set.'
                : `${questions.length - index - 1} readings to go`}
            </p>
          )}
          {index === 0 && (
            <button
              type="button"
              onClick={onBack}
              disabled={pending}
              className="inline-flex min-h-[44px] items-center justify-center self-center rounded-btn px-4 text-[14px] font-medium text-on-iron-muted transition-colors duration-fast hover:text-on-iron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron disabled:pointer-events-none disabled:opacity-50"
            >
              ← Back
            </button>
          )}
        </>
      }
    >
      <CalibrationMeter index={index} total={questions.length} revealed={revealed} />

      <AnimatePresence mode="wait">
        <motion.div
          key={q.id}
          initial={reduced ? false : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduced ? undefined : { opacity: 0, x: -24 }}
          transition={{ duration: 0.28, ease: [0.2, 0.6, 0.2, 1] }}
        >
          {/* The lit question card — the one bright object on the stage. */}
          <div className="flex flex-col gap-4 rounded-2xl bg-surface-1 p-5 shadow-lg sm:p-7">
            <p className="text-[17px] font-semibold leading-snug text-text" id={`cal-q-${q.id}`}>
              <TechnicalText text={q.stem} />
            </p>
            <OptionGroup label={`Question ${index + 1}`} aria-labelledby={`cal-q-${q.id}`}>
              {q.options.map((opt, oi) => {
                const state =
                  revealed === null
                    ? undefined
                    : oi === q.answerIndex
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
                    disabled={revealed !== null}
                    onClick={() => choose(oi)}
                  >
                    <TechnicalText text={opt} />
                  </OptionButton>
                );
              })}
            </OptionGroup>

            <AnimatePresence>
              {revealed !== null && (
                <motion.div
                  key="feedback"
                  variants={reduced ? undefined : itemVariants}
                  initial={reduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex flex-col gap-2.5 rounded-md border-l-[3px] px-4 py-3 ${
                    correct ? 'border-l-success bg-success-soft' : 'border-l-accent bg-accent-soft'
                  }`}
                  role="status"
                >
                  <p className="text-body font-semibold text-text">
                    {correct
                      ? 'Correct — solid foundation here.'
                      : 'Not quite — here is exactly the gap we will fix.'}
                  </p>

                  {q.explanation && (
                    <p className="text-[14px] leading-normal text-text-secondary">
                      <span className="font-semibold text-text">Why the correct answer is right: </span>
                      <TechnicalBlock text={q.explanation} />
                    </p>
                  )}

                  {distractorNote && (
                    <p className="text-[14px] leading-normal text-text-secondary">
                      <span className="font-semibold text-text">Why your choice is a common mistake: </span>
                      <TechnicalText text={distractorNote} />
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </AnimatePresence>
    </StepShell>
  );
}

/**
 * CalibrationMeter — the goal-gradient instrument, engraved directly on iron.
 * One segment per reading; marks fill as answers log, pulling toward the end.
 */
function CalibrationMeter({
  index,
  total,
  revealed,
}: {
  index: number;
  total: number;
  revealed: number | null;
}) {
  const filled = index + (revealed !== null ? 1 : 0);
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-on-iron-muted">
          Reading {index + 1} / {total}
        </span>
        <span className="font-mono text-[11px] tracking-[0.18em] text-on-iron">
          {filled} logged
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={filled}
        aria-label={`Question ${index + 1} of ${total}`}
        className="mt-2 grid gap-1"
        style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }}
      >
        {Array.from({ length: total }, (_, i) => (
          <div
            key={i}
            className={`h-1.5 rounded-[2px] ${
              i < filled ? 'bg-accent-bright' : i === index && revealed === null ? 'bg-on-iron/25' : 'bg-iron-700'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
