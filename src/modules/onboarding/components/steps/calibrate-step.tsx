'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, OptionButton, OptionGroup, ProgressBar } from '@/components/ui';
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
      subtitle="Answer honestly — every answer tunes your path."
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
          {index === 0 && (
            <Button variant="ghost" size="sm" fullWidth onClick={onBack} disabled={pending}>
              Back
            </Button>
          )}
        </>
      }
    >
      {/* Progress bar */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-label text-text-muted">
            Question {index + 1} of {questions.length}
          </span>
          <span className="font-mono text-label text-text-muted">
            {Math.round(((index + 1) / questions.length) * 100)}%
          </span>
        </div>
        <ProgressBar
          value={Math.round(((index + 1) / questions.length) * 100)}
          label={`Question ${index + 1} of ${questions.length}`}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={q.id}
          initial={reduced ? false : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduced ? undefined : { opacity: 0, x: -24 }}
          transition={{ duration: 0.28, ease: [0.2, 0.6, 0.2, 1] }}
          className="flex flex-col gap-4"
        >
          <p className="text-body font-semibold text-text" id={`cal-q-${q.id}`}>
            {q.stem}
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
                  {opt}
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
                    {q.explanation}
                  </p>
                )}

                {distractorNote && (
                  <p className="text-[14px] leading-normal text-text-secondary">
                    <span className="font-semibold text-text">Why your choice is a common mistake: </span>
                    {distractorNote}
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
    </StepShell>
  );
}
