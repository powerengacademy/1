'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, OptionButton, OptionGroup } from '@/components/ui';
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import { cn } from '@/lib/utils';
import type { ClassLevel, PaperCode } from '@/contracts';
import { FUNNEL_QUESTIONS, getFunnelQuestion } from '@/data/funnel-questions';
import { DIAGNOSTIC_QUESTIONS } from '@/modules/auth/diagnostic';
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
      eyebrow={`${question.paper} · SOPEEC-style — not scored`}
      title={
        name ? (
          <>
            Here&apos;s the question <em className="not-italic text-accent-bright">you&apos;ll face</em>,{' '}
            {name}.
          </>
        ) : (
          <>
            Here&apos;s the question <em className="not-italic text-accent-bright">you&apos;ll face</em>.
          </>
        )
      }
      subtitle="Answer honestly — this isn't scored. It's the standard your real paper will hold you to."
      meta={<SpecimenMeta paper={question.paper} />}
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
          {/* The open loop — exactly what the baseline costs. */}
          <p className="text-center font-mono text-[11px] tracking-[0.08em] text-on-iron-muted">
            Next: {DIAGNOSTIC_QUESTIONS.length} quick readings — one screen at a time
          </p>
          <button
            type="button"
            onClick={onBack}
            disabled={pending}
            className="inline-flex min-h-[44px] items-center justify-center self-center rounded-btn px-4 text-[14px] font-medium text-on-iron-muted transition-colors duration-fast hover:text-on-iron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron disabled:pointer-events-none disabled:opacity-50"
          >
            ← Change paper
          </button>
        </>
      }
    >
      {/* THE lit specimen card — the one bright object on the dark stage. */}
      <div className="overflow-hidden rounded-2xl bg-surface-1 p-5 shadow-lg sm:p-7">
        <div className="flex items-center justify-between border-b border-border pb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-text-muted">
          <span>{question.paper} · specimen question</span>
          <span>not scored</span>
        </div>
        <p className="mt-4 text-[17px] font-semibold leading-snug text-text" id="hook-q-stem">
          <TechnicalText text={question.stem} />
        </p>
        <div className="mt-4">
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
                  <TechnicalText text={opt} />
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
                'mt-4 flex flex-col gap-3 rounded-md border-l-[3px] px-4 py-3',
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
                <TechnicalBlock text={question.explanation} />
              </p>

              {distractorNote && (
                <p className="text-[14px] leading-normal text-text-secondary">
                  <span className="font-semibold text-text">Why your choice is a common mistake: </span>
                  <TechnicalText text={distractorNote} />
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

        {/* The reveal moment — the card gets its redline edge the instant they
            answer. The wrong-answer edge is forge, not red: the teaching moment
            is heat, not failure. */}
        {revealed && (
          <div
            aria-hidden="true"
            className={cn(
              '-mx-5 -mb-5 mt-5 h-[3px] sm:-mx-7 sm:-mb-7',
              correct ? 'bg-success' : 'bg-accent',
            )}
          />
        )}
      </div>
    </StepShell>
  );
}

/** Engraved lg-only readout rail beside the title — all real, nothing invented. */
function SpecimenMeta({ paper }: { paper: string }) {
  return (
    <dl className="flex flex-col gap-2.5 text-right">
      {(
        [
          ['Paper', paper],
          ['Clock', 'None'],
          ['Scored', 'No'],
        ] as const
      ).map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-end gap-3">
          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
            {label}
          </dt>
          <dd className="font-mono text-[13px] font-semibold text-on-iron">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
