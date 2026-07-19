'use client';

import * as React from 'react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, BookOpen, Check, MessageCircleQuestion } from 'lucide-react';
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
  chunkTransition,
  reduce,
  useReducedMotionSafe,
} from '@/components/ui';
import { ReportProblem } from '@/components/feedback/report-problem';
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import { TechnicalBlockReveal } from '@/components/technical-text-reveal';
import { TutorSheet } from '@/modules/tutor/components/tutor-sheet';
import { cn } from '@/lib/utils';
import { rehypeTechnicalText } from '@/lib/technical-text';
import { optionDisplayOrder } from '@/lib/option-order';
import type { Question } from '@/contracts';
import { recordPracticeAnswer, recordMissedForReview, recordLessonMastered } from '@/modules/practice/persistence';
import { remediationFor } from '@/modules/learning';
import { drawMasteryRetrySet, type LessonFlow, type LessonStep, type NextObjectiveLink, type TeachStep } from '@/modules/learning/lesson-flow';
import { safeHint, splitLeadingCitation } from '@/modules/learning/lesson-hints';
import { isNumericQuestion, matchNumericAnswer } from '@/modules/learning/numeric-first';
import { clearLessonPosition, reportLessonPositionRepair, saveLessonPosition } from '@/modules/learning/lesson-progress';
import {
  chooseResumePosition,
  forCurrentLesson,
  isAhead,
  matchesCurrentFlow,
  readLessonSnapshot,
  repairToCurrentFlow,
  type LessonPhase as Phase,
  type PersistedPhase,
} from '@/modules/learning/lesson-resume';
import { getMoment, type MotivatorMoment, type MotivatorMomentType } from '@/lib/motivator';
import { MotivatorCard } from '@/components/learning/MotivatorCard';

/**
 * The lesson ENGINE (one spine, every objective): ORIENT -> TEACH IN CHUNKS with
 * CHECK-AS-YOU-GO -> GUIDED PRACTICE -> (clean-up round for any misses) ->
 * MASTERY CHECK. Renders any conforming LessonFlow. Source content is rendered
 * verbatim (accuracy first); checks give immediate feedback and re-teach the
 * specific miss (remediationFor); teach/practice misses get ONE fresh retrieval
 * shot before the mastery gate; the mastery check writes mastery (EMA) and
 * schedules SRS on misses. On completion the done card chains straight into the
 * learner's next objective on the path (nextObjective).
 */

// Founder spec (2026-07-17): a lesson passes at the SOPEEC bar — >= 65%, the
// same line the exam grader draws (PASS_MARK). Readiness stays gated at 85
// (readiness.ts MOCK_PASS_THRESHOLD): pass lessons at 65 to progress, prove 85
// on timed mocks to be called ready.
const MASTERY_PASS = 0.65;

/** Max items in the end-of-practice "clean up your misses" round (most recent
 *  misses first) — a short relearning loop, never a second full lesson. */
const MISS_ROUND_CAP = 5;

/** Collapses rapid advances (e.g. skimming chunks) into one server position write. */
const POSITION_SAVE_DEBOUNCE_MS = 800;

interface LessonRunnerProps {
  objectiveId: string;
  objectiveTitle: string;
  sectionTitle: string;
  hasLesson: boolean;
  /** The serving lessons row id (or null) — a saved resume position recorded against a different lesson id (a retired, pre-swap version) is stale and never honored. Optional for callers/tests with no content-swap concern. */
  lessonId?: string | null;
  flow: LessonFlow;
  questionsById: Record<string, Question>;
  isSample: boolean;
  /** Approximate exam marks for this objective — used in the quantified-mastery celebration. */
  examMarks?: number | null;
  /** Server-saved resume position (cross-device) — merged with the per-tab snapshot. */
  serverPosition?: PersistedPhase | null;
  /**
   * A one-time "start here instead" request from another view (currently only
   * the Read view's "Prove it" CTA, requesting 'practice' — see lesson-reader
   * .tsx). Only takes effect when it's further along than any existing saved
   * position, so it can never regress real progress from the normal flow.
   */
  jumpToPhase?: 'practice';
  /**
   * The learner's next objective on their path, computed server-side from the
   * SAME ordered path the learn map renders (see nextObjectiveOnPath). The
   * done card chains straight into it at the peak-motivation moment; null
   * (end of path, signed-out, objective off-path) keeps the single
   * "Back to your path" action.
   */
  nextObjective?: NextObjectiveLink | null;
}

const md = (text: string) => (
  // Lesson reading body: sans 18px / line-height 1.7, near-black (V2 §2 — the
  // single biggest readability win; serif stays for headings only).
  <div className="flex flex-col gap-3 text-body-lg leading-relaxed text-text">
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      // Typographic pass AFTER KaTeX: authored $…$ math renders exactly as
      // before (its output is skipped); plain-text calc chains, carets and
      // units in the prose get real sup/sub/× glyphs (lib/technical-text).
      rehypePlugins={[rehypeKatex, rehypeTechnicalText]}
      components={{
        p: ({ children }) => <p>{children}</p>,
        strong: ({ children }) => <strong className="font-semibold text-text">{children}</strong>,
        code: ({ children }) => <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.9em] text-accent-hover">{children}</code>,
        ul: ({ children }) => <ul className="flex flex-col gap-1.5 pl-5 [&>li]:list-disc">{children}</ul>,
        ol: ({ children }) => <ol className="flex flex-col gap-1.5 pl-5 [&>li]:list-decimal">{children}</ol>,
        li: ({ children }) => <li className="marker:text-text-muted">{children}</li>,
        h3: ({ children }) => <h3 className="font-serif text-h3 font-semibold text-text">{children}</h3>,
        a: ({ children, href }) => <a href={href} className="text-accent underline-offset-2 hover:underline">{children}</a>,
        // Compact reference tables (e.g. a calc lesson's variable cheat-sheet). GFM
        // tables are enabled via remarkGfm; these give them a clean, scrollable look.
        table: ({ children }) => (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-body">{children}</table>
          </div>
        ),
        thead: ({ children }) => <thead className="border-b border-border">{children}</thead>,
        th: ({ children }) => <th className="px-3 py-2 text-left font-semibold text-text">{children}</th>,
        td: ({ children }) => <td className="border-t border-border/60 px-3 py-2 align-top text-text-secondary">{children}</td>,
      }}
    >
      {text}
    </ReactMarkdown>
  </div>
);

/**
 * The explanation, with a strictly citation-shaped leading sentence ("Source:
 * PanGlobal …") demoted to a smaller TRAILING footnote — the teaching leads,
 * the citation stays visible for trust (see splitLeadingCitation).
 */
function ExplanationText({
  explanation,
  className = 'text-body text-text-secondary',
  reveal = false,
}: {
  explanation: string;
  className?: string;
  /** Step-reveal the worked chain (WRONG-answer sites only): the setup line
   *  shows, each further line waits behind "Next step →" — retrieval practice
   *  at the moment of failure. Default keeps today's full display. */
  reveal?: boolean;
}) {
  const { body, citation } = splitLeadingCitation(explanation);
  return (
    <>
      {/* TechnicalBlock: worked chains (≥2 `=`) become aligned step blocks;
          prose and inline math get the typographic pass. Phrasing-safe. */}
      <p className={className}>
        {reveal ? <TechnicalBlockReveal text={body} /> : <TechnicalBlock text={body} />}
      </p>
      {citation && <p className="text-label text-text-muted">{citation}</p>}
    </>
  );
}

