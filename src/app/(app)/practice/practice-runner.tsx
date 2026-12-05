'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Inbox } from 'lucide-react';
import {
  Badge,
  Button,
  Callout,
  Card,
  chunkTransition,
  EmptyState,
  GaugeDial,
  listContainer,
  listItem,
  OptionButton,
  OptionGroup,
  reduce,
  Stat,
  useReducedMotionSafe,
} from '@/components/ui';
import { ReportProblem } from '@/components/feedback/report-problem';
import { TechnicalText } from '@/components/technical-text';
import { AnswerFeedback } from '@/modules/practice/components/answer-feedback';
import { servingOptionOrder } from '@/lib/option-order';
import { seededRng } from '@/modules/practice/exposure';
import type { PublicQuestion } from '@/contracts';
import { masteryTone, type MasteryTone } from '@/contracts';
import { selectNextQuestion } from '@/modules/practice';
import { checkPracticeAnswer } from '@/modules/practice/persistence';
import {
  DEFAULT_SET_SIZE,
  effectiveSetSize,
  isColdRead,
  masteryDrops,
  masteryMovement,
  setFrameLine,
  setProgress,
  type PracticeSessionConfig,
} from './session';

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];
const INITIAL_MASTERY = 25;

/** AA-safe text token per mastery band (mirrors Stat's tone mapping). */
const MASTERY_TEXT_TONE: Record<MasteryTone, string> = {
  good: 'text-success-text',
  mid: 'text-accent',
  low: 'text-warning-text',
  empty: 'text-text-muted',
};

interface PracticeRunnerProps {
  /** Candidate question pool. May be the in-memory sample set or the verified bank. */
  questions: PublicQuestion[];
  topicTitles: Record<string, string>;
  /** topicId -> "Paper {code} · {section}" syllabus context for the readout —
   *  a bare objective title is ambiguous across a whole class (founder). */
  topicGroups?: Record<string, string>;
  /** True when these are unverified in-memory demo questions (shows a banner). */
  isSample: boolean;
  /** Persisted starting mastery (0-100); falls back to the default when absent. */
  initialMastery?: number;
  /** Persisted PER-TOPIC mastery (topicId -> 0-100) so the gauge is per-topic, not a blend. */
  initialMasteryByTopic?: Record<string, number>;
  /** Whether this learner owns the tutor (Paper/Class Pass) — gates the Ask-the-Chief
   *  affordance so Practice-subscription learners never see a link to an upgrade wall. */
  canAskChief?: boolean;
  /**
   * Session container (see ./session.ts): a plan-entered drill runs as a
   * bounded set with a completion screen; a standalone visit stays endless but
   * pauses at a set checkpoint. Defaults to endless sets of DEFAULT_SET_SIZE.
   */
  session?: PracticeSessionConfig;
  /**
   * Cold Read freshness per question id (0 never seen … 3 seen in the last few days),
   * from the learner's history across sessions. The selector serves the freshest first.
   */
  freshnessById?: Record<string, number>;
  /**
   * Per-visit key minted on the server. Seeds the first pick and every question's
   * option order, so a question that comes back on another visit shows its options in
   * a new order, while SSR and hydration agree within one visit.
   */
  serveKey?: string;
  /** Never-seen questions left in this scope (for the "fresh questions left" readout). */
  freshLeft?: number;
}

interface SessionStats {
  answered: number;
  correct: number;
}

/**
 * Adaptive practice loop (CLAUDE.md §5.4): serve one ZPD-matched question, give
 * instant correct/wrong + explanation, update mastery + attempts, repeat. All
 * state is client-side and ephemeral; persistence to `attempts`/`mastery` is a
 * server concern wired later.
 *
 * V2 visual layer (redesign lane D): BIG legible sans question, smooth indigo
 * select (shared OptionButton), a satisfying emerald-checkmark lock-in on correct
 * and a calm settle (no red flash/shake) + Ask-the-Chief on wrong, mono tabular
 * readouts, and a cross-fade chunk transition between questions (no hard snap).
 *
 * The current question is held in state and only advances on "Next question".
 * (It must NOT be derived from `mastery`, or submitting — which changes mastery —
 * would swap the question mid-answer and disable its options.)
 */
