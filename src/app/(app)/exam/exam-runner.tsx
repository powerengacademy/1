'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { FileQuestion } from 'lucide-react';
import {
  Badge,
  Button,
  Callout,
  Card,
  chunkTransition,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  EmptyState,
  GaugeDial,
  navIndicator,
  NAV_INDICATOR_LAYOUT_ID,
  OptionButton,
  OptionGroup,
  ProgressBar,
  reduce,
  Stat,
  useReducedMotionSafe,
} from '@/components/ui';
import { ReportProblem } from '@/components/feedback/report-problem';
import { AnswerCheckmark } from '@/modules/practice/components/answer-checkmark';
import { reportError } from '@/lib/monitoring/report';
import { optionDisplayOrder } from '@/lib/option-order';
import { cn } from '@/lib/utils';
import type { ExamAnswer, ExamConfig, ExamResult, PublicQuestion } from '@/contracts';
import { PASS_MARK } from '@/contracts';
import { CodeLookup } from '@/modules/learning/components/code-lookup';
import { trackEvent } from '@/lib/analytics/track-event';
import {
  readExamSnapshot,
  writeExamSnapshot,
  clearExamSnapshot,
  isResumable,
  remainingFromSnapshot,
} from './exam-resume';

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface ExamRunnerProps {
  /** Answer-stripped questions — the client NEVER sees answers until submit. */
  questions: PublicQuestion[];
  config: ExamConfig;
  examAttemptId: string;
  topicTitles: Record<string, string>;
  isSample: boolean;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/**
 * Timed exam runner (CLAUDE.md §5.5): countdown, question navigator, and NO
 * feedback until submit. The client only ever holds PublicQuestion; grading is
 * performed server-side via /api/practice/exam/grade, which returns the
 * ExamResult (score, pass/fail, per-topic breakdown) plus the answer key for the
 * post-submit review.
 *
 * V2 visual layer (redesign lane D): BIG legible sans question, smooth indigo
 * select, a sliding indigo navigator indicator, mono tabular readouts, and a
 * cross-fade between questions. Feedback stays withheld until submit; the
 * post-submit review then uses the satisfying/calm correct-vs-wrong language.
 */
export function ExamRunner({
  questions: initialQuestions,
  config,
  examAttemptId: initialAttemptId,
  topicTitles,
  isSample,
}: ExamRunnerProps) {
  const reduced = useReducedMotionSafe();
  // Effective question set + attempt id: the props are the freshly-sampled set
  // for a NEW exam; an in-progress resume swaps in the persisted set so the SAME
  // exam continues across a reload (see the restore effect below).
  const [questions, setQuestions] = React.useState(initialQuestions);
  const [examAttemptId, setAttemptId] = React.useState(initialAttemptId);
  /** Pre-start screen (spec 8.1): learner sees the instructions before the clock starts. */
  const [started, setStarted] = React.useState(false);
  const [index, setIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, number>>({});
  const [flagged, setFlagged] = React.useState<Set<string>>(new Set());
  const [remaining, setRemaining] = React.useState(config.durationSeconds);
  const [submitted, setSubmitted] = React.useState(false);
  const [grading, setGrading] = React.useState(false);
  const [result, setResult] = React.useState<ExamResult | null>(null);
  const [answerKey, setAnswerKey] = React.useState<Record<string, number>>({});
  const [explanations, setExplanations] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  /** Whether the blank-warning dialog is open (spec 8.6). */
  const [blankConfirmOpen, setBlankConfirmOpen] = React.useState(false);

  const toggleFlag = React.useCallback((questionId: string) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }, []);

  const startRef = React.useRef(Date.now());
  /** One-time guard so the 15-min warning note only appears once. */
  const warnedFifteenRef = React.useRef(false);
  // exam_started is now fired when the learner clicks "Start the clock" on the pre-start screen.
  const [codeLookupOpen, setCodeLookupOpen] = React.useState(false);

  const buildSubmission = React.useCallback(() => {
    const elapsed = Math.round((Date.now() - startRef.current) / 1000);
    const examAnswers: ExamAnswer[] = questions.map((q) => ({
      questionId: q.id,
      selectedIndex: q.id in answers ? answers[q.id]! : null,
    }));
    return {
      examAttemptId,
      answers: examAnswers,
      durationSeconds: Math.min(elapsed, config.durationSeconds),
    };
  }, [answers, config.durationSeconds, examAttemptId, questions]);

  const submit = React.useCallback(async () => {
    if (submitted || grading) return;
    trackEvent('exam_submitted');
    setGrading(true);
    setError(null);
    try {
      const res = await fetch('/api/practice/exam/grade', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          config,
          submission: buildSubmission(),
          isSample,
        }),
      });
      if (!res.ok) throw new Error(`Grading failed (${res.status})`);
      const data = (await res.json()) as {
        result: ExamResult;
        answerKey: Record<string, number>;
        explanations: Record<string, string>;
      };
      setResult(data.result);
      setAnswerKey(data.answerKey);
      setExplanations(data.explanations ?? {});
      setSubmitted(true);
    } catch (e) {
      // Answers stay in state — the learner can retry without losing work.
      reportError(e, { boundary: 'exam-runner/submit', examAttemptId });
      setError(
        "We couldn't grade your exam just now — it's on our side. Your answers are safe; please submit again.",
      );
    } finally {
      setGrading(false);
    }
  }, [buildSubmission, config, examAttemptId, grading, isSample, submitted]);

  // Countdown timer — only runs once the learner clicks "Start the clock" (pre-start screen).
  React.useEffect(() => {
    if (!started || submitted) return;
    if (remaining <= 0) {
      void submit();
      return;
    }
    const id = setInterval(() => setRemaining((r) => r - 1), 1000);
    return () => clearInterval(id);
  }, [started, remaining, submitted, submit]);

  // ---- In-progress persistence (spec 8): a refresh must not wipe the exam ----
  // Restore ONCE on mount, and ONLY from a well-formed, non-expired snapshot —
  // otherwise start fresh (fail-safe, so persistence can never make it worse).
  // Restoring swaps in the same question set + attempt id and rebuilds the timer
  // from the absolute start time.
  const didRestoreRef = React.useRef(false);
  React.useEffect(() => {
    if (didRestoreRef.current) return;
    didRestoreRef.current = true;
    const snap = readExamSnapshot();
    const now = Date.now();
    // PAPER MATCH REQUIRED (sweep #9): a live snapshot from a DIFFERENT paper
    // must never restore under this page's heading — picking 4B mid-4A-attempt
    // used to silently resume the old 4A set with the clock still burning. A
    // mismatched snapshot is discarded and this paper starts fresh. (Old
    // snapshots without paperId are treated as whole-class mixes.)
    const snapPaper = snap?.paperId ?? null;
    const paperMatches = snapPaper === (config.paperId ?? null);
    if (isResumable(snap, now) && paperMatches) {
      setQuestions(snap.questions);
      setAttemptId(snap.attemptId);
      setAnswers(snap.answers);
      setFlagged(new Set(snap.flagged));
      setIndex(Math.min(Math.max(0, snap.index), snap.questions.length - 1));
      startRef.current = snap.startedAtMs;
      setRemaining(remainingFromSnapshot(snap, now));
      setStarted(true);
    } else if (snap) {
      clearExamSnapshot(); // stale/expired/other-paper — don't leave it lying around
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist the in-progress state on every change while the exam is live.
  React.useEffect(() => {
    if (!started || submitted) return;
    writeExamSnapshot({
      v: 1,
      attemptId: examAttemptId,
      paperId: config.paperId ?? null,
      startedAtMs: startRef.current,
      durationSeconds: config.durationSeconds,
      questions,
      answers,
      flagged: [...flagged],
      index,
    });
  }, [started, submitted, answers, flagged, index, questions, examAttemptId, config.durationSeconds, config.paperId]);

  // Clear the snapshot once the attempt is submitted (it's done).
  React.useEffect(() => {
    if (submitted) clearExamSnapshot();
  }, [submitted]);

  if (questions.length === 0) {
    return (
      <EmptyState
        icon={FileQuestion}
        title="No exam questions available"
        description="The verified bank hasn't been seeded for this course yet. Once it's published, your timed simulator will appear here."
      />
    );
  }

  // Pre-start screen (spec 8.1) — show before the clock starts.
  if (!started) {
    const q = config.questionCount;
    const totalMin = Math.round(config.durationSeconds / 60);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    const durationLabel = h >= 1 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m} min`;
    return (
      <Card variant="feature" padding="lg" className="flex max-w-lg flex-col gap-5 mx-auto">
        <div className="flex flex-col gap-2">
          <h2 className="font-serif text-display-2 font-semibold text-text">Full exam simulation</h2>
          <p className="font-mono text-label text-text-muted">
            {q} questions · {durationLabel} · open-book for codes · {Math.round(config.passMark * 100)}% to pass
          </p>
        </div>
        <p className="text-body text-text-secondary">
          This is the real format and pacing. Treat it like exam day — no notes you
          wouldn&apos;t have, no interruptions. You won&apos;t see answers until you submit.
        </p>
        <p className="text-label text-accent font-semibold">
          Aim higher than the pass mark — clearing 70%+ under the clock is how you prove
          you&apos;re ready.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            size="lg"
            onClick={() => {
              startRef.current = Date.now();
              setStarted(true);
              trackEvent('exam_started');
            }}
          >
            Start the {durationLabel} clock →
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/learn">Not now</Link>
          </Button>
        </div>
      </Card>
    );
  }

  if (submitted && result) {
    return (
      <ExamResults
        result={result}
        questions={questions}
        answers={answers}
        answerKey={answerKey}
        explanations={explanations}
        topicTitles={topicTitles}
        examAttemptId={examAttemptId}
      />
    );
  }

  const current = questions[index];
  if (!current) return null;
  const answeredCount = Object.keys(answers).length;
  // Timer thresholds (spec §8.2): calm → amber ≤15 min, never red.
  const nearEnd = remaining <= 15 * 60; // ≤15 min → amber
  const twoMin = remaining <= 2 * 60;   // ≤2 min → amber chip badge
  if (nearEnd && !warnedFifteenRef.current) {
    warnedFifteenRef.current = true;
  }
  const chunk = reduced ? reduce(chunkTransition) : chunkTransition;
  // Per-attempt option shuffle (Stage-1 #3): seed by question + attempt so the
  // displayed order is stable within this attempt, varies across attempts, and
  // matches the post-submit review. Selection stays in ORIGINAL-index space, so the
  // server (which grades the stored answer_index) is unchanged.
  const currentOrder = optionDisplayOrder(`${current.id}:${examAttemptId}`, current.options.length);

  return (
    <div className="flex flex-col gap-6">
      {isSample && (
        <Callout tone="amber">
          <strong className="font-serif">Demo exam (not verified).</strong> Built from an in-memory
          sample set so the simulator flow is demonstrable.
        </Callout>
      )}

      {/* Sticky COMPACT bar: the clock + Submit are the two things worth pinning
          while scrolling a long paper. One short row so it doesn't eat the mobile
          viewport (a 4-row stack pinned + the NavBar swallowed ~half the screen).
          -mx-5 px-5 bleeds it to the gutter edges that <main> now owns. */}
      <div className="sticky top-12 z-30 -mx-5 flex items-center justify-between gap-3 border-b border-border bg-[rgba(253,252,250,0.85)] px-5 py-2.5 backdrop-blur-nav lg:top-0">
        {/* Timer: calm (>15 min) → secondary; amber (≤15 min) → warning. Never red. */}
        <div className="flex items-center gap-2">
          <span className="sr-only">Time remaining:</span>
          <span
            className={cn(
              'font-mono text-xl font-semibold tabular-nums sm:text-2xl',
              nearEnd ? 'text-warning-text' : 'text-text-secondary',
            )}
          >
            {formatClock(remaining)}
          </span>
          {twoMin && <Badge tone="amber">2 min</Badge>}
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            const blankCount = questions.length - Object.keys(answers).length;
            if (blankCount > 0) {
              setBlankConfirmOpen(true);
            } else {
              void submit();
            }
          }}
          loading={grading}
        >
          Submit exam
        </Button>
      </div>

      {warnedFifteenRef.current && nearEnd && !twoMin && (
        <span className="text-micro text-warning-text">
          15 minutes left — make sure every question has an answer (blanks count wrong).
        </span>
      )}

      <ProgressBar value={(answeredCount / questions.length) * 100} label="Exam progress" />

      {/* Secondary controls — NOT pinned, so the sticky bar stays one row. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Stat value={`${answeredCount}/${questions.length}`} label="Answered" tone="default" />
        <Button
          variant="ghost"
          onClick={() => setCodeLookupOpen(true)}
          aria-label="Open code lookup"
        >
          Code lookup
        </Button>
      </div>

      {error && (
        <Callout tone="fault" role="alert">
          {error}
        </Callout>
      )}

      {/* Question — rises in on each navigator jump (no hard snap). */}
      <motion.div key={current.id} variants={chunk} initial="initial" animate="enter">
        <Card as="section">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Badge tone="amber">
              Question {index + 1} of {questions.length}
            </Badge>
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{current.difficulty}</Badge>
              <button
                type="button"
                onClick={() => toggleFlag(current.id)}
                aria-label={flagged.has(current.id) ? 'Unflag this question' : 'Flag for review'}
                aria-pressed={flagged.has(current.id)}
                className={cn(
                  'inline-flex min-h-[44px] items-center gap-1 rounded-md border px-3 py-1 font-mono text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  flagged.has(current.id)
                    ? 'border-warning bg-warning/10 text-warning'
                    : 'border-border text-text-muted hover:border-accent hover:text-accent',
                )}
              >
                {flagged.has(current.id) ? 'Flagged' : 'Flag'}
              </button>
            </div>
          </div>
          {/* BIG legible question — sans, generous spacing (V2 §6). */}
          <h2 className="mb-6 font-sans text-[22px] font-semibold leading-snug text-text sm:text-[24px]">
            {current.stem}
          </h2>

          <OptionGroup label={`Question ${index + 1} answer choices`}>
            {currentOrder.map((origIdx, pos) => (
              <OptionButton
                key={origIdx}
                optionKey={OPTION_KEYS[pos] ?? String(pos + 1)}
                selected={answers[current.id] === origIdx}
                onClick={() => setAnswers((a) => ({ ...a, [current.id]: origIdx }))}
              >
                {current.options[origIdx]}
              </OptionButton>
            ))}
          </OptionGroup>

          <div className="mt-6 flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
            >
              Previous
            </Button>
            {index < questions.length - 1 ? (
              <Button onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}>
                Next
              </Button>
            ) : (
              <Button
                onClick={() => {
                  const blankCount = questions.length - Object.keys(answers).length;
                  if (blankCount > 0) setBlankConfirmOpen(true);
                  else void submit();
                }}
                loading={grading}
              >
                Finish &amp; submit
              </Button>
            )}
          </div>
        </Card>
      </motion.div>

      {/* Question map — BELOW the question (founder: the 100-tile wall above it
          buried the actual exam), compact 36px tiles, capped to ~3 scrollable
          rows at every breakpoint. The question is the page; the map is a tool. */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-label text-text-muted">
            Question map · {answeredCount}/{questions.length} answered
            {flagged.size > 0 ? ` · ${flagged.size} flagged` : ''}
          </span>
          {flagged.size > 0 && (
            <button
              type="button"
              className="min-h-[44px] font-mono text-label text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              onClick={() => {
                const firstFlagged = questions.findIndex((q) => flagged.has(q.id));
                if (firstFlagged >= 0) setIndex(firstFlagged);
              }}
            >
              Review flagged ({flagged.size}) →
            </button>
          )}
        </div>
        <nav
          aria-label="Question navigator"
          className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border bg-surface-1 p-2"
        >
          {questions.map((q, i) => {
            const isAnswered = q.id in answers;
            const isCurrent = i === index;
            const isFlagged = flagged.has(q.id);
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-current={isCurrent ? 'true' : undefined}
                aria-label={`Question ${i + 1}${isAnswered ? ', answered' : ', unanswered'}${isFlagged ? ', flagged' : ''}`}
                className={cn(
                  'relative inline-flex h-9 w-9 items-center justify-center rounded-sm border font-mono text-[12px] tabular-nums transition-[color,background-color,border-color] duration-med ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1',
                  isCurrent
                    ? 'border-accent text-text-on-accent'
                    : isAnswered
                      ? 'border-accent bg-accent text-text-on-accent hover:opacity-90'
                      : 'border-border bg-surface-2 text-text-muted hover:border-accent',
                  isFlagged && !isCurrent && 'ring-2 ring-warning ring-offset-1',
                )}
              >
                {isCurrent && (
                  <motion.span
                    layoutId={reduced ? undefined : NAV_INDICATOR_LAYOUT_ID}
                    transition={navIndicator}
                    className="absolute inset-0 -z-[1] rounded-sm bg-accent"
                    aria-hidden="true"
                  />
                )}
                <span className="relative">{i + 1}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Open-book code lookup panel (spec 8.4). Timer keeps running — it's open-book. */}
      <CodeLookup open={codeLookupOpen} onClose={() => setCodeLookupOpen(false)} />

      {/* Blank-warning confirmation (spec 8.6) — fires when submitting with unanswered Qs.
          Radix Dialog gives focus trap, aria-modal, Esc-to-cancel, scroll-lock, and
          focus restore to the Submit trigger on the critical, timed, paid submit path. */}
      <Dialog open={blankConfirmOpen} onOpenChange={setBlankConfirmOpen}>
        <DialogContent side="center" hideClose className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {questions.length - Object.keys(answers).length} question
              {questions.length - Object.keys(answers).length === 1 ? '' : 's'} left blank
            </DialogTitle>
            <DialogDescription>
              Blanks count as wrong. Want to fill them in first?
            </DialogDescription>
          </DialogHeader>
          <div className="mt-6 flex gap-3">
            <Button
              variant="ghost"
              className="flex-1"
              onClick={() => {
                setBlankConfirmOpen(false);
                const firstBlank = questions.findIndex((q) => !(q.id in answers));
                if (firstBlank >= 0) setIndex(firstBlank);
              }}
            >
              Go back and answer
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                setBlankConfirmOpen(false);
                void submit();
              }}
              loading={grading}
            >
              Submit anyway
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface ExamResultsProps {
  result: ExamResult;
  questions: PublicQuestion[];
  answers: Record<string, number>;
  answerKey: Record<string, number>;
  explanations: Record<string, string>;
  topicTitles: Record<string, string>;
  examAttemptId: string;
}

function ExamResults({
  result,
  questions,
  answers,
  answerKey,
  explanations,
  topicTitles,
  examAttemptId,
}: ExamResultsProps) {
  const reduced = useReducedMotionSafe();
  const pct = Math.round(result.score * 100);
  const container = reduced
    ? reduce({ initial: {}, enter: { transition: { staggerChildren: 0.06 } } })
    : { initial: {}, enter: { transition: { staggerChildren: 0.06 } } };

  // Weak objectives (those with a score < 65%) for the "Fix it" links.
  const weakBreakdown = result.breakdown
    .filter((b) => b.score < PASS_MARK)
    .sort((a, b) => a.score - b.score); // weakest first

  // Review defaults to the misses (blanks included — they score wrong); the
  // original question numbers are preserved through the filter.
  const [showAllReview, setShowAllReview] = React.useState(false);
  const indexed = questions.map((q, i) => ({ q, i }));
  const wrongItems = indexed.filter(({ q }) => (q.id in answers ? answers[q.id] : null) !== answerKey[q.id]);
  const reviewItems = showAllReview ? indexed : wrongItems;

  return (
    <div className="flex flex-col gap-8">
      {/* Score header — spec 5.5 exact copy */}
      <Card variant={result.passed ? 'feature' : 'default'} as="section">
        <div className="flex flex-wrap items-center gap-6">
          <GaugeDial
            value={pct}
            size={120}
            label="Exam score"
            valueUnit="percent score"
            zoneMode="score"
            summitValue={Math.round(result.passMark * 100)}
            live
          />
          <div className="flex flex-col gap-2">
            <p className="font-mono text-3xl font-bold tabular-nums">
              {pct}<span className="text-text-muted">%</span>
              {' — '}
              <span className={result.passed ? 'text-success-text' : 'text-warning-text'}>
                {result.passed ? 'Pass' : 'Not yet'}
              </span>
            </p>
            <p className="text-body text-text-secondary">
              {result.passed
                ? "That's a pass. Do it twice and you're exam-ready."
                : `${result.correct} of ${result.total} correct — not yet. Here's exactly where the marks went.`}
            </p>
            <p className="text-label text-text-muted">
              Pass mark {Math.round(result.passMark * 100)}%
              {result.passMark !== PASS_MARK ? ` (${Math.round(PASS_MARK * 100)}% SOPEEC)` : ''}
            </p>
          </div>
        </div>
      </Card>

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-h3 font-semibold text-text">By objective</h2>
        {result.breakdown.map((b) => (
          <div key={b.topicId} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-body">
              <span>{topicTitles[b.topicId] ?? b.title}</span>
              <span className="font-mono tabular-nums text-text-secondary">
                {b.correct}/{b.total} · {Math.round(b.score * 100)}%
              </span>
            </div>
            <ProgressBar value={b.score * 100} gradient label={`${b.title} score`} />
          </div>
        ))}
      </section>

      <motion.section
        className="flex flex-col gap-4"
        variants={container}
        initial="initial"
        animate="enter"
      >
        {/* WRONG-FIRST review (founder: "after the exam it should explain all
            wrong answers"): every miss with its explanation led the list all
            along, but buried among ~100 correct cards it read as absent. Default
            to the misses (blanks included — they count wrong); one toggle shows
            the full paper. */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-h3 font-semibold text-text">
            Answer review{' '}
            <span className="font-mono text-body font-normal tabular-nums text-text-muted">
              — {wrongItems.length} to learn from
            </span>
          </h2>
          {wrongItems.length < questions.length && (
            <button
              type="button"
              onClick={() => setShowAllReview((v) => !v)}
              className="min-h-[44px] font-mono text-label text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {showAllReview ? `Wrong only (${wrongItems.length})` : `Show all ${questions.length}`}
            </button>
          )}
        </div>
        {wrongItems.length === 0 && !showAllReview && (
          <Callout tone="live">
            Every question correct — a clean sheet. The full paper is available under &ldquo;Show
            all&rdquo;.
          </Callout>
        )}
        {reviewItems.map(({ q, i }) => {
          const correctIndex = answerKey[q.id];
          const chosen = q.id in answers ? answers[q.id] : null;
          const gotIt = chosen === correctIndex;
          const item = reduced
            ? reduce({ initial: { opacity: 0, y: 8 }, enter: { opacity: 1, y: 0 } })
            : {
                initial: { opacity: 0, y: 8 },
                enter: { opacity: 1, y: 0, transition: { duration: 0.22 } },
              };
          return (
            <motion.div key={q.id} variants={item}>
              <Card as="article">
                <div className="mb-3 flex items-center gap-2">
                  <Badge tone="neutral">Q{i + 1}</Badge>
                  <Badge tone={gotIt ? 'live' : 'fault'}>{gotIt ? 'Correct' : 'Incorrect'}</Badge>
                </div>
                {/* Big legible review question — sans. */}
                <h3 className="mb-4 font-sans text-[17px] font-semibold leading-snug text-text">
                  {q.stem}
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {optionDisplayOrder(`${q.id}:${examAttemptId}`, q.options.length).map(
                    (origIdx, pos) => {
                      const isCorrect = origIdx === correctIndex;
                      const isChosen = origIdx === chosen;
                      return (
                        <li
                          key={origIdx}
                          className={cn(
                            'flex items-center gap-2 rounded-sm border px-3 py-2 text-body',
                            // Calm: the correct option always fills emerald (the eye
                            // goes to the answer); a wrong pick is neutral-muted, not
                            // an alarming red fill.
                            isCorrect
                              ? 'border-success-border bg-success-soft text-success-text'
                              : isChosen
                                ? 'border-border-strong bg-surface-2 text-text-secondary'
                                : 'border-border text-text-secondary',
                          )}
                        >
                          <span className="font-mono font-bold tabular-nums">
                            {OPTION_KEYS[pos] ?? pos + 1}
                          </span>
                          <span className="flex-1">{q.options[origIdx]}</span>
                          {isCorrect && <AnswerCheckmark size={18} />}
                          {isChosen && !isCorrect && (
                            <span className="font-sans text-micro uppercase tracking-wide text-text-muted">
                              Your pick
                            </span>
                          )}
                        </li>
                      );
                    },
                  )}
                </ul>
                {explanations[q.id] && (
                  <Callout className="mt-3" tone="neutral">
                    {explanations[q.id]}
                  </Callout>
                )}
                <div className="mt-3 flex justify-end">
                  <ReportProblem kind="question" itemId={q.id} />
                </div>
              </Card>
            </motion.div>
          );
        })}
      </motion.section>

      {/* Where you lost marks — mandatory forward CTAs (spec 2.5: no dead-end screens). */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-1 p-6">
        <h2 className="font-serif text-h3 font-semibold text-text">Where to go next</h2>
        {weakBreakdown.length > 0 ? (
          <>
            <p className="text-body text-text-secondary">
              These topics are below the pass line. Each is one short session to fix.
            </p>
            <ul className="flex flex-col gap-2">
              {weakBreakdown.slice(0, 5).map((b) => (
                <li key={b.topicId}>
                  <Link
                    href={`/practice?topic=${b.topicId}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-bg p-3 transition-colors hover:border-accent"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-body font-semibold text-text">
                        {topicTitles[b.topicId] ?? b.title}
                      </span>
                      <span className="text-label text-warning-text">
                        {Math.round(b.score * 100)}% — needs work
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-label text-accent">Fix it →</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-body text-text-secondary">
            Every objective is above the pass line. Keep sharp with due reviews.
          </p>
        )}

        <div className="flex flex-wrap gap-3 border-t border-border pt-4">
          {weakBreakdown.length > 0 && (
            <Link
              href={`/practice?topic=${weakBreakdown[0]!.topicId}`}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-[15px] font-medium text-text-on-accent shadow-accent transition-colors hover:bg-accent-hover"
            >
              Turn this into your next session →
            </Link>
          )}
          <Link
            href="/learn"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-border bg-surface-1 px-5 py-2.5 text-[15px] font-medium text-text shadow-card transition-colors hover:border-accent hover:text-accent"
          >
            Back to your map
          </Link>
        </div>
      </section>
    </div>
  );
}
