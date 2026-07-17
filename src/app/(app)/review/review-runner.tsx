'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Badge,
  Button,
  Callout,
  Card,
  OptionButton,
  OptionGroup,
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
  /** True when a signed-in learner's queue could not be read (see loadDueQueue). */
  loadError?: boolean;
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

/** Engraved readout cell for the iron strips (ControlBand recipe, file-local). */
function StripCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-on-iron/10 px-6 py-3.5 first:border-t-0 lg:border-t-0 lg:[&+&]:border-l lg:[&+&]:border-on-iron/10">
      <dt className="sr-only">{label}</dt>
      <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
        {label}{' '}
        <span className="font-semibold normal-case tracking-normal text-on-iron">{children}</span>
      </dd>
    </div>
  );
}

/** Ghost instrument for the all-clear state — decorative, honest zero. */
function GhostDial() {
  return (
    <svg width="120" height="96" viewBox="0 0 200 158" aria-hidden="true" className="mx-auto">
      <path
        d="M30.7,140 A80,80 0 1,1 169.3,140"
        fill="none"
        className="text-iron-700"
        stroke="currentColor"
        strokeWidth="10"
      />
      <g transform="rotate(-120 100 100)" className="text-on-iron/50">
        <line x1="100" y1="100" x2="100" y2="34" stroke="currentColor" strokeWidth="3" strokeDasharray="4 5" />
      </g>
      <circle cx="100" cy="100" r="8" className="text-accent-bright" fill="currentColor" opacity="0.6" />
      <text
        x="100"
        y="147"
        textAnchor="middle"
        fontFamily="IBM Plex Mono, monospace"
        fontSize="13"
        letterSpacing="2"
        className="text-on-iron/50"
        fill="currentColor"
      >
        — —
      </text>
    </svg>
  );
}

/**
 * SRS review session (CLAUDE.md §5.6) — Direction A: an iron SHIFT BRIEFING
 * strip over a centered flow chamber. Work the due-today queue: retrieve,
 * reveal, self-rate; each rating's SM-2 contract is printed under its button.
 * All scheduling/persistence/state logic unchanged from the prior composition.
 */
