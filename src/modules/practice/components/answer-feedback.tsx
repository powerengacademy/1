'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Callout, feedback, useReducedMotionSafe } from '@/components/ui';
import { TechnicalBlock } from '@/components/technical-text';
import { TechnicalBlockReveal } from '@/components/technical-text-reveal';
import { TutorSheet } from '@/modules/tutor/components/tutor-sheet';
import { AnswerCheckmark } from './answer-checkmark';

/**
 * AnswerFeedback — the post-check reveal for a single practice question.
 *
 * CORRECT: a satisfying lock-in — the emerald checkmark draws in beside an
 * affirming line, then the rationale settles. NO confetti.
 * WRONG: calm — the panel fades up (no red flash, no shake), the rationale reads
 * as neutral information, and an "Ask the Chief" affordance fades in so the
 * learner can get unstuck without leaving the loop. The correct option is filled
 * emerald upstream (in the option list), so the eye already went to the answer.
 *
 * The lead clause is rendered as plain text ("Correct." / "Not quite.") so the
 * existing copy + tests stay stable; motion is reduced-motion-safe.
 */
export function AnswerFeedback({
  correct,
  explanation,
  topicId,
  topicTitle,
  canAskChief = true,
}: {
  correct: boolean;
  explanation: string;
  /** When provided, a wrong answer offers "Ask the Chief" grounded in this topic. */
  topicId?: string;
  topicTitle?: string | null;
  /** Gates the "Ask the Chief" affordance — false for tiers without the tutor (Practice
   *  subscription / free), so it never dangles a link that only leads to an upgrade wall. */
  canAskChief?: boolean;
}) {
  const reduced = useReducedMotionSafe();
  const motionProps = reduced
    ? {}
    : {
        variants: feedback,
        initial: 'initial' as const,
        animate: (correct ? 'correct' : 'wrong') as 'correct' | 'wrong',
      };

  return (
    <motion.div className="mt-5 flex flex-col gap-3" {...motionProps}>
      {/* GREEN when correct, AMBER when wrong (founder): the accent 'live'
          wash read reddish on a right answer. */}
      <Callout tone={correct ? 'success' : 'amber'} role="status">
        <span className="flex items-start gap-2.5">
          {correct && <AnswerCheckmark className="mt-0.5" />}
          {/* min-w-0: shrinkable text column so a wide worked chain scrolls
              inside its block rather than overflowing the callout. */}
          <span className="min-w-0">
            <strong className="font-serif">{correct ? 'Correct. ' : 'Not quite. '}</strong>
            {/* Worked chains render as aligned step blocks (phrasing-safe).
                On a MISS the chain reveals step-by-step — retrieval practice
                at the moment of failure; a correct answer keeps the full block. */}
            {correct ? (
              <TechnicalBlock text={explanation} />
            ) : (
              <TechnicalBlockReveal text={explanation} />
            )}
          </span>
        </span>
      </Callout>

      {!correct && topicId && canAskChief && (
        <TutorSheet topicId={topicId} topicTitle={topicTitle ?? undefined}>
          <button
            type="button"
            className="self-start text-body-sm font-medium text-accent underline-offset-2 transition-colors hover:text-accent-hover hover:underline"
          >
            Stuck? Ask the Chief
          </button>
        </TutorSheet>
      )}
    </motion.div>
  );
}
