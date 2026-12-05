'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Badge,
  Button,
  Callout,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ErrorState,
  GaugeDial,
  LoadingState,
  OptionButton,
  OptionGroup,
  reduce,
  Stat,
  useReducedMotionSafe,
} from '@/components/ui';
import { ReportProblem } from '@/components/feedback/report-problem';
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import { AnswerCheckmark } from '@/modules/practice/components/answer-checkmark';
import { CodeLookup } from './code-lookup';
import { reportError } from '@/lib/monitoring/report';
import { optionDisplayOrder } from '@/lib/option-order';
import {
  learningExamKey,
  readLearningExamSnapshot,
  writeLearningExamSnapshot,
  clearLearningExamSnapshot,
  isResumable,
  remainingFromSnapshot,
} from './learning-exam-resume';
import { cn } from '@/lib/utils';
import type { PublicQuestion } from '@/contracts';
import { MOCK_PASS_THRESHOLD } from '../readiness';
import { buildExamVerdict } from '../exam-verdict';

/**
 * Shared client runner for CHAPTER and MOCK exams. It assembles from the given
 * endpoint (server returns PublicQuestions only — no answer leak before submit),
 * runs a timed single-best-answer paper, submits to the grade endpoint, and shows
 * the graded result with a per-topic breakdown and answer review.
 */

interface ExamConfig {
  courseId: string;
  paperId: string | null;
  questionCount: number;
  durationSeconds: number;
  passMark: number;
}
interface AssembleResponse {
  examAttemptId: string;
  config: ExamConfig;
  questions: PublicQuestion[];
}
interface Breakdown {
  topicId: string;
  title: string;
  total: number;
  correct: number;
  score: number;
}
interface GradeResponse {
  result: {
    score: number;
    passed: boolean;
    total: number;
    correct: number;
    passMark: number;
    breakdown: Breakdown[];
  };
  answerKey: Record<string, number>;
  explanations: Record<string, string>;
  note?: string;
}

type Phase = 'loading' | 'prestart' | 'error' | 'active' | 'submitting' | 'done';

/** Pause before the ONE silent grade-retry — long enough for a transient
 *  mobile-network blip to clear, short enough that the learner just sees the
 *  grading spinner continue. */
const GRADE_RETRY_DELAY_MS = 2000;