/** A single answerable question with instant feedback + optional scaffolding. */
function QuestionCard({
  question,
  objectiveId,
  isSample,
  scaffold,
  numericFirst,
  attemptNonce = 0,
  confidence,
  onAnswered,
  onCertainWrong,
  onSessionExpired,
  ctaLabel = 'Continue',
}: {
  question: Question;
  objectiveId: string;
  isSample: boolean;
  scaffold?: boolean;
  /** Numeric-first mode (GUIDED PRACTICE only): on calculation questions —
   *  detected by isNumericQuestion — ask the learner to PRODUCE the number
   *  before the options render, because recognizing "9 810 J" and producing
   *  9810 are different skills and the exam hall tests the second. Non-numeric
   *  questions render byte-identical to today. The typed value is client-side
   *  pedagogy only: grading stays selectedIndex-based (contract untouched). */
  numericFirst?: boolean;
  /** Reshuffles the option display order per mastery ATTEMPT (the retry counter).
   *  0 — any first attempt — keeps the plain id-seeded order, so SSR/hydration
   *  stay byte-identical; each retry then breaks position memorization. */
  attemptNonce?: number;
  /** Pre-reveal self-reported confidence (the mastery widget), sent with the
   *  record call so the server can flag certain-wrong misses (contract). */
  confidence?: 'sure' | 'unsure';
  onAnswered: (correct: boolean, assisted: boolean) => void;
  /** The learner was confident AND wrong — the costliest miss (calibration). */
  onCertainWrong?: () => void;
  onSessionExpired?: () => void;
  ctaLabel?: string;
}) {
  const [selected, setSelected] = React.useState<number | null>(null);
  const [revealed, setRevealed] = React.useState(false);
  const [hint, setHint] = React.useState(false);
  const [solution, setSolution] = React.useState(false);
  // ---- Numeric-first stage (ephemeral, per-question) ---- The runner keys
  // QuestionCard by question id, so navigating/resuming remounts the card and
  // simply re-offers the stage fresh — the same per-question remount pattern
  // that keeps hint state safe. Nothing here is persisted or sent anywhere.
  const [numericStage, setNumericStage] = React.useState(
    () => numericFirst === true && isNumericQuestion(question),
  );
  const [numericInput, setNumericInput] = React.useState('');
  /** The locked-in value echoed above the options; null = escaped or
   *  unparseable input — the options reveal with no line (no nagging). */
  const [numericEcho, setNumericEcho] = React.useState<{ value: string; matched: boolean } | null>(null);
  const correct = selected !== null && selected === question.answerIndex;
  // Answer-safe hint: never a citation sentence, never a sentence that
  // substantially states the correct option; null hides the affordance entirely.
  const hintText = safeHint(question.explanation, question.options[question.answerIndex] ?? '');
  // Presentational option shuffle (Stage-1 #3): deterministic by question id
  // (+ attempt nonce); selection/correctness stay in ORIGINAL-index space.
  const order = optionDisplayOrder(question.id, question.options.length, attemptNonce);

  function submit() {
    if (selected === null || revealed) return;
    setRevealed(true);
    // Hint or worked solution seen BEFORE answering = not independent recall;
    // the server skips mastery/SRS credit for an assisted-correct answer.
    const assisted = hint || solution;
    void recordPracticeAnswer({
      questionId: question.id,
      topicId: question.topicId,
      selectedIndex: selected,
      isCorrect: selected === question.answerIndex,
      difficultyValue: question.difficultyValue,
      assisted,
      confidence,
      isSample,
    }).then((result) => {
      if (result.sessionExpired) onSessionExpired?.();
      // Real answers carry the server-confirmed flag; sample answers (never
      // persisted) derive it locally by the same rule the server applies.
      const certainWrong =
        result.certainWrong === true ||
        (isSample && confidence === 'sure' && selected !== question.answerIndex);
      if (certainWrong) onCertainWrong?.();
    });
  }

  /** Lock in the produced number: an UNAMBIGUOUS match pre-selects that option
   *  (original-index space, exactly like a tap — the learner still presses
   *  "Check answer", so the server contract is untouched); a parseable value
   *  matching zero or 2+ options gets the quiet no-match line instead (never
   *  guess between two close options); unparseable input just reveals the
   *  options with no line. */
  function lockInNumeric() {
    const value = numericInput.trim();
    if (value === '') return;
    const { matchedIndex, parsed } = matchNumericAnswer(value, question.options);
    if (matchedIndex !== null) {
      setSelected(matchedIndex);
      setNumericEcho({ value, matched: true });
    } else if (parsed !== null) {
      setNumericEcho({ value, matched: false });
    }
    setNumericStage(false);
  }

  // ---- The "attempt the number first" stage (numeric guided practice only):
  // produce the answer before the options can anchor it. One input, Enter
  // submits (the form's default button), and the ghost escape is a plain
  // decline of the harder mode — it is NOT assisted (assisted stays what it
  // means today: hint or worked solution seen before answering).
  if (numericStage) {
    return (
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          lockInNumeric();
        }}
      >
        <p className="text-body font-semibold text-text"><TechnicalText text={question.stem} /></p>
        <label className="flex flex-col gap-1.5">
          <span className="text-body text-text-secondary">Work it out first — what do you get?</span>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            value={numericInput}
            onChange={(e) => setNumericInput(e.target.value)}
            placeholder="Your answer"
            className="min-h-[48px] w-full rounded-md border border-border bg-surface-1 px-4 py-3 font-mono text-base text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={numericInput.trim() === ''}>Lock it in</Button>
          <Button type="button" variant="ghost" onClick={() => setNumericStage(false)}>
            Just show me the options
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-body font-semibold text-text"><TechnicalText text={question.stem} /></p>
      {/* The carried-across value from the numeric-first stage: matched → the
          option is pre-selected below; no match → a quiet rethink cue. Null
          (escaped / unparseable / non-numeric question) renders nothing. */}
      {numericEcho !== null && (
        <p className="text-label text-text-secondary" role="status">
          {numericEcho.matched ? (
            <>
              You worked out{' '}
              <span className="font-mono font-semibold text-text">{numericEcho.value}</span>
              {' '}— that option&apos;s selected below. Check it.
            </>
          ) : (
            <>
              None of the options match{' '}
              <span className="font-mono font-semibold text-text">{numericEcho.value}</span>
              {' '}— pick the closest or rethink.
            </>
          )}
        </p>
      )}
      <OptionGroup label="Answer">
        {order.map((origIdx, pos) => (
          <OptionButton
            key={origIdx}
            optionKey={String.fromCharCode(65 + pos)}
            selected={selected === origIdx}
            state={revealed ? (origIdx === question.answerIndex ? 'correct' : selected === origIdx ? 'wrong' : undefined) : undefined}
            disabled={revealed}
            onClick={() => setSelected(origIdx)}
          >
            <TechnicalText text={question.options[origIdx] ?? ''} />
          </OptionButton>
        ))}
      </OptionGroup>

      {scaffold && !revealed && (
        <div className="flex flex-wrap gap-3">
          {hintText !== null && (
            <button type="button" onClick={() => setHint(true)} className="inline-flex min-h-[44px] items-center text-label text-accent underline-offset-2 hover:underline">
              Need a hint?
            </button>
          )}
          <button type="button" onClick={() => setSolution(true)} className="inline-flex min-h-[44px] items-center text-label text-text-secondary underline-offset-2 hover:underline">
            Show worked solution
          </button>
        </div>
      )}
      {scaffold && hint && !revealed && hintText !== null && <Callout tone="neutral"><TechnicalText text={hintText} /></Callout>}
      {scaffold && solution && !revealed && (
        <Callout tone="neutral">
          <ExplanationText explanation={question.explanation} className="text-body" />
        </Callout>
      )}

      {!revealed ? (
        <Button onClick={submit} disabled={selected === null}>Check answer</Button>
      ) : (
        <div className="flex flex-col gap-2">
          <Callout tone={correct ? 'success' : 'amber'} role="status">
            {correct ? "Right." : "Not quite — here's the trap."}
          </Callout>
          {/* A miss earns the step-reveal chain (work it forward, not read it);
              a correct answer keeps the full worked display. */}
          <ExplanationText explanation={question.explanation} reveal={!correct} />
          {!correct && (
            <TutorSheet
              topicId={objectiveId}
              /* The Chief opens KNOWING the miss (session-memory work): the
                 stem, what the learner picked, and the key — so the first
                 reply addresses this exact misconception instead of greeting
                 cold and re-asking. */
              context={{
                kind: 'missed-question',
                stem: question.stem,
                options: question.options,
                selectedText: selected !== null ? (question.options[selected] ?? '') : '',
                correctText: question.options[question.answerIndex] ?? '',
                explanation: question.explanation,
              }}
            >
              <button
                type="button"
                className="inline-flex min-h-[44px] items-center self-start text-label text-accent underline-offset-2 hover:underline"
              >
                Ask the Chief about this one
              </button>
            </TutorSheet>
          )}
          <Button onClick={() => onAnswered(correct, hint || solution)}>{correct ? ctaLabel : `Got it — ${ctaLabel.toLowerCase()}`}</Button>
        </div>
      )}
    </div>
  );
}

/**
 * The study-loop spine — Learn → Practice → Prove it — with the current step lit.
 * COMPLETED steps are clickable (jump back to revisit); current/upcoming are inert.
 *
 * NOTE: these are within-lesson WAYFINDING phases, not a claim of objective
 * mastery. The old step-3 label "Mastery" over-promised — reaching the end
 * check is not the same as having mastered the objective (that is the durable
 * mastery %, shown in the header + on the map). "Prove it" names the gate
 * honestly (matches the "I'm ready to prove it →" CTA).
 */
