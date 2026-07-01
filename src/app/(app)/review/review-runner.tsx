'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import {
  Badge,
  Button,
  Callout,
  Card,
  EmptyState,
  OptionButton,
  OptionGroup,
  ProgressBar,
  Stat,
  checkDraw,
  chunkTransition,
  feedback,
  listContainer,
  listItem,
  reduce,
  useReducedMotionSafe,
} from '@/components/ui';
import { ReportProblem } from '@/components/feedback/report-problem';
import { optionDisplayOrder } from '@/lib/option-order';
import type { Question, SrsGrade } from '@/contracts';
import { scheduleSrsReview } from '@/modules/practice';
import { recordReview } from '@/modules/practice/persistence';
import { trackEvent } from '@/lib/analytics/track-event';

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];

export interface ReviewCard {
  cardId: string;
  question: Question;
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
}

interface ReviewRunnerProps {
  cards: ReviewCard[];
  topicTitles: Record<string, string>;
  isSample: boolean;
}

/** Self-rating buttons mapped to SM-2 grades (Again resets; Good/Easy advance). */
const RATINGS: { label: string; grade: SrsGrade }[] = [
  { label: 'Again', grade: 2 },
  { label: 'Hard', grade: 3 },
  { label: 'Good', grade: 4 },
  { label: 'Easy', grade: 5 },
];

function intervalLabel(days: number): string {
  if (days <= 0) return 'today';
  if (days === 1) return 'in 1 day';
  if (days < 30) return `in ${days} days`;
  const months = Math.round(days / 30);
  return months <= 1 ? 'in ~1 month' : `in ~${months} months`;
}

/** The drawn checkmark that locks in a correct recall (V2 §4 — satisfying, calm). */
function CorrectCheck({ reduced }: { reduced: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 flex-none text-success"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <motion.path
        d="M5 13l4 4L19 7"
        variants={reduced ? reduce(checkDraw) : checkDraw}
        initial="hidden"
        animate="drawn"
      />
    </svg>
  );
}

/**
 * SRS review session (CLAUDE.md §5.6): work the due-today queue. For each card,
 * retrieve the answer, reveal correctness + explanation, then self-rate recall.
 * The rating feeds the SM-2 scheduler to compute the next interval (shown to the
 * learner). State is ephemeral; persistence of the new schedule is a later wiring
 * step.
 */