export function PracticeRunner({
  questions,
  topicTitles,
  topicGroups,
  isSample,
  initialMastery,
  initialMasteryByTopic,
  canAskChief = true,
  session = { mode: 'endless', setSize: DEFAULT_SET_SIZE },
  freshnessById,
  serveKey = 'static',
  freshLeft,
}: PracticeRunnerProps) {
  const reduced = useReducedMotionSafe();
  const startMastery = initialMastery ?? INITIAL_MASTERY;
  // Mastery is tracked PER TOPIC (not one cross-topic running number) and reconciled
  // to the server's authoritative per-topic score after each answer, so the gauge
  // always equals what is persisted (no more "climbs to 45, reloads to 27").
  const [masteryByTopic, setMasteryByTopic] = React.useState<Record<string, number>>(
    initialMasteryByTopic ?? {},
  );
  const [saveFailed, setSaveFailed] = React.useState(false);
  const [seenIds, setSeenIds] = React.useState<string[]>([]);
  const [stats, setStats] = React.useState<SessionStats>({ answered: 0, correct: 0 });
  const [selected, setSelected] = React.useState<number | null>(null);
  const [revealed, setRevealed] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [sessionExpired, setSessionExpired] = React.useState(false);
  // The server's grade for the revealed question — the client never holds the answer key,
  // so the correct option + explanation arrive only after the server grades the submission.
  const [graded, setGraded] = React.useState<{
    correct: boolean;
    answerIndex: number | null;
    explanation: string | null;
  } | null>(null);
  const [current, setCurrent] = React.useState<PublicQuestion | null>(() =>
    selectNextQuestion({
      questions,
      masteryScore: startMastery,
      seenIds: [],
      // Weak-first turn-to-turn steering (audit C2a): a mixed-topic pool serves
      // the weakest touched objective first, then ZPD-matches within it.
      masteryByTopic: initialMasteryByTopic,
      freshnessById,
      // Seeded so the server render and hydration pick the same first question.
      rng: seededRng(`first:${serveKey}`),
    }),
  );
  // SESSION CONTAINER (loop-closure): practice is no longer bottomless — every
  // `setSize` graded answers, the loop pauses. A plan-entered drill gets a full
  // completion screen the first time (its plan step can actually check off); a
  // standalone visit gets the lightweight "Set complete — keep going?"
  // checkpoint (echoing the review runner's set-checkpoint pattern).
  const setSize = effectiveSetSize(session.setSize, questions.length);
  const [checkpoint, setCheckpoint] = React.useState<'complete' | 'pause' | null>(null);
  /** Totals at the moment the current set began (per-set readouts subtract it). */
  const [setStart, setSetStart] = React.useState<SessionStats>({ answered: 0, correct: 0 });
  /** True once a plan session's completion screen was passed via "Keep drilling". */
  const [continuedPastPlan, setContinuedPastPlan] = React.useState(false);
  /** Pre-session mastery per touched topic — the honest base for "mastery moved +N". */
  const masteryStartRef = React.useRef<Record<string, number>>({});

  // Presentational option shuffle, seeded per SERVING (question id + per-visit key):
  // SSR-safe within a visit, different every time the question comes back on another
  // visit, and pinned for "all of the above"-style options. Selection/correctness stay
  // in ORIGINAL-index space, so persistence + mastery are unchanged.
  const order = React.useMemo(
    () => (current ? servingOptionOrder(current, serveKey) : []),
    [current, serveKey],
  );

  // SET FRAME (path-aware coaching): one honest mono line naming what this
  // session's pool is made of — computed ONCE from the mastery the learner
  // arrived with (a mid-session gauge move must not rewrite the frame).
  const [frameLine] = React.useState<string | null>(() =>
    setFrameLine(
      questions,
      effectiveSetSize(session.setSize, questions.length),
      initialMasteryByTopic ?? {},
      topicTitles,
    ),
  );

  // COLD-READ standing is read at the moment a question is SERVED and held for
  // its whole card life: grading it warms the topic (the server returns a
  // mastery reading), which must re-label the NEXT question on that objective,
  // never strip the tag off the card mid-answer. Hence keyed to the question id
  // only — the closure reads that render's masteryByTopic exactly once.
  const currentId = current?.id;
  const currentIsColdRead = React.useMemo(
    () => (current ? isColdRead(current.topicId, masteryByTopic) : false),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentId],
  );

  if (!current) {
    return (
      <EmptyState
        icon={Inbox}
        title="No practice questions yet"
        description="The verified question bank hasn't been seeded for this course. Check back once content is published, or try another objective."
        action={
          <Button asChild>
            <Link href="/learn">Back to your path</Link>
          </Button>
        }
      />
    );
  }

  // The displayed + selection mastery for the CURRENT question's topic (authoritative
  // once that topic has been answered this session; the per-topic seed otherwise).
  const currentMastery = masteryByTopic[current.topicId] ?? startMastery;

  const isCorrect = graded?.correct ?? false;

  // SERVER-GRADED: the client never holds the answer key, so "Check" sends the selection to
  // the server, which re-grades against the stored answer_index, persists mastery, and returns
  // the correct option + explanation for the reveal (demo content is graded in-memory).
  async function submit() {
    if (selected === null || revealed || checking || !current) return;
    setChecking(true);
    const topicId = current.topicId;
    const result = await checkPracticeAnswer({
      questionId: current.id,
      topicId,
      selectedIndex: selected,
      isCorrect: false, // ignored — the server re-grades authoritatively
      difficultyValue: current.difficultyValue,
      isSample,
    });
    setChecking(false);
    if (result.sessionExpired) {
      setSessionExpired(true);
      return;
    }
    setGraded({
      correct: result.correct,
      answerIndex: result.answerIndex,
      explanation: result.explanation,
    });
    if (typeof result.masteryScore === 'number') {
      // First graded answer on this topic: record where its gauge STARTED so the
      // completion screen can report real movement, not a fabricated delta.
      if (!(topicId in masteryStartRef.current)) {
        masteryStartRef.current[topicId] = masteryByTopic[topicId] ?? startMastery;
      }
      setMasteryByTopic((m) => ({ ...m, [topicId]: result.masteryScore as number }));
    }
    setStats((s) => ({ answered: s.answered + 1, correct: s.correct + (result.correct ? 1 : 0) }));
    setSaveFailed(!result.ok);
    setRevealed(true);
  }

  function nextQuestion() {
    if (!current) return;
    let nextSeen = seenIds.includes(current.id) ? seenIds : [...seenIds, current.id];
    // Worked through the whole bounded pool: start a fresh cycle but keep the
    // just-answered id excluded, so the selector never returns the SAME question
    // back-to-back (the old behaviour once everything was "seen"). A page reload
    // re-samples a fresh pool from the bank.
    if (nextSeen.length >= questions.length) {
      nextSeen = [current.id];
    }
    setSeenIds(nextSeen);
    setCurrent(
      selectNextQuestion({
        questions,
        masteryScore: currentMastery,
        seenIds: nextSeen,
        // Live per-topic readings: after each graded answer the map is updated,
        // so the next question steers to the (now possibly different) weakest
        // touched objective in the pool before ZPD-matching within it (C2a).
        masteryByTopic,
        freshnessById,
      }),
    );
    setSelected(null);
    setRevealed(false);
    setGraded(null);
  }

  // Where the graded total sits relative to the set container.
  const prog = setProgress(stats.answered, setSize);
  // The set has just been fully answered and its checkpoint hasn't shown yet —
  // the revealed question's primary action becomes "Finish set".
  const boundaryPending = revealed && prog.atBoundary && checkpoint === null;
  // A plan entry's FIRST finished set is the completion screen (the plan step is
  // done); everything after "Keep drilling" — and every standalone set — pauses.
  const planCompletionNext = session.mode === 'plan' && !continuedPastPlan;

  function finishSet() {
    setCheckpoint(planCompletionNext ? 'complete' : 'pause');
  }

  function resumeFromCheckpoint() {
    setSetStart(stats);
    setCheckpoint(null);
    nextQuestion();
  }

  // In-set position for the readout: the question being WORKED before grading,
  // the just-graded count after (so it never reads "0 of 12" mid-set).
  const positionInSet = revealed ? prog.inSet : (stats.answered % setSize) + 1;
  const answeredInSet = stats.answered - setStart.answered;
  const correctInSet = stats.correct - setStart.correct;
  const movement = masteryMovement(masteryStartRef.current, masteryByTopic);
  // NEGATIVE movement is reframed as a re-teach signal (plain language + a link
  // to the worst-hit objective's lesson) — never a bare "-24" instrument stat.
  // Single dropped topic: report ITS drop exactly; several: the net movement.
  const drops = masteryDrops(masteryStartRef.current, masteryByTopic);
  const worstDrop = movement !== null && movement < 0 ? drops[0] : undefined;
  const reteach = worstDrop
    ? {
        amount: drops.length === 1 ? Math.abs(worstDrop.delta) : Math.abs(movement ?? 0),
        topicCount: drops.length,
        topicTitle: topicTitles[worstDrop.topicId] ?? 'this objective',
        href: `/learn/${worstDrop.topicId}`,
      }
    : null;

  const topicTitle = topicTitles[current.topicId] ?? 'Practice';
  const container = reduced ? reduce(listContainer) : listContainer;
  const item = reduced ? reduce(listItem) : listItem;

  return (
    <motion.div
      // Instrument chamber LEFT, question right (founder) — the gauges read
      // like a control panel beside the work, not an afterthought.
      className="flex flex-col gap-5 lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-8"
      variants={container}
      initial="initial"
      animate="enter"
    >
      {sessionExpired && (
        <motion.div variants={item} className="lg:col-span-2">
          <Callout tone="fault" role="alert">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>Your session expired — answers since then were not saved.</span>
              <a href="/login?next=/practice" className="font-medium underline underline-offset-2">
                Sign in again to keep saving progress
              </a>
            </div>
          </Callout>
        </motion.div>
      )}

      {saveFailed && !sessionExpired && (
        <motion.div variants={item} className="lg:col-span-2">
          <Callout tone="amber" role="status">
            We couldn&apos;t save your last answer — your connection may have dropped. Your gauge
            re-syncs to your saved progress when the next answer goes through.
          </Callout>
        </motion.div>
      )}

      {isSample && (
        <motion.div variants={item} className="lg:col-span-2">
          <Callout tone="amber">
            <strong className="font-serif">Demo questions (not verified).</strong> No questions are
            seeded yet, so this session uses a small in-memory sample set to demonstrate the
            adaptive loop. None of it is verified content.{' '}
            <strong className="font-medium">Demo progress isn&apos;t saved.</strong>
          </Callout>
        </motion.div>
      )}

      {/* The chamber's instrument stack — iron sidebar LEFT at 1440 (founder),
          compact strip above the question at 375. */}
      <motion.div variants={item} className="lg:order-1 lg:sticky lg:top-6">
        <InstrumentPanel
          mastery={currentMastery}
          topicTitle={topicTitle}
          topicGroup={topicGroups?.[current.topicId]}
          answered={stats.answered}
          correct={stats.correct}
          setLabel={`${Math.min(positionInSet, setSize)}/${setSize}`}
        />
      </motion.div>

      {/* Question card — keyed on the question id so each new question mounts fresh
          and RISES in (no hard snap). Keying (vs. AnimatePresence exit) keeps the
          DOM swap instant, so the new question's options are immediately live.
          At a set boundary the card yields to the set checkpoint / completion. */}
      <motion.div variants={item} className="lg:order-2">
        {/* The set-level frame — the runner's instrument voice, one quiet line. */}
        {(frameLine || typeof freshLeft === 'number') && checkpoint === null && (
          <p className="mb-2.5 font-mono text-[11px] leading-relaxed tracking-[0.04em] text-text-muted">
            {frameLine}
            {frameLine && typeof freshLeft === 'number' ? ' · ' : null}
            {typeof freshLeft === 'number'
              ? freshLeft > 0
                ? `${freshLeft.toLocaleString('en-CA')} questions you haven't seen yet`
                : "You've seen every question here. Older ones come back first."
              : null}
          </p>
        )}
        {checkpoint !== null ? (
          <SetCheckpoint
            variant={checkpoint}
            reduced={reduced}
            answeredInSet={answeredInSet}
            correctInSet={correctInSet}
            totalAnswered={stats.answered}
            totalCorrect={stats.correct}
            movement={movement}
            reteach={reteach}
            setSize={setSize}
            onContinue={() => {
              if (checkpoint === 'complete') setContinuedPastPlan(true);
              resumeFromCheckpoint();
            }}
          />
        ) : (() => {
          const chunk = reduced ? reduce(chunkTransition) : chunkTransition;
          return (
            <motion.div key={current.id} variants={chunk} initial="initial" animate="enter">
              <Card as="section" aria-live="polite">
                {/* The objective title already lives in the mastery readout above this
                    card — repeating it here as a truncated pill was redundant AND clipped
                    mid-word. Keep just the difficulty tag on the question itself, plus
                    the cold-read marker so a never-attempted objective reads as
                    deliberate probing, not malfunction. */}
                <div className="mb-4 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <Badge tone="neutral">{current.difficulty}</Badge>
                  {currentIsColdRead && (
                    <span className="font-mono text-[10px] tracking-[0.06em] text-text-muted">
                      <span className="font-semibold uppercase tracking-[0.14em] text-text-secondary">
                        Cold read
                      </span>
                      {' — seeing where you stand'}
                    </span>
                  )}
                </div>
                {/* The STEM is the chamber's dominant object — Archivo display
                    voice, same register as the hero and the Control Room. */}
                <h2 className="mb-7 max-w-[36ch] font-serif text-[22px] font-semibold leading-[1.3] tracking-tight text-text sm:text-[26px]">
                  <TechnicalText text={current.stem} />
                </h2>

                <OptionGroup label="Answer choices">
                  {order.map((origIdx, pos) => {
                    let state: 'idle' | 'correct' | 'wrong' = 'idle';
                    if (revealed && graded) {
                      if (origIdx === graded.answerIndex) state = 'correct';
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
                        className="min-h-[56px] sm:py-4"
                      >
                        <TechnicalText text={current!.options[origIdx] ?? ''} />
                      </OptionButton>
                    );
                  })}
                </OptionGroup>

                {revealed && (
                  <AnswerFeedback
                    correct={isCorrect}
                    explanation={graded?.explanation ?? ''}
                    topicId={current.topicId}
                    topicTitle={topicTitle}
                    canAskChief={canAskChief}
                  />
                )}

                {/* ONE primary action, thumb-anchored at 375 (full-width lg
                    button at the card bottom); ReportProblem stays quiet. */}
                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <ReportProblem kind="question" itemId={current.id} />
                  {!revealed ? (
                    <Button
                      size="lg"
                      className="w-full sm:w-auto"
                      onClick={submit}
                      disabled={selected === null || checking}
                      loading={checking}
                    >
                      Check answer
                    </Button>
                  ) : boundaryPending ? (
                    <Button size="lg" className="w-full sm:w-auto" onClick={finishSet}>
                      Finish set
                    </Button>
                  ) : (
                    <Button size="lg" className="w-full sm:w-auto" onClick={nextQuestion}>
                      Next question
                    </Button>
                  )}
                </div>
              </Card>
            </motion.div>
          );
        })()}
      </motion.div>
    </motion.div>
  );
}

