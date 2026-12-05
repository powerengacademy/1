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
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import { AnswerCheckmark } from '@/modules/practice/components/answer-checkmark';
import { reportError } from '@/lib/monitoring/report';
import { optionDisplayOrder } from '@/lib/option-order';
import { cn } from '@/lib/utils';
import type { ExamAnswer, ExamConfig, ExamResult, PublicQuestion } from '@/contracts';
import { PASS_MARK } from '@/contracts';
import { MOCK_PASS_THRESHOLD, REQUIRED_MOCKS } from '@/modules/learning';
import { buildExamVerdict, type SittingKind } from '@/modules/learning/exam-verdict';
import { CodeLookup } from '@/modules/learning/components/code-lookup';
import { DEFAULT_SET_SIZE, drillTopicsHref, pickWorstObjectives } from '../practice/session';
import { trackEvent } from '@/lib/analytics/track-event';
import {
  readExamSnapshot,
  writeExamSnapshot,
  clearExamSnapshot,
  isResumable,
  remainingFromSnapshot,
} from './exam-resume';

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Pause before the ONE silent grade-retry — long enough for a transient
 *  mobile-network blip to clear, short enough that the learner just sees the
 *  grading spinner continue. */
const GRADE_RETRY_DELAY_MS = 2000;

interface ExamRunnerProps {
  /** Answer-stripped questions — the client NEVER sees answers until submit. */
  questions: PublicQuestion[];
  config: ExamConfig;
  examAttemptId: string;
  topicTitles: Record<string, string>;
  isSample: boolean;
  /** Display-only paper label for the briefing eyebrow (e.g. "4A"). */
  paperCode?: string | null;
  /** Qualifying mocks already banked for this paper (server-counted at page
   *  load) — lets the verdict credit "mock k of N" and the briefing show the
   *  goal-gradient. null = unknown/not paper-scoped. */
  qualifyingBefore?: number | null;
  /** Server-rendered "past sittings" list, shown on the pre-start briefing only
   *  (never during the live exam). */
  recentSittings?: React.ReactNode;
  /** Delay (ms) before the single silent grade-retry. Test-injectable so the
   *  suite doesn't sit through the real backoff; production uses the default. */
  gradeRetryDelayMs?: number;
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
  paperCode = null,
  qualifyingBefore = null,
  recentSittings = null,
  gradeRetryDelayMs = GRADE_RETRY_DELAY_MS,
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
  /** Grade request failed even after the silent retry — show the BLOCKING
   *  error dialog (audit: a lost grade response used to fail silently). */
  const [submitFailed, setSubmitFailed] = React.useState(false);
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
    setGrading(true);
    setError(null);
    // ONE payload per submit call: any retry (silent or via the failure dialog)
    // resubmits the SAME examAttemptId — the id is minted server-side once per
    // sitting and NEVER re-minted on a retry. The grade route is idempotent on
    // it, so if a request actually landed and only the response was lost in
    // transit, resubmitting harmlessly returns the stored result.
    const payload = JSON.stringify({
      config,
      submission: buildSubmission(),
      isSample,
    });
    const requestGrade = async () => {
      const res = await fetch('/api/practice/exam/grade', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
      });
      if (!res.ok) throw new Error(`Grading failed (${res.status})`);
      return (await res.json()) as {
        result: ExamResult;
        answerKey: Record<string, number>;
        explanations: Record<string, string>;
      };
    };
    try {
      let data: Awaited<ReturnType<typeof requestGrade>>;
      try {
        data = await requestGrade();
      } catch (first) {
        // SILENT AUTO-RETRY (audit: silent submit failure on flaky mobile
        // networks): one transient blip must not alarm a 2.5-hour sitting.
        // Hold the grading state ~2s and resend the identical payload once;
        // only a second failure surfaces the blocking dialog below.
        reportError(first, {
          boundary: 'exam-runner/submit',
          examAttemptId,
          phase: 'silent-retry',
        });
        await new Promise((resolve) => setTimeout(resolve, gradeRetryDelayMs));
        data = await requestGrade();
      }
      setResult(data.result);
      setAnswerKey(data.answerKey);
      setExplanations(data.explanations ?? {});
      setSubmitFailed(false);
      setSubmitted(true);
      // Make the URL this attempt's PERMALINK so a refresh reloads the graded
      // sitting from the server (/exam/attempts/[id]) instead of minting a new
      // exam — and Back can't resurrect the dead in-progress state (the entry
      // is replaced, not pushed). replaceState, NOT router.replace: the grade
      // route never blocks results on persistence, so if the attempt row
      // failed to write we must keep these in-memory results on screen rather
      // than navigate into a 404. Sample exams persist nothing — skip.
      if (!isSample) {
        try {
          window.history.replaceState(null, '', `/exam/attempts/${examAttemptId}`);
        } catch {
          // URL polish only — the results are already rendered.
        }
      }
    } catch (e) {
      // Answers stay in state AND the on-device resume snapshot is NOT cleared
      // (it only clears once `submitted` flips true) — the learner retries
      // without losing work. The failure is BLOCKING (dialog below), never a
      // silent client_error the learner can't see.
      reportError(e, { boundary: 'exam-runner/submit', examAttemptId });
      setError("Couldn't reach the grader — your answers are safe on this device. Try again.");
      setSubmitFailed(true);
    } finally {
      setGrading(false);
    }
  }, [buildSubmission, config, examAttemptId, gradeRetryDelayMs, grading, isSample, submitted]);

  // Countdown timer — only runs once the learner clicks "Start the clock".
  // Derived from ABSOLUTE time every tick (never `r - 1`): browsers throttle
  // background-tab intervals, and a decrementing clock silently pauses while
  // the tab is hidden — free extra time on a timed, paid exam. Absolute math
  // means the clock is honest the instant the tab refocuses.
  React.useEffect(() => {
    if (!started || submitted) return;
    const tick = () => {
      setRemaining(config.durationSeconds - Math.round((Date.now() - startRef.current) / 1000));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [started, submitted, config.durationSeconds]);

  // Auto-submit the moment the absolute clock hits zero — ONCE. Without the
  // one-shot guard, every post-failure render re-fired submit() (remaining
  // stays ≤ 0 and `submit`'s identity changes as `grading` toggles), which
  // with the visible-failure dialog would mean an endless resubmit loop
  // underneath it. After a failed auto-submit, retrying is the learner's
  // explicit action via the dialog / Submit button.
  const autoSubmittedRef = React.useRef(false);
  React.useEffect(() => {
    if (started && !submitted && remaining <= 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void submit();
    }
  }, [started, submitted, remaining, submit]);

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
    // THE PRE-START BRIEFING — cast iron, full content width, ONE unmissable
    // action with its contract printed under it ("Not now" demoted to a text
    // link: Hick's law, one button on this screen). Past sittings ride below
    // the briefing (server-rendered) and vanish once the clock starts.
    return (
      <>
      <section
        aria-labelledby="exam-briefing-heading"
        className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
      >
        <div className="grid items-center gap-8 p-6 md:p-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
              <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
              Pre-start briefing{paperCode ? ` — Paper ${paperCode}` : ''}
            </p>
            <h2
              id="exam-briefing-heading"
              className="mt-4 max-w-[20ch] font-serif text-[28px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[34px] [text-wrap:balance]"
            >
              Full exam simulation. <em className="not-italic text-accent-bright">The real sitting.</em>
            </h2>
            <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
              This is the real format and pacing. Treat it like exam day — no notes you
              wouldn&apos;t have, no interruptions. You won&apos;t see answers until you submit.
            </p>
            <p className="mt-3 font-mono text-xs leading-relaxed text-on-iron-muted">
              Aim higher than the pass mark — clearing{' '}
              <b className="font-semibold text-on-iron">{Math.round(MOCK_PASS_THRESHOLD * 100)}%+</b>{' '}
              under the clock is how you prove you&apos;re ready.
            </p>
            {config.paperId !== null && qualifyingBefore !== null && (
              <p className="mt-2 font-mono text-xs leading-relaxed text-on-iron-muted">
                Qualifying mocks banked on this paper:{' '}
                <b className="font-semibold text-on-iron">
                  {Math.min(qualifyingBefore, REQUIRED_MOCKS)} of {REQUIRED_MOCKS}
                </b>
              </p>
            )}
          </div>
          <div className="rounded-xl border border-on-iron/15 bg-on-iron/5 p-5">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-on-iron-muted">
              When you&apos;re ready
            </h3>
            <Button
              size="lg"
              fullWidth
              className="mt-3"
              onClick={() => {
                startRef.current = Date.now();
                setStarted(true);
                trackEvent('exam_started');
              }}
            >
              Start the {durationLabel} clock →
            </Button>
            <p className="mt-3 font-mono text-xs leading-relaxed text-on-iron-muted">
              No feedback until you submit. Blanks count wrong. The clock does not pause.
            </p>
            <Link
              href="/learn"
              className="mt-3 inline-flex min-h-[44px] items-center text-[13px] font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron"
            >
              Not now — back to your path
            </Link>
          </div>
        </div>
        <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 sm:grid-cols-4">
          <BriefingStripCell label="Questions">{q}</BriefingStripCell>
          <BriefingStripCell label="Time">{durationLabel}</BriefingStripCell>
          <BriefingStripCell label="Open book">Codes</BriefingStripCell>
          <BriefingStripCell label="Pass">{Math.round(config.passMark * 100)}%</BriefingStripCell>
        </dl>
        {/* The line to beat, drawn on the panel's edge. */}
        <div aria-hidden="true" className="relative h-[3px] bg-iron-700">
          <div
            className="absolute inset-y-0 w-[3px] bg-danger"
            style={{ left: `${config.passMark * 100}%` }}
          />
        </div>
      </section>
      {recentSittings}
      </>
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
        sittingKind={config.paperId !== null ? 'paper' : 'class'}
        qualifyingBefore={qualifyingBefore}
        // A sample sitting persists nothing — its misses never entered SRS, so
        // the "already queued for review" line must not claim they did.
        missesQueued={!isSample}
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
  const currentOrder = optionDisplayOrder(`${current.id}:${examAttemptId}`, current.options.length, 0, current.options);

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
      {/* THE INSTRUMENT BAR — iron, pinned: the sacred clock (left), the
          answered readout with its redline progress edge (goal-gradient,
          always visible while scrolling), and Submit as a docked paper chip. */}
      <div className="sticky top-12 z-30 -mx-5 bg-iron px-5 text-on-iron shadow-md lg:top-0">
        <div className="relative flex h-14 items-center justify-between gap-3">
          {/* Timer: calm (>15 min) → on-iron; amber (≤15 min) → bezel chip. Never red. */}
          <div className="flex items-center gap-2">
            <span className="sr-only">Time remaining:</span>
            {nearEnd ? (
              <span className="rounded-md bg-warning-soft px-2.5 py-1 font-mono text-xl font-semibold tabular-nums text-warning-text sm:text-2xl">
                {formatClock(remaining)}
              </span>
            ) : (
              <span className="font-mono text-xl font-semibold tabular-nums text-on-iron sm:text-2xl">
                {formatClock(remaining)}
              </span>
            )}
            {twoMin && <Badge tone="amber">2 min</Badge>}
          </div>
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted sm:inline">
            Answered{' '}
            <b className="font-semibold text-on-iron">
              {answeredCount}/{questions.length}
            </b>
            {flagged.size > 0 ? (
              <>
                {' '}
                · Flagged <b className="font-semibold text-on-iron">{flagged.size}</b>
              </>
            ) : null}
          </span>
          {/* Compact readout at 375 — progress must never vanish on mobile. */}
          <span className="font-mono text-[12px] tabular-nums text-on-iron-muted sm:hidden">
            <span className="sr-only">Answered </span>
            <b className="font-semibold text-on-iron">{answeredCount}</b>/{questions.length}
          </span>
          <Button
            variant="ghost"
            className="focus-visible:ring-accent-bright"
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
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] bg-iron-700">
            <div
              className="h-full bg-accent-bright transition-[width] duration-med ease-standard motion-reduce:transition-none"
              style={{ width: `${(answeredCount / questions.length) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {warnedFifteenRef.current && nearEnd && !twoMin && (
        <span className="text-micro text-warning-text">
          15 minutes left — make sure every question has an answer (blanks count wrong).
        </span>
      )}

      {error && (
        <Callout tone="fault" role="alert">
          {error}
        </Callout>
      )}

      {/* TWO-ZONE CHAMBER: the question is the hero (left), the navigator is
          the sticky instrument sidebar at 1440 — desktop finally uses its width. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      {/* Question — rises in on each navigator jump (no hard snap). */}
      <motion.div key={current.id} variants={chunk} initial="initial" animate="enter" className="lg:order-1">
        <Card as="section">
          <div className="mb-4 flex items-center justify-between gap-2">
            {/* Engraved readout, not an amber badge — amber was a competing
                saturation on every single screen. */}
            <span className="whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
              Question <b className="font-semibold text-text">{index + 1}</b> of {questions.length}
            </span>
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
          {/* The STEM — Archivo display voice, the same register as practice. */}
          <h2 className="mb-7 max-w-[36ch] font-serif text-[22px] font-semibold leading-[1.3] tracking-tight text-text sm:text-[26px]">
            <TechnicalText text={current.stem} />
          </h2>

          <OptionGroup label={`Question ${index + 1} answer choices`}>
            {currentOrder.map((origIdx, pos) => (
              <OptionButton
                key={origIdx}
                optionKey={OPTION_KEYS[pos] ?? String(pos + 1)}
                selected={answers[current.id] === origIdx}
                onClick={() => setAnswers((a) => ({ ...a, [current.id]: origIdx }))}
                className="min-h-[56px] sm:py-4"
              >
                <TechnicalText text={current.options[origIdx] ?? ''} />
              </OptionButton>
            ))}
          </OptionGroup>

          {/* ONE forward action, wide thumb target at 375; Previous stays quiet. */}
          <div className="mt-6 flex items-center gap-3">
            <Button
              variant="ghost"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
            >
              Previous
            </Button>
            {index < questions.length - 1 ? (
              <Button
                size="lg"
                className="ml-auto flex-1 sm:flex-none"
                onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
              >
                Next
              </Button>
            ) : (
              <Button
                size="lg"
                className="ml-auto flex-1 sm:flex-none"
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

      {/* Question map — the instrument sidebar at 1440 (sticky, clears the h-14
          iron bar), below the question at 375 where it stays capped so the
          question remains the page. The map is a tool, not the page. */}
      <div className="flex flex-col gap-2 lg:order-2 lg:sticky lg:top-20">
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
          // scrollbar-gutter:stable reserves the scrollbar lane permanently, so
          // the wrap capacity can't flip (7↔8 columns) as content/scrollbars
          // change while stepping through questions.
          className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border bg-surface-1 p-2 [scrollbar-gutter:stable] lg:max-h-[440px]"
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
        {/* Open-book reference lives with the instruments (relocated from the
            deleted secondary-controls row — same handler + aria-label). */}
        <Button
          variant="ghost"
          fullWidth
          onClick={() => setCodeLookupOpen(true)}
          aria-label="Open code lookup"
        >
          Code lookup
        </Button>
      </div>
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

      {/* GRADE-FAILURE dialog (audit: silent submit failure) — a BLOCKING error
          in the runner's dialog language, shown only after the silent retry also
          failed. "Try again" resubmits the SAME examAttemptId (grade routes are
          idempotent on it), so a response lost in transit can never double-grade.
          The dialog stays open through a retry (spinner on the button) and closes
          on success or explicit dismissal; the inline fault Callout above the
          question persists as the on-page record after dismissal. */}
      <Dialog open={submitFailed} onOpenChange={setSubmitFailed}>
        <DialogContent side="center" hideClose className="max-w-md">
          <DialogHeader>
            <DialogTitle>Couldn&apos;t reach the grader</DialogTitle>
            <DialogDescription>
              Your answers are safe on this device — nothing was lost. Check your connection and
              try again: it resubmits this same sitting, never a new one.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-6 flex gap-3">
            <Button variant="ghost" className="flex-1" onClick={() => setSubmitFailed(false)}>
              Back to the paper
            </Button>
            <Button className="flex-1" onClick={() => void submit()} loading={grading}>
              Try again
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
  /** How this sitting relates to the exam-ready gate — drives the verdict band copy. */
  sittingKind?: SittingKind;
  /** Qualifying mocks banked on this paper BEFORE this sitting (null = unknown). */
  qualifyingBefore?: number | null;
  /** Replay eyebrow override, e.g. "Past sitting · Jul 12, 2026" (attempt page). */
  sittingLabel?: string | null;
  /** Stored answers whose question has since been retired (replay page only). */
  unresolvedCount?: number;
  /**
   * Whether this sitting's ANSWERED misses actually entered the spaced-review
   * queue. TRUE for every persisted sitting: all three grade routes run the
   * shared exam-fold (modules/practice/exam-fold.ts), which intakes each
   * answered miss due tomorrow — blanks are zero evidence and are never queued.
   * The live runner passes false for sample sittings (nothing persists); the
   * replay page only serves persisted rows, so the default stands.
   */
  missesQueued?: boolean;
}

/**
 * The graded verdict + wrong-first answer review. Exported: the attempt replay
 * page (/exam/attempts/[id]) renders the SAME component from the persisted row,
 * so live results and replays can never diverge.
 */
export function ExamResults({
  result,
  questions,
  answers,
  answerKey,
  explanations,
  topicTitles,
  examAttemptId,
  sittingKind = 'class',
  qualifyingBefore = null,
  sittingLabel = null,
  unresolvedCount = 0,
  missesQueued = true,
}: ExamResultsProps) {
  const reduced = useReducedMotionSafe();
  const pct = Math.round(result.score * 100);
  // Band-aware verdict (audit: "do it twice and you're exam-ready" told a 65%
  // passer a falsehood — the gate is REQUIRED_MOCKS timed mocks at
  // MOCK_PASS_THRESHOLD). Every number below derives from readiness.ts.
  const verdict = buildExamVerdict({
    correct: result.correct,
    total: result.total,
    score: result.score,
    passMark: result.passMark,
    kind: sittingKind,
    qualifyingBefore,
  });
  const container = reduced
    ? reduce({ initial: {}, enter: { transition: { staggerChildren: 0.06 } } })
    : { initial: {}, enter: { transition: { staggerChildren: 0.06 } } };

  // Weak objectives (those with a score < 65%) for the "Fix it" links.
  const weakBreakdown = result.breakdown
    .filter((b) => b.score < PASS_MARK)
    .sort((a, b) => a.score - b.score); // weakest first

  // THE DRILL HANDOFF (audit: the replay "diagnoses beautifully then dead-ends"):
  // the sitting's worst diagnosable objectives (below-65 first, <2-question
  // objectives skipped as noise, capped) become ONE multi-topic practice set.
  const drillTargets = pickWorstObjectives(result.breakdown);

  // Review defaults to the misses (blanks included — they score wrong); the
  // original question numbers are preserved through the filter.
  const [showAllReview, setShowAllReview] = React.useState(false);
  const indexed = questions.map((q, i) => ({ q, i }));
  const wrongItems = indexed.filter(({ q }) => (q.id in answers ? answers[q.id] : null) !== answerKey[q.id]);
  const reviewItems = showAllReview ? indexed : wrongItems;
  // ANSWERED misses only — exactly what the grade routes' exam-fold intook for
  // spaced review (blanks count against the score but are never queued), so the
  // quiet "already queued" line below can never over-claim.
  const answeredMissCount = questions.filter(
    (q) => q.id in answers && answers[q.id] !== answerKey[q.id],
  ).length;

  return (
    <div className="flex flex-col gap-8">
      {/* THE VERDICT BAND — the graded result on iron, the score instrument
          docked on paper (Direction A: verdict on iron, work on paper). */}
      <section className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg">
        <div className="grid items-center gap-8 p-6 md:p-8 lg:grid-cols-[auto_minmax(0,1fr)]">
          <div className="mx-auto w-fit rounded-2xl bg-surface-1 px-6 pb-4 pt-5 shadow-lg">
            <GaugeDial
              value={pct}
              size={150}
              label="Exam score"
              valueUnit="percent score"
              zoneMode="score"
              summitValue={Math.round(result.passMark * 100)}
              live
            />
            <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary">
              {pct} of 100 · pass {Math.round(result.passMark * 100)}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
              <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
              {sittingLabel ?? 'Graded result'}
            </p>
            <p className="mt-4 font-serif text-[30px] font-semibold leading-[1.08] tracking-tight text-on-iron sm:text-[36px]">
              {pct}% —{' '}
              <em className="not-italic text-accent-bright">
                {verdict.band === 'qualifying'
                  ? 'Qualifying.'
                  : verdict.band === 'pass'
                    ? 'Pass.'
                    : 'Not yet.'}
              </em>
            </p>
            <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
              {verdict.detail}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 sm:grid-cols-3">
          <BriefingStripCell label="Correct">
            {result.correct}/{result.total}
          </BriefingStripCell>
          <BriefingStripCell label="Pass mark">
            {Math.round(result.passMark * 100)}%
            {result.passMark !== PASS_MARK ? ` (${Math.round(PASS_MARK * 100)}% SOPEEC)` : ''}
          </BriefingStripCell>
          <BriefingStripCell label="Time used">{formatClock(result.durationSeconds)}</BriefingStripCell>
        </dl>
        <div aria-hidden="true" className="relative h-[3px] bg-iron-700">
          <div className="h-full bg-accent-bright" style={{ width: `${pct}%` }} />
          <div
            className="absolute inset-y-0 w-[3px] bg-danger"
            style={{ left: `${result.passMark * 100}%` }}
          />
          {/* The qualifying line (readiness.ts) — the bar that actually banks. */}
          {sittingKind !== 'chapter' && (
            <div
              className="absolute inset-y-0 w-[3px] bg-on-iron/60"
              style={{ left: `${MOCK_PASS_THRESHOLD * 100}%` }}
            />
          )}
        </div>
      </section>

      {unresolvedCount > 0 && (
        <Callout tone="amber">
          {unresolvedCount} question{unresolvedCount === 1 ? '' : 's'} from this sitting{' '}
          {unresolvedCount === 1 ? 'has' : 'have'} since been retired from the bank — showing the{' '}
          {questions.length} still available. The graded score above is unchanged.
        </Callout>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-h3 font-semibold text-text">By objective</h2>
        {/* Two columns at 1440 so this isn't a single skinny bar column. */}
        <div className="grid gap-x-10 gap-y-3 lg:grid-cols-2">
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
        </div>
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
                  <TechnicalText text={q.stem} />
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {optionDisplayOrder(`${q.id}:${examAttemptId}`, q.options.length, 0, q.options).map(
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
                          <span className="flex-1"><TechnicalText text={q.options[origIdx] ?? ''} /></span>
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
                    <TechnicalBlock text={explanations[q.id]!} />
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

        <div className="flex flex-col gap-3 border-t border-border pt-4">
          {/* ONE primary forward action: the sitting's worst objectives as a
              single plan set (Hick's law — this replaces the old single-topic
              "next session" link whenever a real multi-objective pick exists). */}
          {drillTargets.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <Link
                href={drillTopicsHref(drillTargets.map((t) => t.topicId))}
                className="inline-flex min-h-[48px] w-fit items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-[15px] font-medium text-text-on-accent shadow-accent transition-colors hover:bg-accent-hover"
              >
                Drill my weakest from this sitting →
              </Link>
              <p className="font-mono text-[11px] leading-relaxed tracking-[0.04em] text-text-muted">
                {drillTargets.map((t) => topicTitles[t.topicId] ?? t.title).join(' · ')} —{' '}
                {DEFAULT_SET_SIZE} questions
              </p>
            </div>
          )}
          {/* NOT a button: exam-fold already queued every answered miss due
              tomorrow — surface the truth quietly instead of faking an action. */}
          {missesQueued && answeredMissCount > 0 && (
            <p className="text-[13px] leading-relaxed text-text-muted">
              {sittingLabel
                ? `Your ${answeredMissCount} ${answeredMissCount === 1 ? 'miss was' : 'misses were'} queued for spaced review after this sitting.`
                : `Your ${answeredMissCount} ${answeredMissCount === 1 ? 'miss is' : 'misses are'} already queued for tomorrow's review.`}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {drillTargets.length === 0 && weakBreakdown.length > 0 && (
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
        </div>
      </section>
    </div>
  );
}

/** Engraved readout cell for the iron briefing/verdict strips (Direction A). */
function BriefingStripCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-on-iron/10 px-4 py-3 first:border-t-0 sm:border-t-0 [&+&]:sm:border-l [&+&]:sm:border-on-iron/10">
      <dt className="sr-only">{label}</dt>
      <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
        {label}{' '}
        <span className="font-semibold normal-case tracking-normal text-on-iron">{children}</span>
      </dd>
    </div>
  );
}