export function ReviewRunner({ cards, topicTitles, isSample }: ReviewRunnerProps) {
  const reduced = useReducedMotionSafe();
  const [position, setPosition] = React.useState(0);
  const [selected, setSelected] = React.useState<number | null>(null);
  const [revealed, setRevealed] = React.useState(false);
  const [completed, setCompleted] = React.useState(0);
  const [nextDue, setNextDue] = React.useState<number | null>(null);

  if (cards.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="Nothing fading today"
        description="Your review queue is clear — everything you've learned is holding. The scheduler resurfaces each card at the exact moment it starts to fade, so an empty queue is the system working, not a day off."
        action={
          // The most-seen daily state deserves real forward paths, not a lone
          // back-link: continue the plan, or bank extra reps while fresh.
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button asChild>
              <Link href="/learn">Continue today&apos;s plan</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/practice">Drill ahead instead</Link>
            </Button>
          </div>
        }
      />
    );
  }

  if (position >= cards.length) {
    return (
      <motion.div
        variants={reduced ? reduce(listItem) : listItem}
        initial="initial"
        animate="enter"
      >
        <EmptyState
          icon={CheckCircle2}
          title="Review complete"
          description={`You worked through ${completed} ${completed === 1 ? 'card' : 'cards'} due today. Nice work keeping the spacing tight.`}
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button asChild>
                <Link href="/learn">Back to today&apos;s plan</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/practice">Keep practising</Link>
              </Button>
            </div>
          }
        />
      </motion.div>
    );
  }

  const card = cards[position];
  if (!card) return null;
  const { question: q, ease, intervalDays, reps, lapses } = card;
  const isCorrect = selected !== null && selected === q.answerIndex;
  const topicTitle = topicTitles[q.topicId] ?? 'Review';
  // Presentational option shuffle (Stage-1 #3): deterministic by question id.
  const order = optionDisplayOrder(q.id, q.options.length);

  function rate(grade: SrsGrade) {
    const out = scheduleSrsReview({ ease, intervalDays, reps, lapses, grade });
    setNextDue(out.dueInDays);
    // Persist the new SM-2 schedule (no-op for the in-memory demo queue).
    void recordReview({
      questionId: q.id,
      topicId: q.topicId,
      grade,
      isCorrect,
      ease,
      intervalDays,
      reps,
      lapses,
      isSample,
    });
    setCompleted((c) => {
      const next = c + 1;
      if (next >= cards.length) trackEvent('review_completed', { count: next });
      return next;
    });
    // Advance after a brief reveal of the next-due interval.
    setPosition((p) => p + 1);
    setSelected(null);
    setRevealed(false);
  }

  return (
    <motion.div
      className="flex flex-col gap-6"
      variants={reduced ? reduce(listContainer) : listContainer}
      initial="initial"
      animate="enter"
    >
      {isSample && (
        <motion.div variants={reduced ? reduce(listItem) : listItem}>
          <Callout tone="amber">
            <strong className="font-serif">Demo review queue (not verified).</strong> No SRS
            cards are seeded yet, so this queue is built from an in-memory sample set to
            demonstrate the SM-2 scheduling flow.
          </Callout>
        </motion.div>
      )}

      <motion.div
        className="flex flex-wrap items-center justify-between gap-4"
        variants={reduced ? reduce(listItem) : listItem}
      >
        <Stat value={`${position + 1}/${cards.length}`} label="Card" tone="amber" />
        <Stat value={completed} label="Reviewed" tone="live" />
        {nextDue !== null && (
          <Stat value={intervalLabel(nextDue)} label="Last card next due" tone="default" />
        )}
      </motion.div>

      <motion.div variants={reduced ? reduce(listItem) : listItem}>
        <ProgressBar value={(position / cards.length) * 100} label="Review progress" gradient />
      </motion.div>

      {/* Card-to-card: cross-fade + rise (no snap) on each advance. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={card.cardId}
          variants={reduced ? reduce(chunkTransition) : chunkTransition}
          initial="initial"
          animate="enter"
          exit="exit"
        >
          <Card as="section" padding="lg">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="amber">{topicTitle}</Badge>
                {card.reps > 0 && <Badge tone="neutral">Seen {card.reps}x</Badge>}
                {card.lapses > 0 && <Badge tone="fault">Missed {card.lapses}x</Badge>}
              </div>
              <ReportProblem kind="question" itemId={q.id} />
            </div>
            <h2 className="mb-6 font-serif text-card-h3 font-semibold text-text">{q.stem}</h2>

            <OptionGroup label="Answer choices">
              {order.map((origIdx, pos) => {
                let state: 'idle' | 'correct' | 'wrong' = 'idle';
                if (revealed) {
                  if (origIdx === q.answerIndex) state = 'correct';
                  else if (origIdx === selected) state = 'wrong';
                }
                return (
                  <OptionButton
                    key={origIdx}
                    optionKey={OPTION_KEYS[pos] ?? String(pos + 1)}
                    selected={selected === origIdx}
                    state={state}
                    disabled={revealed}
                    onClick={() => setSelected(origIdx)}
                  >
                    {q.options[origIdx]}
                  </OptionButton>
                );
              })}
            </OptionGroup>

            {!revealed ? (
              <div className="mt-6 flex justify-end">
                <Button onClick={() => setRevealed(true)} disabled={selected === null}>
                  Show answer
                </Button>
              </div>
            ) : (
              <motion.div
                className="mt-6 flex flex-col gap-5"
                variants={reduced ? reduce(feedback) : feedback}
                initial="initial"
                animate={isCorrect ? 'correct' : 'wrong'}
              >
                <Callout tone={isCorrect ? 'live' : 'fault'} aria-live="polite">
                  <span className="flex items-start gap-2">
                    {isCorrect && <CorrectCheck reduced={reduced} />}
                    <span>
                      <strong className="font-serif">
                        {isCorrect ? 'Correct. ' : 'Not quite. '}
                      </strong>
                      {q.explanation}
                    </span>
                  </span>
                </Callout>
                <fieldset>
                  <legend className="mb-3 font-mono text-micro uppercase tracking-wide text-text-muted">
                    How well did you recall it?
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {RATINGS.map((r) => (
                      <Button key={r.label} variant="ghost" onClick={() => rate(r.grade)}>
                        {r.label}
                      </Button>
                    ))}
                  </div>
                </fieldset>
              </motion.div>
            )}
          </Card>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