/**
 * SetCheckpoint — the session container's stop point, echoing the review
 * runner's set-checkpoint voice (iron panel, redline, honest stop).
 *  - 'complete': a plan-entered drill's first finished set — the drill step is
 *    DONE; primary action returns to the plan, "Keep drilling" opens an
 *    endless continuation.
 *  - 'pause': the lightweight standalone / continuation checkpoint — "Set
 *    complete — keep going?" with an honest way out.
 */
/** The negative-movement reframe: which lesson to re-teach and how far it slid. */
interface ReteachSignal {
  amount: number;
  topicCount: number;
  topicTitle: string;
  href: string;
}

function SetCheckpoint({
  variant,
  reduced,
  answeredInSet,
  correctInSet,
  totalAnswered,
  totalCorrect,
  movement,
  reteach,
  setSize,
  onContinue,
}: {
  variant: 'complete' | 'pause';
  reduced: boolean;
  answeredInSet: number;
  correctInSet: number;
  totalAnswered: number;
  totalCorrect: number;
  movement: number | null;
  reteach: ReteachSignal | null;
  setSize: number;
  onContinue: () => void;
}) {
  const complete = variant === 'complete';
  // A NEGATIVE reading never headlines as a raw stat — the plain-language
  // re-teach line below carries that story instead ('—' here, not "-24").
  const movementLabel =
    movement === null || movement < 0 ? '—' : movement > 0 ? `+${movement}` : '0';
  return (
    <motion.div
      variants={reduced ? reduce(listItem) : listItem}
      initial="initial"
      animate="enter"
    >
      <section
        aria-labelledby="practice-set-heading"
        className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
      >
        <div className="p-6 md:p-8">
          <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
            <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />{' '}
            {complete ? 'Shift log — drill complete' : 'Set clear — checkpoint'}
          </p>
          <h2
            id="practice-set-heading"
            className="mt-4 font-serif text-[26px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[30px] [text-wrap:balance]"
          >
            {complete ? (
              <>
                Set complete.{' '}
                <em className="not-italic text-accent-bright">
                  {correctInSet} of {answeredInSet} right
                </em>
                .
              </>
            ) : (
              <>
                Set complete —{' '}
                <em className="not-italic text-accent-bright">keep going?</em>
              </>
            )}
          </h2>
          <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-on-iron-muted">
            {complete
              ? movement !== null && movement > 0
                ? `Your gauge moved +${movement} this session — that drill is done, and your plan holds your place.`
                : 'That drill is done — every answer updated your gauge, and your plan holds your place.'
              : `${correctInSet} of ${answeredInSet} right that set. Stop here and your gauge holds — or take another ${setSize} while you're warm.`}
          </p>
          {reteach && (
            <p className="mt-3 max-w-[52ch] text-[14px] leading-relaxed text-on-iron-muted">
              {reteach.topicCount > 1 ? (
                <>
                  Mastery moved down {reteach.amount} across {reteach.topicCount} objectives —
                  that usually means these need a re-teach, not more drilling.{' '}
                  <Link
                    href={reteach.href}
                    className="font-medium text-on-iron underline underline-offset-4 hover:text-accent-bright"
                  >
                    Start with {reteach.topicTitle} →
                  </Link>
                </>
              ) : (
                <>
                  Mastery moved down {reteach.amount} on {reteach.topicTitle} — that usually
                  means it needs a re-teach, not more drilling.{' '}
                  <Link
                    href={reteach.href}
                    className="font-medium text-on-iron underline underline-offset-4 hover:text-accent-bright"
                  >
                    Re-teach {reteach.topicTitle} →
                  </Link>
                </>
              )}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-4">
            {complete ? (
              <>
                <Button asChild size="lg" className="w-full sm:w-auto">
                  <Link href="/learn">Done — back to your plan</Link>
                </Button>
                <button
                  type="button"
                  onClick={onContinue}
                  className="inline-flex min-h-11 items-center font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron"
                >
                  Keep drilling →
                </button>
              </>
            ) : (
              <>
                <Button size="lg" className="w-full sm:w-auto" onClick={onContinue}>
                  Keep drilling — next {setSize}
                </Button>
                <Link
                  href="/learn"
                  className="inline-flex min-h-11 items-center font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron"
                >
                  Done for today
                </Link>
              </>
            )}
          </div>
        </div>
        <dl className="grid grid-cols-3 border-t border-on-iron/15 bg-iron-800">
          <PanelStripCell label="Answered">{totalAnswered}</PanelStripCell>
          <PanelStripCell label="Correct">{totalCorrect}</PanelStripCell>
          <PanelStripCell label="Mastery">{movementLabel}</PanelStripCell>
        </dl>
        <div aria-hidden="true" className="h-[3px] bg-accent-bright" />
      </section>
    </motion.div>
  );
}

/**
 * InstrumentPanel — the practice chamber's iron instrument stack (Direction A).
 * Mobile: a compact strip above the question so the stem stays above the fold.
 * Desktop: the sticky right column — gauge docked on a raised paper chip, mono
 * readouts, the set position (the session container's visible frame), and a
 * redline mastery edge. Tone is carried by the gauge needle/zones, never text
 * color (the paper-tuned mastery tones are not AA on iron).
 */
function InstrumentPanel({
  mastery,
  topicTitle,
  topicGroup,
  answered,
  correct,
  setLabel,
}: {
  mastery: number;
  topicTitle: string;
  topicGroup?: string;
  answered: number;
  correct: number;
  /** "7/12" — position in the current set (the visible session container). */
  setLabel: string;
}) {
  return (
    <aside aria-label="Practice instruments" className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg">
      <div className="flex items-center gap-4 p-4 lg:flex-col lg:items-stretch lg:p-5">
        <h3 className="hidden items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.22em] text-on-iron-muted lg:flex">
          <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
          Instruments
        </h3>
        <div className="w-fit shrink-0 rounded-xl bg-surface-1 p-2 shadow-lg lg:mx-auto lg:mt-4 lg:rounded-2xl lg:px-6 lg:pb-3 lg:pt-4">
          <div className="lg:hidden">
            <GaugeDial value={mastery} size={64} label={`${topicTitle} mastery`} />
          </div>
          <div className="hidden lg:block">
            <GaugeDial value={mastery} size={148} label={`${topicTitle} mastery`} />
          </div>
        </div>
        <div className="min-w-0 flex-1 lg:mt-3 lg:text-center">
          <p className="font-mono text-2xl font-semibold tabular-nums text-on-iron">
            {mastery}
            <span className="text-base text-on-iron-muted">/100</span>
          </p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
            Estimated mastery
          </p>
          <p
            className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-on-iron-muted lg:mx-auto lg:max-w-[26ch]"
            title={topicTitle}
          >
            <span className="text-on-iron">{topicTitle}</span>
          </p>
          {topicGroup && (
            <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-on-iron-muted">
              {topicGroup}
            </p>
          )}
          <p className="mt-4 hidden text-xs leading-relaxed text-on-iron-muted lg:block">
            Each question is matched to your current mastery. Answer, see the rationale, and watch
            the gauge climb.
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-3 border-t border-on-iron/15 bg-iron-800">
        <PanelStripCell label="Set">{setLabel}</PanelStripCell>
        <PanelStripCell label="Answered">{answered}</PanelStripCell>
        <PanelStripCell label="Correct">{correct}</PanelStripCell>
      </dl>
      {/* Every gauge for the units of this paper lives on Progress (founder). */}
      <div className="border-t border-on-iron/15 px-4 py-3 lg:px-5">
        <Link
          href="/dashboard"
          className="inline-flex min-h-[44px] items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron/85 underline underline-offset-4 transition-colors hover:text-on-iron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
        >
          All unit gauges →
        </Link>
      </div>
      <div aria-hidden="true" className="h-[3px] bg-iron-700">
        <div
          className="h-full bg-accent-bright"
          style={{ width: `${Math.min(100, Math.max(0, mastery))}%` }}
        />
      </div>
    </aside>
  );
}

function PanelStripCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-on-iron/10 px-4 py-3 first:border-t-0 lg:border-t-0 [&+&]:border-l [&+&]:border-on-iron/10">
      <dt className="sr-only">{label}</dt>
      <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
        {label}{' '}
        <span className="font-semibold normal-case tracking-normal text-on-iron">{children}</span>
      </dd>
    </div>
  );
}
