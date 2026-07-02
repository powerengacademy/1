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
import { AnswerFeedback } from '@/modules/practice/components/answer-feedback';
import { optionDisplayOrder } from '@/lib/option-order';
import type { PublicQuestion } from '@/contracts';
import { masteryTone, type MasteryTone } from '@/contracts';
import { selectNextQuestion } from '@/modules/practice';
import { checkPracticeAnswer } from '@/modules/practice/persistence';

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
    selectNextQuestion({ questions, masteryScore: startMastery, seenIds: [] }),
  );

  // Presentational option shuffle (Stage-1 #3): seed by question id — deterministic
  // and SSR-safe (no hydration drift). Selection/correctness stay in ORIGINAL-index
  // space, so persistence + mastery are unchanged; only the displayed order moves.
  const order = React.useMemo(
    () => (current ? optionDisplayOrder(current.id, current.options.length) : []),
    [current],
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
    setCurrent(selectNextQuestion({ questions, masteryScore: currentMastery, seenIds: nextSeen }));
    setSelected(null);
    setRevealed(false);
    setGraded(null);
  }

  const topicTitle = topicTitles[current.topicId] ?? 'Practice';
  const container = reduced ? reduce(listContainer) : listContainer;
  const item = reduced ? reduce(listItem) : listItem;

  return (
    <motion.div
      className="flex flex-col gap-6"
      variants={container}
      initial="initial"
      animate="enter"
    >
      {sessionExpired && (
        <motion.div variants={item}>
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
        <motion.div variants={item}>
          <Callout tone="amber" role="status">
            We couldn&apos;t save your last answer — your connection may have dropped. Your gauge
            re-syncs to your saved progress when the next answer goes through.
          </Callout>
        </motion.div>
      )}

      {isSample && (
        <motion.div variants={item}>
          <Callout tone="amber">
            <strong className="font-serif">Demo questions (not verified).</strong> No questions are
            seeded yet, so this session uses a small in-memory sample set to demonstrate the
            adaptive loop. None of it is verified content.{' '}
            <strong className="font-medium">Demo progress isn&apos;t saved.</strong>
          </Callout>
        </motion.div>
      )}

      {/* Instrument row — gauge + mono tabular readouts. */}
      <motion.div variants={item} className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <GaugeDial value={currentMastery} size={84} label={`${topicTitle} mastery`} />
          <div>
            <p className="font-mono text-micro uppercase tracking-wide text-text-muted">
              Estimated mastery
            </p>
            {/* Name the objective this readout is for. text-sm + leading-snug
                (sweep #16): the 11px/lineHeight-1 label token inside line-clamp's
                overflow-hidden shaved descenders on desktop and clipped mid-word
                on mobile with only a hover tooltip — unreachable on touch. */}
            <p
              className="line-clamp-3 max-w-[15rem] text-sm leading-snug text-text-secondary sm:max-w-xs"
              title={topicTitle}
            >
              {topicTitle}
            </p>
            {/* Syllabus context (sweep #4): which paper + PanGlobal unit this
                objective belongs to — a bare title is ambiguous across a class. */}
            {topicGroups?.[current.topicId] && (
              <p className="max-w-[15rem] truncate font-mono text-[11px] uppercase tracking-wide text-text-muted sm:max-w-xs">
                {topicGroups[current.topicId]}
              </p>
            )}
            <p
              className={`font-mono text-xl font-bold tabular-nums ${MASTERY_TEXT_TONE[masteryTone(currentMastery)]}`}
            >
              {currentMastery}
              <span className="text-text-muted">/100</span>
            </p>
          </div>
        </div>
        <div className="flex gap-6">
          <Stat value={stats.answered} label="Answered" tone="default" />
          <Stat value={stats.correct} label="Correct" tone="live" />
        </div>
      </motion.div>

      {/* Question card — keyed on the question id so each new question mounts fresh
          and RISES in (no hard snap). Keying (vs. AnimatePresence exit) keeps the
          DOM swap instant, so the new question's options are immediately live. */}
      <motion.div variants={item}>
        {(() => {
          const chunk = reduced ? reduce(chunkTransition) : chunkTransition;
          return (
            <motion.div key={current.id} variants={chunk} initial="initial" animate="enter">
              <Card as="section" aria-live="polite">
                {/* The objective title already lives in the mastery readout above this
                    card — repeating it here as a truncated pill was redundant AND clipped
                    mid-word. Keep just the difficulty tag on the question itself. */}
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{current.difficulty}</Badge>
                </div>
                {/* BIG legible question — sans, generous spacing (V2 §6). */}
                <h2 className="mb-6 font-sans text-[22px] font-semibold leading-snug text-text sm:text-[24px]">
                  {current.stem}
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
                      >
                        {current!.options[origIdx]}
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

                <div className="mt-6 flex items-center justify-between gap-3">
                  <ReportProblem kind="question" itemId={current.id} />
                  {!revealed ? (
                    <Button onClick={submit} disabled={selected === null || checking} loading={checking}>
                      Check answer
                    </Button>
                  ) : (
                    <Button onClick={nextQuestion}>Next question</Button>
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
