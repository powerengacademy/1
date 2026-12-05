'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import { TechnicalBlockReveal } from '@/components/technical-text-reveal';
import { servingOptionOrder } from '@/lib/option-order';
import { SM2 } from '@/contracts';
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

/** Mirrors DueForecast from modules/practice/data/srs (that module is server-only). */
export interface ReviewForecast {
  tomorrow: number;
  laterThisWeek: number;
}

interface ReviewRunnerProps {
  /**
   * The due queue, priority-ordered (weakest first) and pre-chunked into
   * serving sets of REVIEW_SET_SIZE (see modules/practice/data/srs.ts). The
   * runner serves one set at a time with a checkpoint between sets.
   */
  sets: ReviewCard[][];
  topicTitles: Record<string, string>;
  isSample: boolean;
  /** True when a signed-in learner's queue could not be read (see loadDueQueue). */
  loadError?: boolean;
  /** Upcoming-due counts (null/absent = unavailable — the line is simply omitted). */
  forecast?: ReviewForecast | null;
  /** Per-visit key minted on the server: a card's options appear in a new order on
   *  every visit (and on each same-session re-serve), so position can't be memorized. */
  serveKey?: string;
}

/**
 * Self-rating tiers mapped to SM-2 grades. They MIRROR the server clamp in
 * persistReview (modules/practice/persistence-db.ts):
 *  - CORRECT answer: all four grades stand as sent (Again lapses; Hard/Good/
 *    Easy advance).
 *  - WRONG answer: any grade >= SM2.PASS_GRADE is clamped server-side to
 *    lapse-grade 1, so Good/Easy are never offered — only the lapse tier the
 *    server honors as sent: Again (1, full miss) and Hard (2, nearly had it;
 *    both lapse, only the ease penalty differs). The per-button interval
 *    preview therefore always shows what the server will actually write.
 */
const CORRECT_RATINGS: { label: string; grade: SrsGrade }[] = [
  { label: 'Again', grade: 2 },
  { label: 'Hard', grade: 3 },
  { label: 'Good', grade: 4 },
  { label: 'Easy', grade: 5 },
];
const WRONG_RATINGS: { label: string; grade: SrsGrade }[] = [
  { label: 'Again', grade: 1 },
  { label: 'Hard', grade: 2 },
];

/**
 * Max same-session re-serves of a lapsed card. A card that lapses re-enters
 * the END of the current set so every set closes with a successful retrieval
 * of each missed item — capped so a stubborn card can't make a set unwinnable.
 */
const RESERVE_CAP = 2;

/**
 * One slot in the current set's working queue. `serve` 0 is the scheduled SM-2
 * review (persisted); 1..RESERVE_CAP are same-session re-serves of a lapsed
 * card — display-only retrieval practice, never persisted (classic SM-2's
 * end-of-day repeat step does not touch ease/intervals).
 */
interface QueueEntry {
  card: ReviewCard;
  serve: number;
}

const toEntries = (set: ReviewCard[]): QueueEntry[] => set.map((card) => ({ card, serve: 0 }));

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
 * The quiet due-forecast line under the entry headline — "{n} due tomorrow ·
 * {m} later this week". Renders nothing when the forecast is unavailable or
 * empty (never a wall of zeros, never a blocking dependency).
 */