export function ReviewRunner({ cards, topicTitles, isSample, loadError }: ReviewRunnerProps) {
  const reduced = useReducedMotionSafe();
  const [position, setPosition] = React.useState(0);
  const [selected, setSelected] = React.useState<number | null>(null);
  const [revealed, setRevealed] = React.useState(false);
  const [completed, setCompleted] = React.useState(0);
  const [nextDue, setNextDue] = React.useState<number | null>(null);

  if (loadError) {
    // The queue could not be READ (mirrors the dashboard's "couldn't fully
    // refresh" notice) — an honest error state, never demo content and never a
    // false "all caught up". The learner's cards and schedule are untouched.
    return (
      <Callout tone="amber" role="status">
        We couldn&apos;t load your review queue just now — your cards and progress are safe.{' '}
        <a href="/review" className="font-medium underline underline-offset-2">
          Try again
        </a>
        .
      </Callout>
    );
  }

  if (cards.length === 0) {
    // ALL-CLEAR — the most-seen daily state gets a designed iron panel, not an
    // apologetic empty state. "All caught up" phrase preserved (e2e pin).
    return (
      <section
        aria-labelledby="review-allclear-heading"
        className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
      >
        <div className="grid items-center gap-8 p-6 md:grid-cols-[auto_1fr] md:p-8">
          <div className="w-fit rounded-2xl bg-surface-1 px-5 pb-3 pt-4 shadow-lg max-md:mx-auto">
            <GhostDial />
            <p className="mt-1 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-text-secondary">
              Queue clear
            </p>
          </div>
          <div className="max-md:text-center">
            <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted max-md:justify-center">
              <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" /> Review queue — 0 due
            </p>
            <h2
              id="review-allclear-heading"
              className="mt-4 font-serif text-[26px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[30px] [text-wrap:balance]"
            >
              Nothing fading today.
            </h2>
            <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-on-iron-muted max-md:mx-auto">
              All caught up — every card you&apos;ve learned is holding. The scheduler resurfaces
              each one at the exact moment it starts to slip, so an empty queue is the system
              working, not a day off.
            </p>
            <div className="mt-5">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/learn">Continue today&apos;s plan</Link>
              </Button>
              <p className="mt-2 font-mono text-[11px] leading-relaxed text-on-iron-muted">
                Cards reappear here on the day they weaken — automatically.
              </p>
            </div>
            <Link
              href="/practice"
              className="mt-3 inline-flex min-h-11 items-center font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron"
            >
              Drill ahead instead →
            </Link>
          </div>
        </div>
        <div aria-hidden="true" className="h-[3px] bg-iron-700" />
      </section>
    );
  }

  if (position >= cards.length) {
    // SHIFT COMPLETE — the goal reached; full redline. "Review complete" (e2e pin).
    return (
      <motion.div variants={reduced ? reduce(listItem) : listItem} initial="initial" animate="enter">
        <section
          aria-labelledby="review-complete-heading"
          className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
        >
          <div className="p-6 md:p-8">
            <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
              <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" /> Shift log — review
              complete
            </p>
            <h2
              id="review-complete-heading"
              className="mt-4 font-serif text-[26px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[30px] [text-wrap:balance]"
            >
              Shift complete.{' '}
              <em className="not-italic text-accent-bright">
                {completed} card{completed === 1 ? '' : 's'}
              </em>{' '}
              re-secured.
            </h2>
            <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-on-iron-muted">
              Every rating you logged just set that card&apos;s next surfacing. Nothing else to do
              here today.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/learn">Back to today&apos;s plan</Link>
              </Button>
              <Link
                href="/practice"
                className="inline-flex min-h-11 items-center font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron"
              >
                Keep practising →
              </Link>
            </div>
          </div>
          <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800">
            <StripCell label="Reviewed">{completed}</StripCell>
            <StripCell label="Queue">CLEAR</StripCell>
          </dl>
          <div aria-hidden="true" className="h-[3px] bg-accent-bright" />
        </section>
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
  const objectiveCount = new Set(cards.map((c) => c.question.topicId)).size;

  function rate(grade: SrsGrade) {
    const out = scheduleSrsReview({ ease, intervalDays, reps, lapses, grade });
    setNextDue(out.dueInDays);
    // Persist server-authoritatively: the server loads the card's CURRENT
    // schedule and re-grades `selected` (original index space) itself — the
    // local `out` above is display-only (no-op for the in-memory demo queue).
    void recordReview({
      questionId: q.id,
      grade,
      selectedIndex: selected,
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

      {/* THE SHIFT BRIEFING — a <header> (never section+h2: the stem below must
          stay the page's first `section h2` for the e2e advance detector). */}
      <motion.div variants={reduced ? reduce(listItem) : listItem}>
        <header
          aria-label="Shift briefing"
          className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
        >
          <div className="p-5 md:px-8 md:py-6">
            <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
              <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" /> Review — shift
              briefing{isSample ? ' · demo' : ''}
            </p>
            <p className="mt-3 font-serif text-[24px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[28px] [text-wrap:balance]">
              {cards.length} card{cards.length === 1 ? ' is' : 's are'}{' '}
              <em className="not-italic text-accent-bright">fading today</em>. Catch them before
              they slip.
            </p>
            <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-on-iron-muted">
              Recall each one, rate it honestly — the scheduler sets the next surfacing to the
              exact day it matters.
            </p>
          </div>
          <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 lg:grid-cols-4">
            <StripCell label="Card">{`${position + 1}/${cards.length}`}</StripCell>
            <StripCell label="Reviewed">{completed}</StripCell>
            <StripCell label="Objectives">{objectiveCount}</StripCell>
            <StripCell label="Last interval">{nextDue !== null ? intervalLabel(nextDue) : '—'}</StripCell>
          </dl>
          <div aria-hidden="true" className="h-[3px] bg-iron-700">
            <div
              className="h-full bg-accent-bright transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${(position / cards.length) * 100}%` }}
            />
          </div>
        </header>
      </motion.div>

      {/* THE FLOW CHAMBER — centered at 1440 (chrome recedes, work centers). */}
      <div className="mx-auto w-full max-w-3xl">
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
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge tone="amber">{topicTitle}</Badge>
                  {(card.reps > 0 || card.lapses > 0) && (
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">
                      {card.reps > 0 ? `Seen ${card.reps}×` : ''}
                      {card.reps > 0 && card.lapses > 0 ? ' · ' : ''}
                      {card.lapses > 0 ? `Lapsed ${card.lapses}×` : ''}
                    </span>
                  )}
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
                <div className="mt-6 flex justify-stretch sm:justify-end">
                  <Button
                    className="w-full sm:w-auto"
                    onClick={() => setRevealed(true)}
                    disabled={selected === null}
                  >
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
                  <Callout tone={isCorrect ? 'success' : 'amber'} aria-live="polite">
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
                    <legend className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
                      Log your recall — sets the next surfacing
                    </legend>
                    {/* Each rating's SM-2 contract printed OUTSIDE its button
                        (accessible names stay exactly Again/Hard/Good/Easy). */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {RATINGS.map((r) => (
                        <div key={r.label} className="flex flex-col items-stretch gap-1">
                          <Button variant="ghost" fullWidth onClick={() => rate(r.grade)}>
                            {r.label}
                          </Button>
                          <span
                            aria-hidden="true"
                            className="text-center font-mono text-[10px] tabular-nums text-text-muted"
                          >
                            →{' '}
                            {intervalLabel(
                              scheduleSrsReview({ ease, intervalDays, reps, lapses, grade: r.grade })
                                .dueInDays,
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </fieldset>
                </motion.div>
              )}
            </Card>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