function mmss(total: number): string {
  const m = Math.floor(Math.max(0, total) / 60);
  const s = Math.max(0, total) % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function LearningExamRunner({
  title,
  assembleUrl,
  assembleBody,
  gradeUrl,
  gradeExtra,
  examKind = 'mock',
  gradeRetryDelayMs = GRADE_RETRY_DELAY_MS,
}: {
  title: string;
  assembleUrl: string;
  assembleBody: Record<string, unknown>;
  gradeUrl: string;
  gradeExtra: Record<string, unknown>;
  /** Mock counts toward readiness (85% framing); chapter is a formative 65% check. */
  examKind?: 'mock' | 'chapter';
  /** Delay (ms) before the single silent grade-retry. Test-injectable so the
   *  suite doesn't sit through the real backoff; production uses the default. */
  gradeRetryDelayMs?: number;
}) {
  const reduced = useReducedMotionSafe();
  const [phase, setPhase] = React.useState<Phase>('loading');
  // Navigator state: one question at a time, with flag-for-review + a blank guard,
  // at parity with the standalone /exam simulator (CLAUDE.md §5.5).
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [flagged, setFlagged] = React.useState<Set<string>>(() => new Set());
  const [blankConfirmOpen, setBlankConfirmOpen] = React.useState(false);
  const [codeLookupOpen, setCodeLookupOpen] = React.useState(false);
  const [error, setError] = React.useState<string>('');
  const [data, setData] = React.useState<AssembleResponse | null>(null);
  const [answers, setAnswers] = React.useState<Record<string, number>>({});
  const [remaining, setRemaining] = React.useState<number>(0);
  const [result, setResult] = React.useState<GradeResponse | null>(null);
  /** Grade request failed even after the silent retry — show the BLOCKING
   *  error dialog (audit: a lost grade response used to fail near-silently). */
  const [submitFailed, setSubmitFailed] = React.useState(false);
  const [locked, setLocked] = React.useState(false);
  const startRef = React.useRef<number>(0);
  const startedAtRef = React.useRef<number>(0);
  const storageKeyRef = React.useRef(learningExamKey(assembleUrl, assembleBody));
  const autoSubmitted = React.useRef(false);

  // Assemble once on mount — or RESUME an in-progress paper from a valid,
  // non-expired snapshot, so a refresh doesn't mint a new paper and wipe answers.
  React.useEffect(() => {
    let active = true;
    const key = storageKeyRef.current;
    const snap = readLearningExamSnapshot(key);
    const now = Date.now();
    if (isResumable(snap, now)) {
      setData({ examAttemptId: snap.examAttemptId, config: snap.config, questions: snap.questions });
      setAnswers(snap.answers);
      setFlagged(new Set(snap.flagged));
      startRef.current = snap.config.durationSeconds;
      startedAtRef.current = snap.startedAtMs;
      setRemaining(remainingFromSnapshot(snap, now));
      setPhase('active');
      return;
    }
    if (snap) clearLearningExamSnapshot(key); // stale/expired
    (async () => {
      try {
        const res = await fetch(assembleUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(assembleBody),
        });
        if (!active) return;
        if (res.status === 402) {
          setLocked(true);
          setError('Mock exams are part of a paid plan.');
          setPhase('error');
          return;
        }
        if (res.status === 409) {
          setError(
            "This exam's questions are still in preparation (content not yet verified). Check back soon.",
          );
          setPhase('error');
          return;
        }
        if (!res.ok) {
          setError('Could not start the exam. Please try again.');
          setPhase('error');
          return;
        }
        const body = (await res.json()) as AssembleResponse;
        if (!active) return;
        if (!body.questions || body.questions.length === 0) {
          setError('This exam has no questions available yet — please check back soon.');
          setPhase('error');
          return;
        }
        setData(body);
        setRemaining(body.config.durationSeconds);
        startRef.current = body.config.durationSeconds;
        setPhase('prestart'); // show pre-start screen before starting the clock
      } catch (e) {
        if (active) {
          reportError(e, { boundary: 'learning-exam-runner/assemble', assembleUrl });
          setError('Could not start the exam. Please try again.');
          setPhase('error');
        }
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = React.useCallback(async () => {
    if (!data || phase === 'submitting' || phase === 'done') return;
    setPhase('submitting');
    setError('');
    const durationSeconds = Math.max(0, startRef.current - remaining);
    const submission = {
      examAttemptId: data.examAttemptId,
      answers: data.questions.map((q) => ({
        questionId: q.id,
        selectedIndex: q.id in answers ? answers[q.id]! : null,
      })),
      durationSeconds,
    };
    // ONE payload per submit call: any retry (silent or via the failure dialog)
    // resubmits the SAME examAttemptId — the id was minted at assembly and is
    // never re-minted on a retry. The grade route is idempotent on it, so if a
    // request actually landed and only the response was lost in transit,
    // resubmitting harmlessly returns the stored result.
    const payload = JSON.stringify({ examAttemptId: data.examAttemptId, ...gradeExtra, submission });
    const requestGrade = async () => {
      const res = await fetch(gradeUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
      });
      if (!res.ok) throw new Error(`Grading failed (${res.status})`);
      return (await res.json()) as GradeResponse;
    };
    try {
      let graded: GradeResponse;
      try {
        graded = await requestGrade();
      } catch (first) {
        // SILENT AUTO-RETRY (audit: silent submit failure on flaky mobile
        // networks): one transient blip must not alarm a ~3-hour sitting.
        // Hold the submitting state ~2s and resend the identical payload once;
        // only a second failure surfaces the blocking dialog below.
        reportError(first, {
          boundary: 'learning-exam-runner/submit',
          gradeUrl,
          phase: 'silent-retry',
        });
        await new Promise((resolve) => setTimeout(resolve, gradeRetryDelayMs));
        graded = await requestGrade();
      }
      setResult(graded);
      setSubmitFailed(false);
      setPhase('done');
      // The graded sitting persists to exam_attempts — make the URL its
      // permanent replay (/exam/attempts/[id]) so a refresh reloads THIS
      // result instead of assembling a fresh paper, and Back can't resurrect
      // the dead in-progress state. replaceState (not a navigation): grading
      // never blocks on persistence, so the in-memory result must stay on
      // screen even if the row write hiccupped.
      try {
        window.history.replaceState(null, '', `/exam/attempts/${data.examAttemptId}`);
      } catch {
        // URL polish only.
      }
    } catch (e) {
      // Answers stay in state AND the on-device resume snapshot is NOT cleared
      // (it only clears once phase reaches 'done') — the learner retries
      // without losing work. The failure is BLOCKING (dialog below), never a
      // near-invisible inline note.
      reportError(e, { boundary: 'learning-exam-runner/submit', gradeUrl });
      setError("Couldn't reach the grader — your answers are safe on this device. Try again.");
      setSubmitFailed(true);
      setPhase('active');
    }
  }, [data, answers, remaining, gradeUrl, gradeExtra, gradeRetryDelayMs, phase]);

  // Countdown; auto-submit at zero.
  React.useEffect(() => {
    if (phase !== 'active') return;
    if (remaining <= 0) {
      // One-shot: if grading fails at zero we must not retrigger every tick.
      if (!autoSubmitted.current) {
        autoSubmitted.current = true;
        void submit();
      }
      return;
    }
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, remaining, submit]);

  // Persist the in-progress paper while active so a refresh resumes it (same
  // questions, same attempt, timer from the absolute start). Best-effort.
  React.useEffect(() => {
    if (phase !== 'active' || !data) return;
    writeLearningExamSnapshot(storageKeyRef.current, {
      v: 1,
      examAttemptId: data.examAttemptId,
      config: data.config,
      questions: data.questions,
      answers,
      flagged: [...flagged],
      startedAtMs: startedAtRef.current,
    });
  }, [phase, data, answers, flagged]);

  // Clear the snapshot once the attempt is submitted (it's done).
  React.useEffect(() => {
    if (phase === 'done') clearLearningExamSnapshot(storageKeyRef.current);
  }, [phase]);

  if (phase === 'loading') {
    return <LoadingState label="Assembling your exam…" />;
  }
  if (phase === 'prestart' && data) {
    const q = data.config.questionCount;
    const hrs = Math.floor(data.config.durationSeconds / 3600);
    const durationLabel = hrs >= 1 ? `${hrs} hour${hrs > 1 ? 's' : ''}` : `${Math.ceil(data.config.durationSeconds / 60)} min`;
    return (
      <Card variant="feature" padding="lg" className="flex flex-col gap-5 max-w-lg mx-auto">
        <div className="flex flex-col gap-2">
          <h2 className="font-serif text-display-2 font-semibold text-text">{title}</h2>
          <p className="font-mono text-label text-text-muted">
            {q} questions · {durationLabel} · open-book for codes · {Math.round(data.config.passMark * 100)}% to pass
          </p>
        </div>
        <p className="text-body text-text-secondary">
          This is the real thing&apos;s shape and pacing. Treat it like exam day — no notes you wouldn&apos;t have,
          no interruptions. You won&apos;t see answers until you submit.
        </p>
        {examKind === 'mock' && (
          <p className="text-label text-accent font-semibold">
            Passing mocks at {Math.round(MOCK_PASS_THRESHOLD * 100)}%+ under the clock is how you
            prove you&apos;re ready.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            size="lg"
            onClick={() => {
              startedAtRef.current = Date.now();
              setPhase('active');
            }}
          >
            Start the clock →
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/learn">Not now</Link>
          </Button>
        </div>
      </Card>
    );
  }

  if (phase === 'error') {
    return (
      <ErrorState
        title={locked ? 'This is a paid feature' : "Couldn't start the exam"}
        description={error}
      >
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {locked && (
            <Button asChild className="min-h-[44px]">
              <Link href="/upgrade">See plans</Link>
            </Button>
          )}
          <Button asChild variant="ghost" className="min-h-[44px]">
            <Link href="/learn">Back to your path</Link>
          </Button>
        </div>
      </ErrorState>
    );
  }

  if (phase === 'done' && result) {
    const r = result.result;
    // Band-aware verdict for MOCKS (same drift-proof source as /exam): a 65%+
    // pass must never read as exam-ready when the gate is MOCK_PASS_THRESHOLD.
    // Chapter exams keep their formative 65% framing (they never bank).
    const verdict =
      examKind === 'mock'
        ? buildExamVerdict({
            correct: r.correct,
            total: r.total,
            score: r.score,
            passMark: r.passMark,
            kind: 'paper',
            qualifyingBefore: null,
          })
        : null;
    return (
      <div className="flex flex-col gap-6">
        <Card variant="feature" padding="lg" className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-h3 font-semibold text-text">{title} — result</h2>
            <Badge
              tone={
                verdict
                  ? verdict.band === 'qualifying'
                    ? 'live'
                    : verdict.band === 'pass'
                      ? 'amber'
                      : 'fault'
                  : r.passed
                    ? 'live'
                    : 'fault'
              }
            >
              {verdict
                ? verdict.band === 'qualifying'
                  ? 'Qualifying'
                  : verdict.band === 'pass'
                    ? 'Pass — not qualifying'
                    : 'Below pass'
                : r.passed
                  ? 'Passed'
                  : 'Below pass'}
            </Badge>
          </div>
          {verdict && <p className="text-body text-text-secondary">{verdict.detail}</p>}
          <div className="flex flex-wrap items-center gap-6">
            {/* The signature score instrument — PASS·65 redline tick + honest alarm-red
                only on a genuine graded fail (score zoneMode). The one live dial here. */}
            <GaugeDial
              value={Math.round(r.score * 100)}
              size={120}
              label="Mock score"
              valueUnit="percent score"
              zoneMode="score"
              summitValue={Math.round(r.passMark * 100)}
              live
            />
            <div className="flex flex-wrap gap-6">
              <Stat value={`${r.correct}/${r.total}`} label="Correct" />
              <Stat value={`${Math.round(r.passMark * 100)}%`} label="Pass mark" tone="live" />
            </div>
          </div>
          {result.note && <p className="text-body text-text-secondary">{result.note}</p>}
          <div className="flex flex-col gap-1">
            <span className="font-mono text-label uppercase tracking-label text-text-muted">
              By objective
            </span>
            <ul className="flex flex-col gap-1.5 text-body text-text-secondary">
              {r.breakdown.map((b) => {
                const weak = b.score < r.passMark;
                return (
                  <li key={b.topicId} className="flex items-center justify-between gap-3">
                    <span>
                      • {b.title} — {b.correct}/{b.total} ({Math.round(b.score * 100)}%)
                    </span>
                    {weak && (
                      <Link
                        href={`/learn/${b.topicId}`}
                        className="shrink-0 text-label text-accent underline-offset-2 hover:underline"
                      >
                        Drill →
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/learn">Back to your path</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/practice">Practice your weak spots</Link>
            </Button>
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <h3 className="font-serif text-h3 font-semibold text-text">Answer review</h3>
          {data!.questions.map((q, i) => {
            const correctIdx = result.answerKey[q.id];
            const chosen = q.id in answers ? answers[q.id]! : null;
            const right = chosen === correctIdx;
            const item = reduced
              ? reduce({ initial: { opacity: 0, y: 8 }, enter: { opacity: 1, y: 0 } })
              : {
                  initial: { opacity: 0, y: 8 },
                  enter: { opacity: 1, y: 0, transition: { duration: 0.22 } },
                };
            return (
              <motion.div key={q.id} variants={item} initial="initial" animate="enter">
                <Card padding="lg" className="flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">Q{i + 1}</Badge>
                    <Badge tone={right ? 'live' : 'fault'}>
                      {right ? 'Correct' : chosen === null ? 'Left blank' : 'Incorrect'}
                    </Badge>
                  </div>
                  {/* Big legible review question — sans. */}
                  <p className="font-sans text-[17px] font-semibold leading-snug text-text">
                    <TechnicalText text={q.stem} />
                  </p>
                  <ul className="flex flex-col gap-1.5">
                    {/* Same shuffle + seed as the active grid, so review letters match
                        what the learner saw. Correctness still compares ORIGINAL idx. */}
                    {optionDisplayOrder(`${q.id}:${data!.examAttemptId}`, q.options.length, 0, q.options).map(
                      (origIdx, dp) => {
                        const isCorrect = origIdx === correctIdx;
                        const isChosen = origIdx === chosen;
                        return (
                          <li
                            key={origIdx}
                            className={cn(
                              'flex items-center gap-2 rounded-sm border px-3 py-2 text-body',
                              // Calm review: the correct option always fills emerald
                              // (the eye lands on the answer); a wrong pick is a neutral
                              // muted well, not an alarming red.
                              isCorrect
                                ? 'border-success-border bg-success-soft text-success-text'
                                : isChosen
                                  ? 'border-border-strong bg-surface-2 text-text-secondary'
                                  : 'border-border text-text-secondary',
                            )}
                          >
                            <span className="font-mono font-bold tabular-nums">
                              {String.fromCharCode(65 + dp)}
                            </span>
                            <span className="flex-1"><TechnicalText text={q.options[origIdx] ?? ''} /></span>
                            {isCorrect && <AnswerCheckmark size={18} />}
                            {isChosen && !isCorrect && (
                              <span className="font-sans text-micro uppercase tracking-wide text-text-muted">
                                Your answer
                              </span>
                            )}
                          </li>
                        );
                      },
                    )}
                  </ul>
                  {result.explanations[q.id] && (
                    <Callout tone="neutral"><TechnicalBlock text={result.explanations[q.id]!} /></Callout>
                  )}
                  <div className="flex justify-end">
                    <ReportProblem kind="question" itemId={q.id} />
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    );
  }

  // active / submitting — one question at a time with a navigator (CLAUDE.md §5.5).
  const answered = Object.keys(answers).length;
  const q = data!.questions;
  const safeIndex = Math.max(0, Math.min(currentIndex, q.length - 1));
  const current = q[safeIndex]!;
  const blanks = q.length - answered;
  const goTo = (i: number) => setCurrentIndex(Math.max(0, Math.min(q.length - 1, i)));
  const toggleFlag = (id: string) =>
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-12 z-10 flex items-center justify-between gap-3 border-b border-border bg-[rgba(253,252,250,0.85)] py-3 backdrop-blur-nav lg:top-0">
        <span className="font-mono text-label uppercase tabular-nums tracking-label text-text-muted">
          {answered}/{q.length} answered
        </span>
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setCodeLookupOpen(true)}>
            Code lookup
          </Button>
          <span
            className={cn(
              // Calm -> amber at <=15 min, NEVER red (spec 8.2). Darker amber so the
              // readout stays legible on the near-white surface.
              'font-mono text-body font-semibold tabular-nums',
              remaining <= 15 * 60 ? 'text-warning-text' : 'text-text-secondary',
            )}
          >
            {mmss(remaining)}
          </span>
        </div>
      </div>

      {error && (
        <Callout tone="fault" role="alert">
          {error}
        </Callout>
      )}

      {/* Question navigator — jump anywhere; answered / current / flagged at a glance. */}
      <nav
        aria-label="Question navigator"
        className="flex max-h-[9.5rem] flex-wrap gap-1.5 overflow-y-auto p-1 md:max-h-none md:overflow-visible md:p-0"
      >
        {q.map((qq, i) => {
          const isAnswered = qq.id in answers;
          const isCurrent = i === safeIndex;
          const isFlagged = flagged.has(qq.id);
          return (
            <button
              key={qq.id}
              type="button"
              onClick={() => goTo(i)}
              aria-current={isCurrent ? 'true' : undefined}
              aria-label={`Question ${i + 1}${isAnswered ? ', answered' : ', unanswered'}${
                isFlagged ? ', flagged' : ''
              }`}
              className={cn(
                'relative grid h-11 w-11 place-items-center rounded-md font-mono text-label tabular-nums transition-colors duration-fast',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                isCurrent && 'ring-2 ring-accent ring-offset-2 ring-offset-bg',
                isAnswered
                  ? 'bg-accent text-text-on-accent'
                  : 'bg-surface-2 text-text-secondary hover:bg-surface-3',
              )}
            >
              {i + 1}
              {isFlagged && (
                <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-warning ring-2 ring-bg" />
              )}
            </button>
          );
        })}
      </nav>

      {/* The current question */}
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <p
            id={`q-${current.id}`}
            className="font-sans text-[18px] font-semibold leading-snug text-text"
          >
            <span className="font-mono tabular-nums text-text-muted">{safeIndex + 1}.</span>{' '}
            <TechnicalText text={current.stem} />
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleFlag(current.id)}
            aria-pressed={flagged.has(current.id)}
            className="shrink-0"
          >
            {flagged.has(current.id) ? 'Flagged' : 'Flag'}
          </Button>
        </div>
        <OptionGroup label={`Question ${safeIndex + 1}`} aria-labelledby={`q-${current.id}`}>
          {/* Per-attempt option shuffle: render in DISPLAY order, label A/B/C by display
              position, but store the pick in ORIGINAL-index space so server grading is
              unchanged (the seed bank skews ~62% to "B" without this). */}
          {optionDisplayOrder(`${current.id}:${data!.examAttemptId}`, current.options.length, 0, current.options).map(
            (origIdx, dp) => (
              <OptionButton
                key={origIdx}
                optionKey={String.fromCharCode(65 + dp)}
                selected={answers[current.id] === origIdx}
                onClick={() => setAnswers((prev) => ({ ...prev, [current.id]: origIdx }))}
              >
                <TechnicalText text={current.options[origIdx] ?? ''} />
              </OptionButton>
            ),
          )}
        </OptionGroup>
        <div className="flex justify-end">
          <ReportProblem kind="question" itemId={current.id} />
        </div>
      </div>

      {/* Prev / Next, then Submit on the last question */}
      <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
        <Button variant="ghost" onClick={() => goTo(safeIndex - 1)} disabled={safeIndex === 0}>
          ← Previous
        </Button>
        {safeIndex < q.length - 1 ? (
          <Button onClick={() => goTo(safeIndex + 1)}>Next →</Button>
        ) : (
          <Button
            onClick={() => (blanks > 0 ? setBlankConfirmOpen(true) : void submit())}
            loading={phase === 'submitting'}
            disabled={phase === 'submitting'}
            size="lg"
          >
            Submit exam
          </Button>
        )}
      </div>
      <p className="text-center text-label text-text-muted">
        {blanks > 0 ? `${blanks} unanswered (counted wrong)` : 'All answered'}
      </p>

      {/* Open-book code lookup — timer keeps running (it's open-book). */}
      <CodeLookup open={codeLookupOpen} onClose={() => setCodeLookupOpen(false)} />

      {/* Blank-answer confirmation (Radix Dialog: focus trap, Esc, return-focus). */}
      <Dialog open={blankConfirmOpen} onOpenChange={setBlankConfirmOpen}>
        <DialogContent side="center" hideClose className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {blanks} question{blanks === 1 ? '' : 's'} left blank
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
                const firstBlank = q.findIndex((qq) => !(qq.id in answers));
                if (firstBlank >= 0) goTo(firstBlank);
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
              loading={phase === 'submitting'}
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
          navigator persists as the on-page record after dismissal. */}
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
            <Button className="flex-1" onClick={() => void submit()} loading={phase === 'submitting'}>
              Try again
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