function ForecastLine({ forecast }: { forecast?: ReviewForecast | null }) {
  if (!forecast || (forecast.tomorrow === 0 && forecast.laterThisWeek === 0)) return null;
  return (
    <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
      {forecast.tomorrow} due tomorrow · {forecast.laterThisWeek} later this week
    </p>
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
 * strip over a centered flow chamber. Work the due queue ONE SET at a time:
 * retrieve, reveal, self-rate; each rating's SM-2 contract is printed under its
 * button. Between sets, a checkpoint offers an honest stop ("the rest are
 * queued for tomorrow"). Lapsed cards re-enter the end of the current set
 * (display-only re-serves) so every set closes on successful retrievals.
 */
export function ReviewRunner({
  sets,
  topicTitles,
  isSample,
  loadError,
  forecast,
  serveKey = 'static',
}: ReviewRunnerProps) {
  // Bank console vs paper platform: keep the learner in the building they came from.
  const practiceHref = (usePathname() ?? '').startsWith('/bank') ? '/bank/practice' : '/practice';
  const reduced = useReducedMotionSafe();
  const [setIdx, setSetIdx] = React.useState(0);
  /** The current set's live queue — grows at the end when a card lapses. */
  const [working, setWorking] = React.useState<QueueEntry[]>(() => toEntries(sets[0] ?? []));
  const [pos, setPos] = React.useState(0);
  const [selected, setSelected] = React.useState<number | null>(null);
  const [revealed, setRevealed] = React.useState(false);
  const [completed, setCompleted] = React.useState(0);
  const [nextDue, setNextDue] = React.useState<number | null>(null);
  /** True once the learner chose "Done" at a set checkpoint. */
  const [stopped, setStopped] = React.useState(false);

  const totalCards = sets.reduce((n, s) => n + s.length, 0);
  const remaining = totalCards - completed;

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

  if (totalCards === 0) {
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
            <ForecastLine forecast={forecast} />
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
              href={practiceHref}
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

  const setFinished = pos >= working.length;
  const isLastSet = setIdx >= sets.length - 1;

  if (stopped || (setFinished && isLastSet)) {
    // SHIFT COMPLETE — the goal reached (or an honest early stop at a
    // checkpoint); full redline. "Review complete" (e2e pin).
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
              {remaining > 0
                ? `Every rating you logged set that card's next surfacing. The other ${remaining} stay due — they'll be waiting in tomorrow's queue.`
                : "Every rating you logged just set that card's next surfacing. Nothing else to do here today."}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/learn">Back to today&apos;s plan</Link>
              </Button>
              <Link
                href={practiceHref}
                className="inline-flex min-h-11 items-center font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron"
              >
                Keep practising →
              </Link>
            </div>
          </div>
          <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800">
            <StripCell label="Reviewed">{completed}</StripCell>
            <StripCell label="Queue">{remaining > 0 ? `${remaining} QUEUED` : 'CLEAR'}</StripCell>
          </dl>
          <div aria-hidden="true" className="h-[3px] bg-accent-bright" />
        </section>
      </motion.div>
    );
  }

  if (setFinished) {
    // SET CHECKPOINT — between sets, an honest stop point: nothing left behind
    // is lost, it simply stays due and returns tomorrow (goal-gradient without
    // backlog shock).
    const nextSet = sets[setIdx + 1] ?? [];
    return (
      <motion.div variants={reduced ? reduce(listItem) : listItem} initial="initial" animate="enter">
        <section
          aria-labelledby="review-checkpoint-heading"
          className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
        >
          <div className="p-6 md:p-8">
            <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
              <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" /> Set clear —
              checkpoint
            </p>
            <h2
              id="review-checkpoint-heading"
              className="mt-4 font-serif text-[26px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[30px] [text-wrap:balance]"
            >
              <em className="not-italic text-accent-bright">{completed} re-secured</em> —{' '}
              {remaining} left.
            </h2>
            <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-on-iron-muted">
              Stop here and the rest are queued for tomorrow — the scheduler holds them. Or take
              the next set while you&apos;re warm.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Button
                size="lg"
                className="w-full sm:w-auto"
                onClick={() => {
                  const next = setIdx + 1;
                  setSetIdx(next);
                  setWorking(toEntries(sets[next] ?? []));
                  setPos(0);
                }}
              >
                Continue — next {nextSet.length} card{nextSet.length === 1 ? '' : 's'}
              </Button>
              <button
                type="button"
                onClick={() => setStopped(true)}
                className="inline-flex min-h-11 items-center font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron"
              >
                Done for today
              </button>
            </div>
          </div>
          <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800">
            <StripCell label="Reviewed">{completed}</StripCell>
            <StripCell label="Remaining">{remaining}</StripCell>
          </dl>
          <div aria-hidden="true" className="h-[3px] bg-iron-700">
            <div
              className="h-full bg-accent-bright transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${(completed / totalCards) * 100}%` }}
            />
          </div>
        </section>
      </motion.div>
    );
  }

  const entry = working[pos];
  if (!entry) return null;
  // Destructured consts so the narrowing survives into the hoisted handlers.
  const { card, serve } = entry;
  const { question: q, ease, intervalDays, reps, lapses } = card;
  const isCorrect = selected !== null && selected === q.answerIndex;
  const topicTitle = topicTitles[q.topicId] ?? 'Review';
  // Presentational option shuffle per SERVING: question id + per-visit key + re-serve
  // count. A review card is a repeat by design, so its options must not sit where the
  // learner last saw them; "all of the above"-style options stay pinned.
  const order = servingOptionOrder(q, serveKey, serve);
  const objectiveCount = new Set(sets.flat().map((c) => c.question.topicId)).size;
  const currentSet = sets[setIdx] ?? [];
  const setStart = sets.slice(0, setIdx).reduce((n, s) => n + s.length, 0);
  const restBehind = totalCards - setStart - currentSet.length;
  // Only the tier the server will honor (see CORRECT_RATINGS/WRONG_RATINGS).
  const ratings = isCorrect ? CORRECT_RATINGS : WRONG_RATINGS;
  // Per-button preview from the card's CURRENT state (loadDueQueue threads the
  // real ease/interval/reps/lapses) — each figure is exactly what persistReview
  // will write for that grade, since the offered tiers mirror the server clamp.
  const previews = ratings.map((r) => ({
    ...r,
    dueInDays: scheduleSrsReview({ ease, intervalDays, reps, lapses, grade: r.grade }).dueInDays,
  }));
  // SM-2's opening ladder genuinely CONVERGES: on a card's first pass every
  // grade schedules the same next day (and the fixed second step is shared by
  // all passing grades). Identical previews read as broken, not intended — so
  // when Hard/Good/Easy land on one figure, caption it honestly.
  const passPreviews = previews.filter((p) => p.grade >= SM2.PASS_GRADE);
  const ladderConverged =
    isCorrect &&
    passPreviews.length > 1 &&
    passPreviews.every((p) => p.dueInDays === passPreviews[0]!.dueInDays);

  function advance() {
    setSelected(null);
    setRevealed(false);
    setPos((p) => p + 1);
  }

  function rate(grade: SrsGrade) {
    const out = scheduleSrsReview({ ease, intervalDays, reps, lapses, grade });
    setNextDue(out.dueInDays);
    // Persist server-authoritatively: the server loads the card's CURRENT
    // schedule and re-grades `selected` (original index space) itself — the
    // local `out` above is display-only (no-op for the in-memory demo queue).
    // Because the offered grades mirror the server clamp, `out` matches what
    // the server writes.
    void recordReview({
      questionId: q.id,
      grade,
      selectedIndex: selected,
      isSample,
    });
    setCompleted((c) => {
      const next = c + 1;
      if (next >= totalCards) trackEvent('review_completed', { count: next });
      return next;
    });
    // Lapse: the card re-enters the END of this set so the set still closes
    // with a successful retrieval of it (display-only re-serve, capped).
    if (grade < SM2.PASS_GRADE) {
      setWorking((w) => [...w, { card, serve: 1 }]);
    }
    // Advance after a brief reveal of the next-due interval.
    advance();
  }

  function continueReserve() {
    // Re-serves are DISPLAY-ONLY retrieval practice — never persisted. Classic
    // SM-2's end-of-session repeat step leaves ease/intervals untouched; a
    // second recordReview here would also double-bump the study day, double-
    // count lapses on a second miss, and collapse the relearning ladder by a
    // day on a success. A repeat miss re-queues again, up to RESERVE_CAP.
    if (selected !== q.answerIndex && serve < RESERVE_CAP) {
      setWorking((w) => [...w, { card, serve: serve + 1 }]);
    }
    advance();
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
              {sets.length === 1 ? (
                <>
                  {totalCards} card{totalCards === 1 ? ' is' : 's are'}{' '}
                  <em className="not-italic text-accent-bright">fading today</em>. Catch them
                  before they slip.
                </>
              ) : restBehind > 0 ? (
                // Frame the SET, not the backlog: "15 due now", never a wall of 94.
                <>
                  {currentSet.length} card{currentSet.length === 1 ? '' : 's'}{' '}
                  <em className="not-italic text-accent-bright">due now</em> — {restBehind} more
                  behind them.
                </>
              ) : (
                <>
                  Last set — {currentSet.length} card{currentSet.length === 1 ? '' : 's'}{' '}
                  <em className="not-italic text-accent-bright">to clear the queue</em>.
                </>
              )}
            </p>
            <ForecastLine forecast={forecast} />
            <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-on-iron-muted">
              Recall each one, rate it honestly — the scheduler sets the next surfacing to the
              exact day it matters.
              {sets.length > 1 &&
                ' Worked in short sets: every checkpoint is a fair place to stop.'}
            </p>
          </div>
          <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 lg:grid-cols-4">
            {/* The set count stays STABLE when a lapsed card re-queues — the
                re-serve tail announces itself as the retrieval pass instead of
                silently growing the set ("1/1" must never become "2/2"). */}
            {pos < currentSet.length ? (
              <StripCell label="Card">{`${pos + 1}/${currentSet.length}`}</StripCell>
            ) : (
              <StripCell label="Retrieval pass">
                {`${pos - currentSet.length + 1} of ${working.length - currentSet.length}`}
              </StripCell>
            )}
            <StripCell label="Reviewed">{completed}</StripCell>
            <StripCell label="Objectives">{objectiveCount}</StripCell>
            <StripCell label="Last interval">{nextDue !== null ? intervalLabel(nextDue) : '—'}</StripCell>
          </dl>
          <div aria-hidden="true" className="h-[3px] bg-iron-700">
            <div
              className="h-full bg-accent-bright transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${(pos / working.length) * 100}%` }}
            />
          </div>
        </header>
      </motion.div>

      {/* THE FLOW CHAMBER — centered at 1440 (chrome recedes, work centers). */}
      <div className="mx-auto w-full max-w-3xl">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${card.cardId}:${serve}`}
            variants={reduced ? reduce(chunkTransition) : chunkTransition}
            initial="initial"
            animate="enter"
            exit="exit"
          >
            <Card as="section" padding="lg">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                  {/* A long objective name ("Areas and Volumes of Plane and
                      Solid Figures") overflowed the compact pill into a cramped
                      4-line lozenge on mobile — truncate to one tidy line, full
                      title on hover/long-press. */}
                  <Badge tone="amber" className="min-w-0 max-w-[68vw] sm:max-w-md" title={topicTitle}>
                    <span className="min-w-0 truncate">{topicTitle}</span>
                  </Badge>
                  {card.reps > 0 || card.lapses > 0 ? (
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">
                      {card.reps > 0 ? `Seen ${card.reps}×` : ''}
                      {card.reps > 0 && card.lapses > 0 ? ' · ' : ''}
                      {card.lapses > 0 ? `Lapsed ${card.lapses}×` : ''}
                    </span>
                  ) : (
                    // First scheduled pass — tags the converged 1-day previews
                    // below as intended, not broken.
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">
                      New card
                    </span>
                  )}
                  {serve > 0 && (
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">
                      Retrieval pass
                    </span>
                  )}
                </div>
                <ReportProblem kind="question" itemId={q.id} />
              </div>
              <h2 className="mb-6 font-serif text-card-h3 font-semibold text-text"><TechnicalText text={q.stem} /></h2>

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
                      <TechnicalText text={q.options[origIdx] ?? ''} />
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
                      {/* min-w-0: let the text column shrink so a wide worked
                          chain scrolls inside its block, not off the screen. */}
                      <span className="min-w-0">
                        <strong className="font-serif">
                          {isCorrect ? 'Correct. ' : 'Not quite. '}
                        </strong>
                        {/* Worked chains become aligned step blocks (phrasing-safe).
                            A MISSED recall reveals the chain step-by-step
                            (retrieval at the moment of failure); a correct
                            recall keeps today's full display. */}
                        {isCorrect ? (
                          <TechnicalBlock text={q.explanation} />
                        ) : (
                          <TechnicalBlockReveal text={q.explanation} />
                        )}
                      </span>
                    </span>
                  </Callout>
                  {serve === 0 ? (
                    <fieldset>
                      <legend className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
                        {isCorrect
                          ? 'Log your recall — sets the next surfacing'
                          : 'Missed — this card resets to tomorrow. How close were you?'}
                      </legend>
                      {/* Each rating's SM-2 contract printed OUTSIDE its button
                          (accessible names stay exactly Again/Hard/Good/Easy). */}
                      <div
                        className={
                          ratings.length === 2
                            ? 'grid grid-cols-2 gap-2 sm:max-w-sm'
                            : 'grid grid-cols-2 gap-2 sm:grid-cols-4'
                        }
                      >
                        {previews.map((r) => (
                          <div key={r.label} className="flex flex-col items-stretch gap-1">
                            <Button variant="ghost" fullWidth onClick={() => rate(r.grade)}>
                              {r.label}
                            </Button>
                            <span
                              aria-hidden="true"
                              className="text-center font-mono text-[10px] tabular-nums text-text-muted"
                            >
                              → {intervalLabel(r.dueInDays)}
                            </span>
                          </div>
                        ))}
                      </div>
                      {ladderConverged && (
                        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">
                          {reps === 0 ? 'First pass' : 'Early ladder'} — Hard, Good and Easy all
                          land {intervalLabel(passPreviews[0]!.dueInDays)}; the gaps open from the
                          next review.
                        </p>
                      )}
                    </fieldset>
                  ) : (
                    // Re-serve of a lapsed card: pure retrieval practice — the
                    // schedule was set by the first rating, so no re-rating.
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
                        {isCorrect
                          ? 'Recovered — schedule already set for tomorrow.'
                          : 'Still slipping — schedule already set for tomorrow.'}
                      </p>
                      <Button className="w-full sm:w-auto" onClick={continueReserve}>
                        Continue
                      </Button>
                    </div>
                  )}
                </motion.div>
              )}
            </Card>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