function LessonStepRail({ active, onJump }: { active: 0 | 1 | 2; onJump?: (step: 0 | 1 | 2) => void }) {
  const steps = ['Learn', 'Practice', 'Prove it'] as const;
  return (
    <ol className="flex items-center gap-1.5" aria-label="Lesson progress">
      {steps.map((label, i) => {
        const done = i < active;
        const current = i === active;
        const clickable = done && !!onJump;

        const marker = (
          <span
            className={cn(
              'grid h-5 w-5 place-items-center rounded-full font-mono text-micro leading-none transition-colors duration-fast ease-standard',
              done
                ? 'bg-success-soft text-success-text'
                : current
                  ? 'bg-accent text-text-on-accent'
                  : 'bg-surface-2 text-text-muted',
            )}
          >
            {done ? <Check size={12} aria-hidden="true" /> : i + 1}
          </span>
        );
        const text = (
          <span
            className={cn(
              'font-mono text-micro uppercase tracking-wide transition-colors duration-fast ease-standard',
              current ? 'text-text' : clickable ? 'text-text-secondary' : 'text-text-muted',
              // All three labels + markers + separators overran a phone width and
              // clipped "Mastery" (live report). Below sm, only the CURRENT step
              // keeps its label; the others collapse to their numbered dot, so the
              // rail always fits and the learner still sees where they are.
              !current && 'hidden sm:inline',
            )}
          >
            {label}
          </span>
        );

        return (
          <li key={label} className="flex items-center gap-1.5">
            {clickable ? (
              <button
                type="button"
                onClick={() => onJump!(i as 0 | 1 | 2)}
                aria-label={`Go back to ${label}`}
                className="flex min-h-[44px] items-center gap-1.5 rounded-pill px-1.5 -mx-1.5 transition-opacity duration-fast ease-standard hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              >
                {marker}
                {text}
              </button>
            ) : (
              <span className="flex items-center gap-1.5" aria-current={current ? 'step' : undefined}>
                {marker}
                {text}
              </span>
            )}
            {i < steps.length - 1 && (
              <span className="mx-0.5 h-px w-3 bg-border" aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

const JUMP_TARGET_BASE: Omit<PersistedPhase, 'phase' | 'lessonId'> = {
  stepIndex: 0,
  practiceIndex: 0,
  masteryIndex: 0,
  masteryCorrect: 0,
  lessonCorrect: 0,
  lessonAnswered: 0,
};

/**
 * Merge the per-tab snapshot with the server position, then repair (never
 * discard — see repairToCurrentFlow) against a content edit that shifted the
 * flow shape since it was saved. `repairedFrom` is the pre-repair position,
 * non-null only when a repair actually happened, so the caller can fire the
 * one-time paper-trail report without redoing this resolution in an effect.
 * `fromJump` is true when the returned position is the jumpToPhase SHORTCUT
 * rather than a real saved position — a deliberate "Prove it" jump must never
 * be greeted with a "resuming where you left off" cue.
 */
function resolveSavedPosition(args: {
  storageKey: string;
  lessonId: string | null;
  serverPosition: PersistedPhase | null | undefined;
  jumpToPhase: 'practice' | undefined;
  flow: LessonFlow;
}): { saved: PersistedPhase | null; repairedFrom: PersistedPhase | null; fromJump: boolean } {
  const local = forCurrentLesson(readLessonSnapshot(args.storageKey), args.lessonId);
  const server = forCurrentLesson(args.serverPosition ?? null, args.lessonId);
  let resumed = chooseResumePosition(local, server);
  let repairedFrom: PersistedPhase | null = null;
  if (resumed) {
    const shape = {
      steps: args.flow.steps,
      practiceCount: args.flow.practiceQuestionIds.length,
      masteryCount: args.flow.masteryQuestionIds.length,
    };
    if (!matchesCurrentFlow(resumed, shape)) {
      repairedFrom = resumed;
      resumed = repairToCurrentFlow(resumed, shape);
    }
  }
  if (!args.jumpToPhase) return { saved: resumed, repairedFrom, fromJump: false };
  const jumpTarget: PersistedPhase = { phase: args.jumpToPhase, ...JUMP_TARGET_BASE, lessonId: args.lessonId };
  if (!resumed || isAhead(jumpTarget, resumed)) return { saved: jumpTarget, repairedFrom, fromJump: true };
  return { saved: resumed, repairedFrom, fromJump: false };
}

/**
 * The line under "Resuming where you left off — …": the saved position's step
 * heading / phase name. The runner mounts DIRECTLY at a saved position (initial
 * phase = saved.phase — the orient card is skipped entirely on resume), so
 * without this the learner was teleported into a mid-lesson check with zero
 * acknowledgment (live audit 2026-07-17). Null = nothing worth cueing: a fresh
 * start, or a save still at the very beginning (orient / first teach step).
 */
function resumeCueLabel(saved: PersistedPhase | null, flow: LessonFlow): string | null {
  if (!saved) return null;
  if (saved.phase === 'practice') return 'Guided practice';
  if (saved.phase === 'mastery') return 'Mastery check';
  if (saved.phase !== 'teach' || saved.stepIndex <= 0) return null;
  const step = flow.steps[saved.stepIndex];
  if (!step) return null;
  if (step.type === 'check') return 'Quick check';
  // Mirror the teach card's own titles (misconceptions beats render a fixed
  // heading; untitled beats render the "Key idea" kicker).
  if (step.misconceptions) return 'Where engineers lose this mark';
  return step.heading || 'Key idea';
}

export function LessonRunner(props: LessonRunnerProps) {
  const { flow, questionsById, objectiveId, objectiveTitle, sectionTitle, isSample, examMarks, serverPosition, jumpToPhase, lessonId = null, nextObjective = null } = props;
  const storageKey = `lesson-phase-${objectiveId}`;

  // Restore in-progress state: the per-tab sessionStorage snapshot (survives a
  // mid-lesson re-auth round-trip) merged with the account's server-saved
  // position (follows the learner across devices). The server wins only when
  // strictly AHEAD of local — a tab already mid-lesson is never yanked back.
  // Either side is first discarded if it was recorded against a lesson other
  // than the one currently served (forCurrentLesson) — otherwise a learner who
  // reached practice/mastery on now-retired content would resume straight into
  // questions on the new content, skipping its teach beats entirely.
  // A `jumpToPhase` request (from the Read view) applies on top of THAT, and
  // only when it's actually further along — so it can shortcut a fresh start
  // straight to practice, but can never pull a learner already mid-lesson (or
  // past practice) backwards.
  // A same-lesson content edit that shifts the flow's SHAPE (e.g. a concept
  // tag retarget moves a check to a different beat) is REPAIRED, never
  // discarded — a learner is never reset to the beginning by a content edit
  // (live incident, 2026-07-16). `repairedFrom` is reported below.
  const { saved, repairedFrom, fromJump } = React.useMemo(
    () => resolveSavedPosition({ storageKey, lessonId, serverPosition, jumpToPhase, flow }),
    [storageKey, serverPosition, jumpToPhase, lessonId, flow],
  );

  const repairReportedRef = React.useRef(false);
  React.useEffect(() => {
    if (!repairedFrom || isSample || repairReportedRef.current) return;
    repairReportedRef.current = true;
    void reportLessonPositionRepair({
      objectiveId,
      objectiveTitle,
      lessonId,
      before: repairedFrom,
      after: saved ?? repairedFrom,
    });
  }, [repairedFrom, saved, objectiveId, objectiveTitle, lessonId, isSample]);

  const [phase, setPhase] = React.useState<Phase>(saved?.phase ?? 'orient');
  const [stepIndex, setStepIndex] = React.useState(saved?.stepIndex ?? 0);
  const [practiceIndex, setPracticeIndex] = React.useState(saved?.practiceIndex ?? 0);
  const [masteryIndex, setMasteryIndex] = React.useState(saved?.masteryIndex ?? 0);
  const [masteryCorrect, setMasteryCorrect] = React.useState(saved?.masteryCorrect ?? 0);
  // The resume-acknowledgment strip (live audit: resuming teleported the
  // learner mid-lesson with zero cue). Computed once at mount from the SAME
  // repaired position the phase state above seeds from; a deliberate
  // jumpToPhase shortcut is not a resume and never shows it.
  const [resumeCue, setResumeCue] = React.useState<string | null>(() =>
    fromJump ? null : resumeCueLabel(saved, flow),
  );
  const resumeOriginRef = React.useRef({
    phase: saved?.phase ?? 'orient',
    stepIndex: saved?.stepIndex ?? 0,
    practiceIndex: saved?.practiceIndex ?? 0,
    masteryIndex: saved?.masteryIndex ?? 0,
  });
  const [lastChunkHeading, setLastChunkHeading] = React.useState<string>('');
  // REAL performance across EVERY graded question in the lesson (checks + practice
  // + mastery) so the completion summary reflects what actually happened — not just
  // the mastery-check subset, which floors to ONE question on thin banks and would
  // otherwise let a single correct answer read as "100% / mastered".
  const [lessonCorrect, setLessonCorrect] = React.useState(saved?.lessonCorrect ?? 0);
  const [lessonAnswered, setLessonAnswered] = React.useState(saved?.lessonAnswered ?? 0);
  const [sessionExpired, setSessionExpired] = React.useState(false);
  // Answers actually GRADED against the current mastery set in this run — the
  // mastery declaration requires the whole set answered (masteryAnswered >=
  // set size), so a resume repair that shrank the set can never let
  // 2-of-3-answered grade as 2/2 (repairToCurrentFlow's masteryCorrect clamp
  // is the other half of that invariant). Seeded from the repaired cursor: a
  // mid-mastery save records exactly one answer per index step.
  const [masteryAnswered, setMasteryAnswered] = React.useState(
    saved?.phase === 'mastery' ? saved.masteryIndex : 0,
  );
  // The retried mastery set (null = the flow's own set). Per-tab only — a
  // resume after leaving mid-retry falls back to the original set (the
  // persisted position schema carries no retry draw), which is safe: same
  // size, still gated on answering the whole set.
  const [masteryRetryIds, setMasteryRetryIds] = React.useState<string[] | null>(null);
  /** Every id served as a mastery item this run — the retry draw rotates away
   *  from these until the objective's bank is exhausted. */
  const usedMasteryIdsRef = React.useRef<Set<string>>(new Set());
  /** Ids answered correctly COLD (no hint, no worked solution) this run —
   *  the SRS intake set on a mastery pass (recordLessonMastered). */
  const unassistedCorrectIdsRef = React.useRef<Set<string>>(new Set());
  /** Correct answers that used a hint / the worked solution — shown honestly
   *  in the completion copy (they don't move mastery server-side). */
  const [assistedCorrectCount, setAssistedCorrectCount] = React.useState(0);
  /** Confident-and-wrong mastery answers — queued for review TODAY server-side;
   *  the done screen names them once, calmly. Never reset on a mastery retry:
   *  those reviews stay queued regardless of how the re-test goes. */
  const [certainWrongCount, setCertainWrongCount] = React.useState(0);

  // Motivator moments — per-session dedup via shownMoments set.
  const [activeMoment, setActiveMoment] = React.useState<MotivatorMoment | null>(null);
  const shownMomentsRef = React.useRef<Set<string>>(new Set());
  const prevPhaseRef = React.useRef<Phase>(saved?.phase ?? 'orient');
  const consecutiveCorrectRef = React.useRef(0);
  const lastAnswerWasWrongRef = React.useRef(false);
  const consecutiveMissesRef = React.useRef(0);
  /** Confidence for the current mastery question (null = not set = treated as 'fairly_sure'). */
  const [confidenceLevel, setConfidenceLevel] = React.useState<'guessing' | 'fairly_sure' | 'certain' | null>(null);
  /** 0=normal · 1=reteach · 2=chief · 3=pause */
  const [struggleLevel, setStruggleLevel] = React.useState<0 | 1 | 2 | 3>(0);
  const [masteryFailCount, setMasteryFailCount] = React.useState(0);
  /** Missed teach-check / guided-practice question ids this run, in
   *  chronological order — the relearning queue for the end-of-practice
   *  clean-up round. A later correct answer on the same item removes it.
   *  Mastery misses never join (they have their own retry + SRS path). */
  const missedLessonIdsRef = React.useRef<string[]>([]);
  /** Last graded outcome per teach-check / practice / clean-up item — lets a
   *  RE-SERVE of the same item (the clean-up round, a re-armed check after
   *  "Try again", a step-rail replay) REPLACE its previous grade in the
   *  whole-lesson tally instead of double-counting. The per-item mirror of
   *  the mastery retry's bulk un-count (see the retry button below); mastery
   *  answers never route through it, so the two can't double-subtract. */
  const gradedOutcomeRef = React.useRef<Map<string, boolean>>(new Map());
  /** The end-of-practice "clean up your misses" round: one fresh shot at each
   *  missed item (reshuffled options, no hints); a second miss just moves on.
   *  Per-tab only — like the mastery retry draw, a resume mid-round falls
   *  back to the persisted phase cursor (the persisted schema carries no round). */
  const [missRound, setMissRound] = React.useState<{ ids: string[]; index: number } | null>(null);
  /** The teach-beat step index the struggle card's "Try again" replays — set
   *  by a teach-phase check miss (the beat that check follows), cleared by any
   *  other graded answer. Null = no reteach anchor exists: practice/mastery
   *  items are plain pool slices with no beat anchoring (see the mastery-retry
   *  note below), so the card shows an honest dismiss instead of a dead retry. */
  const [reteachStepIndex, setReteachStepIndex] = React.useState<number | null>(null);

  const triggerMoment = React.useCallback((type: MotivatorMomentType) => {
    const moment = getMoment(type, shownMomentsRef.current);
    if (!moment) return;
    shownMomentsRef.current = new Set([...shownMomentsRef.current, type]);
    setActiveMoment(moment);
  }, []);

  const dismissMoment = React.useCallback(() => setActiveMoment(null), []);

  // The resume cue has one job — acknowledge the landing spot. The moment the
  // learner moves anywhere (advance, back, jump, phase change) it is stale;
  // clear it so it never mislabels a different step.
  React.useEffect(() => {
    const o = resumeOriginRef.current;
    if (
      phase !== o.phase ||
      stepIndex !== o.stepIndex ||
      practiceIndex !== o.practiceIndex ||
      masteryIndex !== o.masteryIndex
    ) {
      setResumeCue(null);
    }
  }, [phase, stepIndex, practiceIndex, masteryIndex]);

  const positionSaveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const teachSteps = flow.steps.filter((s): s is TeachStep => s.type === 'teach');
  const totalTeach = teachSteps.length;
  const teachSeen = flow.steps.slice(0, stepIndex).filter((s) => s.type === 'teach').length;

  const practiceQs = flow.practiceQuestionIds.map((id) => questionsById[id]).filter(Boolean) as Question[];
  // A retry serves its freshly drawn set (drawMasteryRetrySet) in place of the
  // flow's fixed slice; the first attempt is always the flow's own set.
  const masteryQs = (masteryRetryIds ?? flow.masteryQuestionIds)
    .map((id) => questionsById[id])
    .filter(Boolean) as Question[];

  const hasContent = totalTeach > 0 || practiceQs.length > 0 || masteryQs.length > 0;

  // "Mastered" requires a SUBSTANTIVE check (>= 2 questions — a lone question on
  // a thin bank can never declare mastery alone), the WHOLE current set graded
  // this run (masteryAnswered — a repair-shrunk set can't pass on partial
  // answers), and the pass bar. Real mastery is the persisted EMA, which keeps
  // building over practice + reviews.
  const mastered =
    masteryQs.length >= 2 &&
    masteryAnswered >= masteryQs.length &&
    masteryCorrect / masteryQs.length >= MASTERY_PASS;

  // Persist phase state on every change: sessionStorage synchronously (so a
  // re-auth round-trip restores exactly where the learner left off in THIS tab)
  // plus a debounced, best-effort server upsert so the position follows the
  // account to other devices. Never blocks the UI; a dropped save just means
  // the other device resumes from the previous checkpoint.
  React.useEffect(() => {
    if (phase === 'done') {
      try { sessionStorage.removeItem(storageKey); } catch { /* noop */ }
      if (positionSaveTimer.current) clearTimeout(positionSaveTimer.current);
      // Terminal 'done' marker (RLS has no DELETE) — no device offers a resume.
      void clearLessonPosition({ objectiveId, isSample });
      // Passing the mastery gate IS demonstrated mastery — floor the persisted
      // mastery scalar at solid so the course map turns green and readiness
      // moves the moment the learner finishes, instead of the lesson saying
      // "mastered" while every other surface still shows orange (live report).
      // The questions answered cold (no hint / no worked solution) go into the
      // review queue with it (due 5 days out, contract cap 50) so "locked in
      // your review queue" is true for the material the learner actually knew.
      if (mastered) {
        void recordLessonMastered({
          topicId: objectiveId,
          correctQuestionIds: [...unassistedCorrectIdsRef.current].slice(0, 50),
          // The gate score: a perfect pass floors the persisted mastery to 100
          // so acing the check isn't held below 100 by early-learning misses.
          masteryCorrect,
          masteryTotal: masteryQs.length,
          isSample,
        });
      }
      return;
    }
    const state: PersistedPhase = {
      phase, stepIndex, practiceIndex, masteryIndex,
      masteryCorrect, lessonCorrect, lessonAnswered, lessonId,
    };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(state));
    } catch { /* noop — storage quota exceeded or private mode */ }
    // ORIENT is where a fresh mount lands anyway — not worth a server round-trip.
    if (phase === 'orient') return;
    if (positionSaveTimer.current) clearTimeout(positionSaveTimer.current);
    positionSaveTimer.current = setTimeout(() => {
      void saveLessonPosition({ objectiveId, position: state, isSample });
    }, POSITION_SAVE_DEBOUNCE_MS);
    // A tab close/background within the debounce window drops the pending
    // save forever — the timer never gets to fire once the tab is gone (live
    // report: exiting mid-lesson a couple times kept losing progress back to
    // an early step). Flush immediately instead of waiting out the debounce
    // the moment the tab is hidden or the page is actually unloading.
    const flushNow = () => {
      if (positionSaveTimer.current) {
        clearTimeout(positionSaveTimer.current);
        positionSaveTimer.current = null;
      }
      void saveLessonPosition({ objectiveId, position: state, isSample });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flushNow);
    return () => {
      if (positionSaveTimer.current) clearTimeout(positionSaveTimer.current);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flushNow);
    };
  }, [storageKey, objectiveId, isSample, phase, stepIndex, practiceIndex, masteryIndex, masteryCorrect, masteryQs.length, lessonCorrect, lessonAnswered, lessonId, mastered]);

  // Fire a motivator card on key phase transitions.
  React.useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = phase;
    if (prev === phase) return;

    if (prev === 'teach' && (phase === 'practice' || phase === 'mastery' || phase === 'done')) {
      triggerMoment('lesson_teach_done');
    } else if (prev === 'practice' && (phase === 'mastery' || phase === 'done')) {
      triggerMoment('lesson_practice_done');
    } else if (phase === 'done') {
      triggerMoment(mastered ? 'lesson_mastery_pass' : 'lesson_complete');
      // mastery_passed / lesson_completed are server-emitted (recordLessonMastered);
      // the analytics route rejects client copies.
    }
    // Intentionally phase-only: fires once per phase TRANSITION; `mastered` and
    // `triggerMoment` are read at transition time, never re-fire on their own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const recordResult = React.useCallback((correct: boolean) => {
    setLessonAnswered((n) => n + 1);
    if (correct) {
      setLessonCorrect((n) => n + 1);
      triggerMoment('lesson_first_correct');
      consecutiveCorrectRef.current += 1;
      consecutiveMissesRef.current = 0;
      if (consecutiveCorrectRef.current === 3) {
        triggerMoment('correct_streak_3');
      }
      if (lastAnswerWasWrongRef.current) {
        triggerMoment('comeback');
      }
      lastAnswerWasWrongRef.current = false;
    } else {
      consecutiveCorrectRef.current = 0;
      lastAnswerWasWrongRef.current = true;
      consecutiveMissesRef.current += 1;
      if (consecutiveMissesRef.current >= 3 && struggleLevel === 0) {
        setStruggleLevel(1);
        consecutiveMissesRef.current = 0;
      }
    }
  }, [triggerMoment, struggleLevel]);

  const onSessionExpired = React.useCallback(() => setSessionExpired(true), []);

  // Smooth chunk/phase swaps (V2 §4): cross-fade + rise, reduced-motion-safe.
  const reduced = useReducedMotionSafe();
  const variants = reduced ? reduce(chunkTransition) : chunkTransition;

  // ---- SESSION EXPIRY callout (non-blocking — progress is persisted) ----
  const sessionExpiredCallout = sessionExpired ? (
    <Callout tone="fault" role="alert">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>Your session expired — answers since then were not saved.</span>
        <a href={`/login?next=${encodeURIComponent('/learn')}`} className="font-medium underline underline-offset-2">
          Sign in again to keep saving progress
        </a>
      </div>
    </Callout>
  ) : null;

  // ---- EMPTY (no servable teach content and no questions for this objective) ----
  // Guards against a dead-end where "Start the lesson" routes straight to a 0%
  // mastery screen. Keep the learner moving instead of leaving a blank page.
  // (Terminal state — no chunk transition needed.)
  if (!hasContent) {
    return (
      <Card variant="feature" padding="lg" className="flex flex-col gap-4">
        <EmptyState
          icon={BookOpen}
          title="This lesson is being prepared"
          description={`The teaching content and questions for "${objectiveTitle}" are still being written and verified. In the meantime, the Chief can teach this objective one-on-one.`}
          action={
            <TutorSheet topicId={objectiveId} topicTitle={objectiveTitle}>
              <Button type="button">Ask the Chief about this</Button>
            </TutorSheet>
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
          <Button asChild variant="ghost"><Link href="/learn">Back to your path</Link></Button>
          <ReportProblem kind="lesson" itemRef={objectiveId} />
        </div>
      </Card>
    );
  }

  // Jump back to a COMPLETED macro-step from the step rail (Learn / Practice).
  // Only ever offered for steps already cleared, so this is pure review nav.
  const jumpTo = (step: 0 | 1 | 2) => {
    if (step === 0) { setStepIndex(0); setPhase('teach'); }
    else if (step === 1) { setPracticeIndex(0); setPhase('practice'); }
  };

  /**
   * Grade a teach-check / guided-practice / clean-up answer into the whole-
   * lesson tally and maintain the relearning queue. A re-serve of an item
   * already graded this run replaces its previous grade (un-count first, then
   * recordResult re-counts) — the tally reads the LATEST attempt per item,
   * exactly how the mastery retry treats its whole set.
   */
  const recordGraded = (questionId: string, correct: boolean) => {
    const prev = gradedOutcomeRef.current.get(questionId);
    if (prev !== undefined) {
      setLessonAnswered((a) => Math.max(0, a - 1));
      if (prev) setLessonCorrect((c) => Math.max(0, c - 1));
    }
    gradedOutcomeRef.current.set(questionId, correct);
    const queue = missedLessonIdsRef.current.filter((id) => id !== questionId);
    if (!correct) queue.push(questionId);
    missedLessonIdsRef.current = queue;
    recordResult(correct);
  };

  /**
   * The practice -> mastery transition. Before the mastery gate, re-serve what
   * was missed during teach/practice ONCE — a short clean-up round so no
   * in-lesson miss ends as a read-the-answer event: most recent misses first,
   * capped at MISS_ROUND_CAP, options reshuffled (attemptNonce), hints hidden.
   * One successful retrieval clears an item; a second miss just moves on after
   * the reveal (no loop). With nothing missed this is exactly the old direct
   * transition into mastery/done.
   */
  const beginMasteryGate = () => {
    const ids = [...missedLessonIdsRef.current]
      .reverse()
      .slice(0, MISS_ROUND_CAP)
      .filter((id) => questionsById[id]);
    missedLessonIdsRef.current = [];
    if (ids.length > 0) {
      setMissRound({ ids, index: 0 });
      // The round renders under the practice phase (see the practice branch).
      setPhase('practice');
    } else {
      setMissRound(null);
      setPhase(masteryQs.length ? 'mastery' : 'done');
    }
  };

  /** The teach beat the check at `checkStepIndex` follows — the "Try again"
   *  replay target. Walks past back-to-back checks; null when no teach beat
   *  precedes (a flow opening with a check), hiding the affordance honestly. */
  const reteachAnchorFor = (checkStepIndex: number): number | null => {
    for (let i = checkStepIndex - 1; i >= 0; i--) {
      if (flow.steps[i]?.type === 'teach') return i;
    }
    return null;
  };

  // The single content node for the active phase. Each gets a stable `key` so
  // <AnimatePresence mode="wait"> cross-fades on every chunk/phase swap.
  let key: string;
  let node: React.ReactNode;

  if (phase === 'orient') {
    key = 'orient';
    node = (
      <Card variant="feature" padding="lg" className="flex flex-col gap-3">
        <Badge tone="amber">Lesson</Badge>
        <div className="flex flex-col gap-1">
          {sectionTitle && sectionTitle !== objectiveTitle && (
            <span className="font-mono text-label uppercase tracking-label text-text-muted">
              {sectionTitle}
            </span>
          )}
          {/* The OBJECTIVE title is the lesson heading — not the unit/section name. */}
          <h1 className="font-serif text-display-2 font-semibold text-text">{objectiveTitle}</h1>
        </div>
        {flow.orient.hook && <p className="text-body text-text-secondary">{flow.orient.hook}</p>}
        {flow.orient.outcome && flow.orient.outcome !== objectiveTitle && (
          <Callout tone="info" className="flex flex-col gap-1">
            <span className="font-mono text-label uppercase tracking-label text-text-muted">
              By the end you&apos;ll be able to
            </span>
            <p className="text-sub text-text">{flow.orient.outcome}</p>
          </Callout>
        )}
        <div className="flex flex-wrap gap-3 pt-1">
          <Button size="lg" onClick={() => setPhase(totalTeach > 0 ? 'teach' : practiceQs.length ? 'practice' : 'mastery')}>
            {"Let's get into it →"}
          </Button>
          <TutorSheet topicId={objectiveId} topicTitle={objectiveTitle}>
            <Button variant="ghost" type="button">Ask the Chief</Button>
          </TutorSheet>
        </div>
      </Card>
    );
  } else if (phase === 'done') {
    const masteryTotal = masteryQs.length;
    // `mastered` is the hoisted declaration above: substantive set (>= 2),
    // fully answered THIS run, at the pass bar.
    const overallPct = lessonAnswered ? Math.round((lessonCorrect / lessonAnswered) * 100) : 0;
    key = 'done';
    node = (
      <Card variant="feature" padding="lg" className="flex flex-col gap-4">
        <Badge tone={mastered ? 'success' : 'amber'}>
          {mastered ? 'Objective mastered' : 'Check not passed yet'}
        </Badge>
        <h2 className={`font-serif text-h3 font-semibold ${mastered ? 'text-text' : 'text-warning'}`}>
          {mastered ? "That's mastered." : "Not yet — and that's fine."}
        </h2>
        {lessonAnswered > 0 && (
          <p className="text-body text-text-secondary">
            You got {lessonCorrect} of {lessonAnswered} right across the whole lesson
            {mastered ? ` — and ${objectiveTitle} is now mastered.` : '.'}
          </p>
        )}
        {/* Honest assist note: hint/worked-solution answers count in the tally
            above but earn no mastery server-side — never overclaim them. */}
        {assistedCorrectCount > 0 && (
          <p className="text-label text-text-muted">
            {assistedCorrectCount} of those used a hint or the worked solution — they count here,
            but they won&apos;t move your mastery until you get them cold.
          </p>
        )}
        {/* Calibration readout: certain-and-wrong is a held misconception — the
            server queues those for review TODAY (most urgent tier). */}
        {certainWrongCount > 0 && (
          <p className="text-body text-text-secondary">
            You were certain on {certainWrongCount} you missed — they&apos;re queued for review today.
          </p>
        )}
        {/* Quantified-mastery celebration (spec Part 4.6): "{objectiveTitle} is yours now — that's {marks} marks you can count on." */}
        {mastered && (
          <p className="text-body font-semibold text-success-text">
            {objectiveTitle} is yours now
            {examMarks != null
              ? ` — that's ${examMarks} mark${examMarks === 1 ? '' : 's'} you can count on come exam day.`
              : ' — solid marks banked for exam day.'}
          </p>
        )}
        {/* Honest performance summary: what you actually did across the WHOLE lesson,
            plus the mastery-check result — never a single-question "100%". */}
        {lessonAnswered > 0 && (
          <div className="flex flex-wrap gap-6">
            <Stat
              value={`${lessonCorrect}/${lessonAnswered}`}
              label="Answered correctly"
              tone={overallPct >= 70 ? 'live' : undefined}
            />
            {masteryTotal > 0 && (
              <Stat
                value={`${masteryCorrect}/${masteryTotal}`}
                label="Mastery check"
                tone={mastered ? 'live' : undefined}
              />
            )}
          </div>
        )}
        <p className="text-body text-text-secondary">
          {/* Truthful queue copy (persistence-db intake): cold-correct answers
              intake due 5 days out (recordLessonMastered), misses due tomorrow
              (certain-wrong misses today — named separately above). */}
          {mastered
            ? 'This objective is logged toward your readiness. What you answered cold is queued for review in 5 days; anything you missed comes back tomorrow.'
            : masteryTotal < 2
              ? "Your mastery for this objective keeps building as you practice and clear reviews — one check isn't the whole picture. Anything you missed is scheduled for review."
              : "You missed a few — those are scheduled for review. Revisit the lesson or ask the Chief, then come back to the check."}
        </p>
        {/* Thin-bank honesty note (spec 3.6): when the mastery set was tiny, the pass is provisional. */}
        {mastered && masteryTotal < 2 && (
          <p className="text-label text-text-muted">
            Heads up: this objective has a small question bank, so this check isn&apos;t the whole picture — your mocks will confirm it.
          </p>
        )}
        {flow.sourceNote && <p className="text-label text-text-muted">{flow.sourceNote}</p>}
        <div className="flex flex-wrap gap-3">
          {/* CTA priority follows the VERDICT (live report: a failed gate was
              pushing "Next objective" as the primary — wrong for a mastery
              product). Gate passed: chain straight into the next objective at
              the peak-motivation moment, path link demoted to ghost. Gate NOT
              passed (retry available): the retry is the primary and every
              navigation demotes — the honest next step is this objective. */}
          {nextObjective ? (
            <Button
              asChild
              className="max-w-full"
              variant={!mastered && masteryTotal >= 2 ? 'ghost' : undefined}
            >
              <Link href={nextObjective.href} className="min-w-0 overflow-hidden">
                <span className="truncate">Next: {nextObjective.title} →</span>
              </Link>
            </Button>
          ) : (
            <Button asChild variant={!mastered && masteryTotal >= 2 ? 'ghost' : undefined}>
              <Link href="/learn">Back to your path</Link>
            </Button>
          )}
          {!mastered && masteryTotal >= 2 && (
            <Button
              className="order-first"
              type="button"
              onClick={() => {
                setMasteryFailCount((n) => {
                  const next = n + 1;
                  if (next >= 2 && struggleLevel === 0) setStruggleLevel(1);
                  return next;
                });
                // Undo this mastery run's contribution to the whole-lesson tally before
                // re-running it, so the retry doesn't double-count (every mastery answer
                // went through recordResult -> lessonCorrect / lessonAnswered; the
                // masteryAnswered counter is exactly that contribution).
                setLessonAnswered((a) => Math.max(0, a - masteryAnswered));
                setLessonCorrect((c) => Math.max(0, c - masteryCorrect));
                // A retry must be a fresh TEST, not a memory replay: rotate to a
                // different set when the bank allows (never-surfaced questions
                // first, then checks/practice not yet used as mastery; reuse only
                // when exhausted — see drawMasteryRetrySet). masteryFailCount
                // doubles as the option-order attempt nonce, so even a reused
                // question never re-renders in the order the learner just saw
                // its answer revealed in.
                // NOTE reteach-first retry: the flow computes a reteach pointer
                // (CheckStep.reteachHeading) only for check-as-you-go questions —
                // mastery ids are a plain pool slice with no beat anchoring, so
                // there is no computed "missed concept's beat" to route through
                // here. The struggle intervention (second fail => reteach nudge)
                // and the step rail's jump-back remain the reteach affordances.
                for (const mq of masteryQs) usedMasteryIdsRef.current.add(mq.id);
                setMasteryRetryIds(
                  drawMasteryRetrySet(flow, new Set(Object.keys(questionsById)), usedMasteryIdsRef.current),
                );
                setMasteryIndex(0);
                setMasteryCorrect(0);
                setMasteryAnswered(0);
                setPhase('mastery');
              }}
            >
              Try the mastery check again
            </Button>
          )}
          {nextObjective && (
            <Button asChild variant="ghost"><Link href="/learn">Back to your path</Link></Button>
          )}
          <TutorSheet topicId={objectiveId} topicTitle={objectiveTitle}>
            <Button variant="ghost" type="button">Ask the Chief</Button>
          </TutorSheet>
        </div>
        <div className="flex justify-end border-t border-border/60 pt-3">
          <ReportProblem kind="lesson" itemRef={objectiveId} />
        </div>
      </Card>
    );
  } else if (phase === 'teach') {
    const step: LessonStep | undefined = flow.steps[stepIndex];
    const advance = () => {
      if (stepIndex + 1 < flow.steps.length) setStepIndex(stepIndex + 1);
      else if (practiceQs.length) setPhase('practice');
      // No guided practice — the mastery gate (and any pending clean-up round
      // for missed checks) comes straight after teach.
      else beginMasteryGate();
    };
    // BACK: previous chunk/step, or out to ORIENT from the first step.
    const goBack = () => {
      if (stepIndex > 0) setStepIndex(stepIndex - 1);
      else setPhase('orient');
    };
    if (!step) {
      setPhase(practiceQs.length ? 'practice' : masteryQs.length ? 'mastery' : 'done');
      return null;
    }
    key = `teach-${stepIndex}`;
    node = (
      <div className="flex flex-col gap-5">
        <LessonStepRail active={0} />
        <ProgressBar value={totalTeach ? (teachSeen / totalTeach) * 100 : 100} label="Lesson progress" gradient />
        {step.type === 'teach' ? (
          <Card padding="lg" className="flex flex-col gap-3">
            {step.workedExample && <Badge tone="amber">Worked example</Badge>}
            {step.misconceptions && <Badge tone="partial">Watch out</Badge>}
            {step.misconceptions ? (
              <h2 className="font-serif text-h3 font-semibold text-text">Where engineers lose this mark</h2>
            ) : step.heading ? (
              <h2 className="font-serif text-h3 font-semibold text-text">{step.heading}</h2>
            ) : !step.workedExample ? (
              <span className="font-mono text-label uppercase tracking-label text-text-muted">Key idea</span>
            ) : null}
            {md(step.markdown)}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button variant="ghost" size="sm" onClick={goBack} aria-label="Go back to the previous step">
                <ArrowLeft size={16} aria-hidden="true" /> Back
              </Button>
              <Button onClick={() => { setLastChunkHeading(step.heading); advance(); }}>
                {step.misconceptions
                  ? "I'm ready to prove it →"
                  : step.workedExample
                    ? 'Makes sense — continue →'
                    : 'Continue →'}
              </Button>
              {/* "I don't understand this" — on EVERY teach beat. Carries the
                  exact chunk in so the Chief re-teaches THIS beat differently
                  (context.ts: confused-beat) instead of greeting cold. */}
              <TutorSheet
                topicId={objectiveId}
                topicTitle={objectiveTitle}
                context={{
                  kind: 'confused-beat',
                  objectiveTitle,
                  beatHeading: step.heading ?? '',
                  beatMarkdown: step.markdown,
                }}
              >
                <button
                  type="button"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-btn border border-border bg-surface-2 px-3 text-label font-medium text-text-secondary shadow-card transition-colors duration-fast hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                >
                  <MessageCircleQuestion size={16} aria-hidden="true" />
                  I don&apos;t understand this
                </button>
              </TutorSheet>
            </div>
          </Card>
        ) : (
          <Card padding="lg" className="flex flex-col gap-3">
            <span className="font-mono text-label uppercase tracking-label text-text-muted">Quick check</span>
            <CheckCard
              question={questionsById[step.questionId]}
              objectiveId={objectiveId}
              objectiveTitle={objectiveTitle}
              sectionTitle={sectionTitle}
              hasLesson={props.hasLesson}
              reteachHeading={step.reteachHeading || lastChunkHeading}
              isSample={isSample}
              onBack={goBack}
              onDone={advance}
              onResult={(correct, assisted) => {
                // A miss anchors the struggle card's "Try again" to THIS
                // check's beat; any other graded answer clears a stale anchor.
                setReteachStepIndex(correct ? null : reteachAnchorFor(stepIndex));
                recordGraded(step.questionId, correct);
                if (correct && !assisted) unassistedCorrectIdsRef.current.add(step.questionId);
                else if (correct) setAssistedCorrectCount((n) => n + 1);
              }}
              onSessionExpired={onSessionExpired}
            />
          </Card>
        )}
      </div>
    );
  } else if (phase === 'practice') {
    if (missRound) {
      // ---- CLEAN-UP ROUND (relearning loop) ---- One fresh, unscaffolded
      // shot at each teach/practice miss before the mastery gate: options
      // reshuffled via attemptNonce, no hint affordance (scaffold off), one
      // successful retrieval clears the item, a second miss moves on after
      // the reveal. recordGraded replaces the item's earlier grade in the
      // lesson tally, so re-serving never double-counts.
      const roundId = missRound.ids[missRound.index];
      const q = roundId ? questionsById[roundId] : undefined;
      if (!q) { setMissRound(null); setPhase(masteryQs.length ? 'mastery' : 'done'); return null; }
      const isLastRoundItem = missRound.index + 1 >= missRound.ids.length;
      key = `cleanup-${missRound.index}`;
      node = (
        <Card padding="lg" className="flex flex-col gap-3">
          <LessonStepRail active={1} onJump={totalTeach > 0 ? jumpTo : undefined} />
          <div className="flex items-center justify-between">
            <span className="font-mono text-label uppercase tracking-label text-text-muted">Clean up your misses</span>
            <span className="font-mono text-micro text-text-muted">{missRound.index + 1}/{missRound.ids.length}</span>
          </div>
          <p className="text-label text-text-secondary">
            Before the mastery check — one fresh shot at what you missed. No hints this time.
          </p>
          <QuestionCard
            key={`cleanup-${q.id}`}
            question={q}
            objectiveId={objectiveId}
            isSample={isSample}
            attemptNonce={1}
            ctaLabel={isLastRoundItem ? (masteryQs.length ? 'To the mastery check' : 'Finish') : 'Next'}
            onSessionExpired={onSessionExpired}
            onAnswered={(correct) => {
              setReteachStepIndex(null);
              recordGraded(q.id, correct);
              // No scaffold here, so a correct is genuinely unassisted — it
              // earns its place in the mastery-pass SRS intake.
              if (correct) unassistedCorrectIdsRef.current.add(q.id);
              if (!isLastRoundItem) setMissRound({ ids: missRound.ids, index: missRound.index + 1 });
              else { setMissRound(null); setPhase(masteryQs.length ? 'mastery' : 'done'); }
            }}
          />
        </Card>
      );
    } else {
      const q = practiceQs[practiceIndex];
      if (!q) { setPhase(masteryQs.length ? 'mastery' : 'done'); return null; }
      key = `practice-${practiceIndex}`;
      node = (
        <Card padding="lg" className="flex flex-col gap-3">
          <LessonStepRail active={1} onJump={totalTeach > 0 ? jumpTo : undefined} />
          <div className="flex items-center justify-between">
            <span className="font-mono text-label uppercase tracking-label text-text-muted">Guided practice</span>
            <span className="font-mono text-micro text-text-muted">{practiceIndex + 1}/{practiceQs.length}</span>
          </div>
          <p className="text-label text-text-secondary">Now you try — same ideas, less hand-holding.</p>
          <QuestionCard
            key={q.id}
            question={q}
            objectiveId={objectiveId}
            isSample={isSample}
            scaffold
            // Numeric-first is GUIDED PRACTICE only — the scaffolded phase is
            // the right place for production practice. Teach checks stay quick,
            // the clean-up round stays a fast retrieval shot, and the mastery
            // check stays exam-like MCQ.
            numericFirst
            ctaLabel={practiceIndex + 1 < practiceQs.length ? 'Next' : 'To the mastery check'}
            onSessionExpired={onSessionExpired}
            onAnswered={(correct, assisted) => {
              setReteachStepIndex(null);
              recordGraded(q.id, correct);
              if (correct && !assisted) unassistedCorrectIdsRef.current.add(q.id);
              else if (correct) setAssistedCorrectCount((n) => n + 1);
              if (practiceIndex + 1 < practiceQs.length) setPracticeIndex(practiceIndex + 1);
              else beginMasteryGate();
            }}
          />
        </Card>
      );
    }
  } else {
    // ---- MASTERY CHECK ----
    const q = masteryQs[masteryIndex];
    if (!q) { setPhase('done'); return null; }
    const masteryJump = (s: 0 | 1 | 2) => jumpTo(s);
    key = `mastery-${masteryIndex}`;
    node = (
      <Card padding="lg" className="flex flex-col gap-3">
        <LessonStepRail active={2} onJump={totalTeach > 0 || practiceQs.length > 0 ? masteryJump : undefined} />
        <div className="flex items-center justify-between">
          <span className="font-mono text-label uppercase tracking-label text-text-muted">Mastery check</span>
          <span className="font-mono text-micro text-text-muted">{masteryIndex + 1}/{masteryQs.length}</span>
        </div>
        <p className="text-label text-text-secondary">Mastery check — no hints this time. Show it&apos;s yours.</p>

        {/* Confidence calibration (Part 6.2) — optional, never on routine practice. */}
        <div className="flex flex-col gap-1">
          <span className="font-mono text-micro uppercase tracking-label text-text-muted">How sure?</span>
          <div className="flex gap-2">
            {(['guessing', 'fairly_sure', 'certain'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setConfidenceLevel(level)}
                className={cn(
                  'flex min-h-[44px] flex-1 items-center justify-center rounded-md border px-3 py-2 font-mono text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  confidenceLevel === level
                    ? 'border-accent bg-accent-soft text-accent-hover'
                    : 'border-border text-text-muted hover:border-accent',
                )}
              >
                {level === 'guessing' ? 'Guessing' : level === 'fairly_sure' ? 'Fairly sure' : 'Certain'}
              </button>
            ))}
          </div>
        </div>

        <QuestionCard
          key={q.id}
          question={q}
          objectiveId={objectiveId}
          isSample={isSample}
          // The retry counter reseeds the option order per attempt — a retried
          // question never re-renders in the order its answer was revealed in.
          attemptNonce={masteryFailCount}
          // The widget's rating, mapped onto the wire contract: only the two
          // ends carry signal ('certain' -> sure, 'guessing' -> unsure); the
          // middle / unset send nothing. The server flags sure-and-wrong.
          confidence={confidenceLevel === 'certain' ? 'sure' : confidenceLevel === 'guessing' ? 'unsure' : undefined}
          onCertainWrong={() => setCertainWrongCount((n) => n + 1)}
          ctaLabel={masteryIndex + 1 < masteryQs.length ? 'Next' : 'See result'}
          onSessionExpired={onSessionExpired}
          onAnswered={(correct) => {
            const wasCertain = confidenceLevel === 'certain';
            setConfidenceLevel(null); // reset for next question
            // Mastery items carry no reteach anchor (plain pool slice — see
            // the retry-button note); clear any stale check anchor so the
            // struggle card never offers a wrong "Try again" target.
            setReteachStepIndex(null);
            recordResult(correct);
            setMasteryAnswered((n) => n + 1);
            if (correct) {
              setMasteryCorrect((c) => c + 1);
              // No hints on the mastery check — a correct here is always cold.
              unassistedCorrectIdsRef.current.add(q.id);
            } else {
              void recordMissedForReview({ questionId: q.id, topicId: q.topicId, isSample });
              if (wasCertain && struggleLevel === 0) {
                setStruggleLevel(1); // Certain+Wrong is a dangerous misconception — flag immediately
              }
            }
            if (masteryIndex + 1 < masteryQs.length) setMasteryIndex(masteryIndex + 1);
            else setPhase('done');
          }}
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Stable page heading: the ORIENT card renders a visible h1; every other
          phase keeps a visually-hidden h1 so the lesson never loses its h1. */}
      {phase !== 'orient' && <h1 className="sr-only">{objectiveTitle}</h1>}
      {sessionExpiredCallout}

      {/* Resume acknowledgment (live audit: a saved position lands mid-lesson
          with zero cue — the orient card is skipped entirely on resume, so the
          honest fix is this quiet, dismissible strip on the resumed step). */}
      {resumeCue !== null && (
        <Callout tone="info" role="status">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="min-w-0 text-body text-text-secondary">
              Resuming where you left off —{' '}
              <span className="font-semibold text-text">{resumeCue}</span>
            </span>
            <button
              type="button"
              onClick={() => setResumeCue(null)}
              className="inline-flex min-h-[44px] items-center text-label text-text-muted underline-offset-2 hover:text-accent hover:underline"
            >
              Dismiss
            </button>
          </div>
        </Callout>
      )}

      {/* Struggle-session intervention (spec 6.4). Shown when ≥3 consecutive misses
          or mastery check failed twice. The learner can dismiss to continue, escalate
          to the Chief, or take a break. */}
      {struggleLevel > 0 && (
        <Callout tone="info">
          <div className="flex flex-col gap-3">
            {struggleLevel === 1 && (
              <>
                <p className="font-semibold text-text">
                  Let&apos;s try this a different way.
                </p>
                <p className="text-body text-text-secondary">
                  This concept trips up a lot of people the way it&apos;s usually taught.
                  Re-read the beat that covers it, then try again.
                </p>
              </>
            )}
            {struggleLevel >= 2 && (
              <>
                <p className="font-semibold text-text">
                  Still fighting you? Let&apos;s get the Chief on it.
                </p>
                <p className="text-body text-text-secondary">
                  This one&apos;s genuinely tough — even chiefs took a few runs at it.
                  Ask the Chief or come back after a break.
                </p>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              {reteachStepIndex !== null ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    // REAL retry: replay the teach beat the missed check
                    // follows — advancing re-arms the check right after it
                    // (fresh card state via the step key). An in-flight
                    // clean-up round is abandoned; its unanswered items go
                    // back into the relearning queue for the next gate.
                    if (missRound) {
                      missedLessonIdsRef.current = [
                        ...missRound.ids.slice(missRound.index).reverse(),
                        ...missedLessonIdsRef.current,
                      ];
                      setMissRound(null);
                    }
                    setStruggleLevel(0);
                    setPhase('teach');
                    setStepIndex(reteachStepIndex);
                  }}
                >
                  Try again →
                </Button>
              ) : (
                // No reteach anchor exists for practice/mastery misses
                // (documented limitation — mastery ids are a plain pool slice
                // with no beat anchoring): show an honest dismiss, never a
                // dead "Try again" control.
                <Button size="sm" variant="ghost" onClick={() => setStruggleLevel(0)}>
                  Keep going →
                </Button>
              )}
              <TutorSheet topicId={objectiveId} topicTitle={objectiveTitle}>
                <Button size="sm" variant="ghost" type="button">
                  Ask the Chief
                </Button>
              </TutorSheet>
              <Button asChild size="sm" variant="ghost">
                <Link href="/learn">Come back later</Link>
              </Button>
            </div>
          </div>
        </Callout>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={key} variants={variants} initial="initial" animate="enter" exit="exit">
          {node}
        </motion.div>
      </AnimatePresence>
      <MotivatorCard moment={activeMoment} onDismiss={dismissMoment} />
    </div>
  );
}

/** A check-as-you-go question that re-teaches the specific miss (remediationFor). */
function CheckCard({
  question,
  objectiveId,
  objectiveTitle,
  sectionTitle,
  hasLesson,
  reteachHeading,
  isSample,
  onBack,
  onDone,
  onResult,
  onSessionExpired,
}: {
  question: Question | undefined;
  objectiveId: string;
  objectiveTitle: string;
  sectionTitle: string;
  hasLesson: boolean;
  reteachHeading: string;
  isSample: boolean;
  onBack?: () => void;
  onDone: () => void;
  onResult?: (correct: boolean, assisted: boolean) => void;
  onSessionExpired?: () => void;
}) {
  const [selected, setSelected] = React.useState<number | null>(null);
  const [revealed, setRevealed] = React.useState(false);
  const [hint, setHint] = React.useState(false);
  if (!question) {
    return <Button onClick={onDone}>Continue</Button>;
  }
  const correct = selected !== null && selected === question.answerIndex;
  const remediation = remediationFor({ objectiveId, title: objectiveTitle, sectionTitle, hasLesson });
  const order = optionDisplayOrder(question.id, question.options.length);
  // Answer-safe hint (see lesson-hints): no citation sentence, nothing that
  // substantially states the correct option; null hides the affordance.
  const hintText = safeHint(question.explanation, question.options[question.answerIndex] ?? '');
  // Teaching first, "Source: …" as a smaller trailing footnote (kept for trust).
  const { body: explanationBody, citation: explanationCitation } = splitLeadingCitation(question.explanation);

  function submit() {
    if (selected === null || revealed) return;
    setRevealed(true);
    onResult?.(selected === question!.answerIndex, hint);
    void recordPracticeAnswer({
      questionId: question!.id,
      topicId: question!.topicId,
      selectedIndex: selected,
      isCorrect: selected === question!.answerIndex,
      difficultyValue: question!.difficultyValue,
      // A hint opened BEFORE answering means a correct here isn't independent
      // recall — the server withholds mastery/SRS credit for it.
      assisted: hint,
      isSample,
    }).then((result) => {
      if (result.sessionExpired) onSessionExpired?.();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-body font-semibold text-text"><TechnicalText text={question.stem} /></p>
      <OptionGroup label="Answer">
        {order.map((origIdx, pos) => (
          <OptionButton
            key={origIdx}
            optionKey={String.fromCharCode(65 + pos)}
            selected={selected === origIdx}
            state={revealed ? (origIdx === question.answerIndex ? 'correct' : selected === origIdx ? 'wrong' : undefined) : undefined}
            disabled={revealed}
            onClick={() => setSelected(origIdx)}
          >
            <TechnicalText text={question.options[origIdx] ?? ''} />
          </OptionButton>
        ))}
      </OptionGroup>
      {!revealed && hint && hintText !== null && (
        <Callout tone="neutral"><TechnicalText text={hintText} /></Callout>
      )}
      {!revealed ? (
        <div className="flex flex-wrap items-center gap-3">
          {onBack && (
            <Button variant="ghost" size="sm" onClick={onBack} aria-label="Go back to the previous step">
              <ArrowLeft size={16} aria-hidden="true" /> Back
            </Button>
          )}
          {!hint && hintText !== null && (
            <button
              type="button"
              onClick={() => setHint(true)}
              className="inline-flex min-h-[44px] items-center text-label text-text-muted underline-offset-2 hover:text-accent hover:underline"
            >
              Show a hint
            </button>
          )}
          <Button onClick={submit} disabled={selected === null}>Check answer</Button>
        </div>
      ) : correct ? (
        <div className="flex flex-col gap-2">
          <Callout tone="success" role="status">
            <span className="flex flex-col gap-1">
              <span>Right. <TechnicalBlock text={explanationBody} /></span>
              {explanationCitation && (
                <span className="text-label text-text-muted">{explanationCitation}</span>
              )}
            </span>
          </Callout>
          <Button onClick={onDone}>Next →</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Callout tone="amber" role="status">Not quite — here&apos;s the trap.</Callout>
          {/* The check-as-you-go miss: worked chains reveal one step at a time
              (the correct branch above keeps the full block). */}
          <p className="text-body text-text-secondary"><TechnicalBlockReveal text={explanationBody} /></p>
          {explanationCitation && <p className="text-label text-text-muted">{explanationCitation}</p>}
          <p className="text-label text-text-muted">
            Re-read &ldquo;{reteachHeading}&rdquo; above, or{' '}
            <Link href={remediation.reteachHref} className="text-accent underline-offset-2 hover:underline">ask the Chief about this one</Link>.
          </p>
          <Button onClick={onDone}>Got it — next →</Button>
        </div>
      )}
    </div>
  );
}
