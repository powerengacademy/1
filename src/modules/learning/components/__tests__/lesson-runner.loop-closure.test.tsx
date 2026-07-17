import * as React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SAMPLE_QUESTIONS } from '@/modules/practice';
import type { Question } from '@/contracts';
import { optionDisplayOrder } from '@/lib/option-order';
import { LessonRunner } from '../lesson-runner';
import { nextObjectiveOnPath, type LessonFlow, type LessonStep } from '../../lesson-flow';
import { recordLessonMastered } from '@/modules/practice/persistence';

// UX loop-closure fixes: the done card chains into the NEXT objective, misses
// get a clean-up retrieval round before the mastery gate, and the struggle
// card's "Try again" actually replays the reteach beat and re-arms the check.

// Server-action persistence pulls in next/headers — mock so we stay in jsdom.
vi.mock('@/modules/practice/persistence', () => ({
  recordPracticeAnswer: vi.fn(async () => ({ ok: true })),
  recordMissedForReview: vi.fn(async () => ({ ok: true })),
  recordLessonMastered: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/modules/learning/lesson-progress', () => ({
  saveLessonPosition: vi.fn(async () => ({ ok: true })),
  clearLessonPosition: vi.fn(async () => ({ ok: true })),
  reportLessonPositionRepair: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));
vi.mock('@/modules/tutor/components/tutor-sheet', () => ({
  TutorSheet: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
// Strip animation so assertions don't race AnimatePresence exits (see the
// mastery test file for why the per-tag cache is load-bearing).
vi.mock('framer-motion', () => {
  const cache = new Map<string, unknown>();
  const strip = (tag: string) => {
    const Stripped = ({
      children,
      variants,
      initial,
      animate,
      exit,
      whileTap,
      whileHover,
      transition,
      layoutId,
      ...rest
    }: Record<string, unknown> & { children?: React.ReactNode }) =>
      React.createElement(tag, rest, children);
    Stripped.displayName = `motion.${tag}`;
    return Stripped;
  };
  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    motion: new Proxy(
      {},
      {
        get: (_t, tag: string) => {
          if (!cache.has(tag)) cache.set(tag, strip(tag));
          return cache.get(tag);
        },
      },
    ),
    useReducedMotion: () => true,
  };
});

const q1 = SAMPLE_QUESTIONS[0]!;
const q2 = SAMPLE_QUESTIONS[1]!;
const q3 = SAMPLE_QUESTIONS[2]!;
const byId = { [q1.id]: q1, [q2.id]: q2, [q3.id]: q3 };
const wrongIndex = (q: Question) => (q.answerIndex === 0 ? 1 : 0);

/** Distinct clones for the cap test — six missable practice items. */
const roundQ = (n: number): Question => ({
  ...q1,
  id: `00000000-0000-4000-8000-0000000000d${n}`,
  stem: `Clean-up probe ${n}?`,
});

function flow(partial: Partial<LessonFlow>): LessonFlow {
  return {
    orient: { outcome: 'Test objective', hook: '' },
    steps: [],
    practiceQuestionIds: [],
    masteryQuestionIds: [],
    sourceNote: null,
    underQuestioned: false,
    ...partial,
  };
}

const teach = (id: string, heading: string, markdown: string): LessonStep => ({
  type: 'teach',
  id,
  heading,
  markdown,
  workedExample: false,
  misconceptions: false,
});
const check = (id: string, questionId: string, reteachHeading: string): LessonStep => ({
  type: 'check',
  id,
  questionId,
  reteachHeading,
});

function renderRunner(
  f: LessonFlow,
  props?: Partial<React.ComponentProps<typeof LessonRunner>>,
) {
  return render(
    <LessonRunner
      objectiveId="obj-1"
      objectiveTitle="Obj"
      sectionTitle="Sec"
      hasLesson
      flow={f}
      questionsById={byId}
      isSample
      {...props}
    />,
  );
}

/** Answer a QuestionCard: click the ORIGINAL index via its display position
 *  (deterministic shuffle seeded by id + attempt nonce), submit, advance. */
async function answerQuestion(
  user: ReturnType<typeof userEvent.setup>,
  question: Question,
  originalIndex: number,
  submitName: RegExp,
  ctaName: RegExp,
  attemptNonce = 0,
) {
  const order = optionDisplayOrder(question.id, question.options.length, attemptNonce);
  const displayPos = order.indexOf(originalIndex);
  await user.click(screen.getAllByRole('radio')[displayPos]!);
  await user.click(screen.getByRole('button', { name: submitName }));
  await user.click(screen.getByRole('button', { name: ctaName }));
}

/** Submit a teach-phase CheckCard answer WITHOUT advancing (reveal stays open). */
async function submitCheck(
  user: ReturnType<typeof userEvent.setup>,
  question: Question,
  originalIndex: number,
) {
  const order = optionDisplayOrder(question.id, question.options.length);
  await user.click(screen.getAllByRole('radio')[order.indexOf(originalIndex)]!);
  await user.click(screen.getByRole('button', { name: /check answer/i }));
}

beforeEach(() => {
  window.sessionStorage.clear();
});

// ---------------------------------------------------------------------------
// 1. nextObjectiveOnPath — the server-side chaining pick (pure helper)
// ---------------------------------------------------------------------------

describe('nextObjectiveOnPath — next objective in the learn map order', () => {
  const path = {
    sections: [
      {
        objectives: [
          { objectiveId: 'o1', title: 'One', band: 'solid', servable: true },
          { objectiveId: 'o2', title: 'Two', band: 'weak', servable: true },
        ],
      },
      {
        objectives: [
          { objectiveId: 'o3', title: 'Three', band: 'solid', servable: true },
          { objectiveId: 'o4', title: 'Four', band: 'untouched', servable: false },
          { objectiveId: 'o5', title: 'Five', band: 'solid', servable: true },
        ],
      },
    ],
  };

  it('picks the first not-yet-mastered servable objective after the current one', () => {
    expect(nextObjectiveOnPath(path, 'o1')).toEqual({
      objectiveId: 'o2',
      title: 'Two',
      href: '/learn/o2',
    });
  });

  it('skips non-servable objectives and crosses section boundaries', () => {
    // After o2 the only unmastered objective (o4) has no servable content —
    // never send the learner to a "being prepared" dead end; the next
    // servable in sequence (o3, mastered) is still forward motion.
    expect(nextObjectiveOnPath(path, 'o2')?.objectiveId).toBe('o3');
  });

  it('falls back to the next servable in sequence when everything ahead is mastered', () => {
    expect(nextObjectiveOnPath(path, 'o3')?.objectiveId).toBe('o5');
  });

  it('returns null at the end of the path and for an objective not on it', () => {
    expect(nextObjectiveOnPath(path, 'o5')).toBeNull();
    expect(nextObjectiveOnPath(path, 'not-on-path')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// 2. Done-card chaining CTA
// ---------------------------------------------------------------------------

describe('LessonRunner — the done card chains into the next objective', () => {
  it('renders "Next: {title} →" as the primary action and demotes "Back to your path"', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ masteryQuestionIds: [q1.id, q2.id] }), {
      nextObjective: { objectiveId: 'obj-2', title: 'Feedwater treatment', href: '/learn/obj-2' },
    });
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await answerQuestion(user, q1, q1.answerIndex, /check answer/i, /next/i);
    await answerQuestion(user, q2, q2.answerIndex, /check answer/i, /see result/i);

    expect(screen.getByText(/objective mastered/i)).toBeInTheDocument();
    const next = screen.getByRole('link', { name: /next: feedwater treatment/i });
    expect(next).toHaveAttribute('href', '/learn/obj-2');
    // The path link is still there — demoted, not removed.
    expect(screen.getByRole('link', { name: /back to your path/i })).toBeInTheDocument();
  });

  it('keeps the single "Back to your path" action when there is no next objective', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ masteryQuestionIds: [q1.id, q2.id] }), { nextObjective: null });
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await answerQuestion(user, q1, q1.answerIndex, /check answer/i, /next/i);
    await answerQuestion(user, q2, q2.answerIndex, /check answer/i, /see result/i);

    expect(screen.queryByRole('link', { name: /^next:/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to your path/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// 3. The clean-up round (relearning loop after a miss)
// ---------------------------------------------------------------------------

describe('LessonRunner — clean-up round before the mastery gate', () => {
  it('re-serves a practice miss once (no hints), replaces the tally, and intakes the cleaned item on a pass', async () => {
    vi.mocked(recordLessonMastered).mockClear();
    const user = userEvent.setup();
    renderRunner(flow({ practiceQuestionIds: [q2.id], masteryQuestionIds: [q1.id, q3.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));

    // Miss guided practice → the clean-up round interposes before mastery.
    await answerQuestion(user, q2, wrongIndex(q2), /check answer/i, /to the mastery check/i);
    expect(screen.getByText(/clean up your misses/i)).toBeInTheDocument();
    expect(screen.getByText('1/1')).toBeInTheDocument();
    expect(screen.getByText(q2.stem)).toBeInTheDocument();
    // Hints are hidden in the round (no scaffold affordances at all).
    expect(screen.queryByRole('button', { name: /need a hint/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /show worked solution/i })).not.toBeInTheDocument();

    // Retrieve it cold this time (reshuffled options — attempt nonce 1).
    await answerQuestion(user, q2, q2.answerIndex, /check answer/i, /to the mastery check/i, 1);

    // Mastery: both correct → pass.
    await answerQuestion(user, q1, q1.answerIndex, /check answer/i, /next/i);
    await answerQuestion(user, q3, q3.answerIndex, /check answer/i, /see result/i);

    expect(screen.getByText(/objective mastered/i)).toBeInTheDocument();
    // The re-serve REPLACED the earlier miss (3 items answered, not 4): 3/3.
    expect(screen.getAllByText('3/3').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('2/2').length).toBeGreaterThanOrEqual(1);
    // Completion copy states the REAL intake: cold-correct in 5 days, misses tomorrow.
    expect(screen.getByText(/queued for review in 5 days/i)).toBeInTheDocument();
    expect(screen.getByText(/comes back tomorrow/i)).toBeInTheDocument();
    // The cleaned-up item was answered cold — it joins the pass intake.
    const call = vi.mocked(recordLessonMastered).mock.calls.at(-1)![0];
    expect(call.correctQuestionIds).toEqual([q2.id, q1.id, q3.id]);
  });

  it('does NOT trigger when there are no misses', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ practiceQuestionIds: [q2.id], masteryQuestionIds: [q1.id, q3.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await answerQuestion(user, q2, q2.answerIndex, /check answer/i, /to the mastery check/i);

    // Straight into the mastery check — no round.
    expect(screen.queryByText(/clean up your misses/i)).not.toBeInTheDocument();
    expect(screen.getByText(/how sure\?/i)).toBeInTheDocument();
  });

  it('caps at 5 items, serves most recent misses first, and a second miss moves on', async () => {
    const user = userEvent.setup();
    const probes = [1, 2, 3, 4, 5, 6].map(roundQ);
    const byIdAll = Object.fromEntries([...probes, q1, q2].map((q) => [q.id, q]));
    renderRunner(
      flow({
        practiceQuestionIds: probes.map((q) => q.id),
        masteryQuestionIds: [q1.id, q2.id],
      }),
      { questionsById: byIdAll },
    );
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));

    // Miss all six practice items.
    for (let i = 0; i < probes.length; i++) {
      const isLast = i === probes.length - 1;
      await answerQuestion(
        user,
        probes[i]!,
        wrongIndex(probes[i]!),
        /check answer/i,
        isLast ? /to the mastery check/i : /next/i,
      );
    }

    // The round caps at 5 and serves the MOST RECENT miss (probe 6) first.
    expect(screen.getByText(/clean up your misses/i)).toBeInTheDocument();
    expect(screen.getByText('1/5')).toBeInTheDocument();
    expect(screen.getByText(probes[5]!.stem)).toBeInTheDocument();
    // Practice misses have no reteach anchor — the struggle card (3+ misses)
    // shows an honest dismiss, never a dead "Try again".
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /keep going/i })).toBeInTheDocument();

    // Missing it AGAIN just moves on (no infinite loop, no re-queue).
    await answerQuestion(user, probes[5]!, wrongIndex(probes[5]!), /check answer/i, /next/i, 1);
    expect(screen.getByText('2/5')).toBeInTheDocument();
    expect(screen.getByText(probes[4]!.stem)).toBeInTheDocument();

    // Clear the rest of the round → straight to the mastery check.
    await answerQuestion(user, probes[4]!, probes[4]!.answerIndex, /check answer/i, /next/i, 1);
    await answerQuestion(user, probes[3]!, probes[3]!.answerIndex, /check answer/i, /next/i, 1);
    await answerQuestion(user, probes[2]!, probes[2]!.answerIndex, /check answer/i, /next/i, 1);
    await answerQuestion(user, probes[1]!, probes[1]!.answerIndex, /check answer/i, /to the mastery check/i, 1);
    expect(screen.queryByText(/clean up your misses/i)).not.toBeInTheDocument();
    expect(screen.getByText(/how sure\?/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// 4. "Try again" — real reteach navigation + re-armed check
// ---------------------------------------------------------------------------

describe('LessonRunner — the struggle card\'s "Try again" is real', () => {
  it('navigates back to the reteach beat, re-arms the check, and the retake replaces the grade', async () => {
    const user = userEvent.setup();
    renderRunner(
      flow({
        steps: [
          teach('t0', 'Beat A', 'A content.'),
          check('c0', q1.id, 'Beat A'),
          teach('t1', 'Beat B', 'B content.'),
          check('c1', q2.id, 'Beat B'),
          teach('t2', 'Beat C', 'C content.'),
          check('c2', q3.id, 'Beat C'),
        ],
      }),
    );
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));

    // Miss three checks in a row → the struggle intervention appears.
    await user.click(screen.getByRole('button', { name: /continue/i })); // Beat A
    await submitCheck(user, q1, wrongIndex(q1));
    await user.click(screen.getByRole('button', { name: /got it — next/i }));
    await user.click(screen.getByRole('button', { name: /continue/i })); // Beat B
    await submitCheck(user, q2, wrongIndex(q2));
    await user.click(screen.getByRole('button', { name: /got it — next/i }));
    await user.click(screen.getByRole('button', { name: /continue/i })); // Beat C
    await submitCheck(user, q3, wrongIndex(q3));

    // Check misses HAVE a reteach anchor — the button is a real retry.
    const tryAgain = screen.getByRole('button', { name: /try again/i });
    await user.click(tryAgain);

    // Back on the beat the missed check follows (Beat C), check unmounted.
    expect(screen.getByText('C content.')).toBeInTheDocument();
    expect(screen.queryByText(q3.stem)).not.toBeInTheDocument();

    // Advancing re-arms the check — fresh, answerable card.
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText(q3.stem)).toBeInTheDocument();
    screen.getAllByRole('radio').forEach((r) => expect(r).toBeEnabled());

    // Retake it correctly; the earlier miss is replaced, and the remaining
    // misses (q1, q2) get their clean-up round at the gate.
    await submitCheck(user, q3, q3.answerIndex);
    await user.click(screen.getByRole('button', { name: /^next/i }));
    expect(screen.getByText(/clean up your misses/i)).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(screen.getByText(q2.stem)).toBeInTheDocument();

    await answerQuestion(user, q2, q2.answerIndex, /check answer/i, /next/i, 1);
    await answerQuestion(user, q1, q1.answerIndex, /check answer/i, /finish/i, 1);

    // Every item's LATEST attempt counts exactly once: 3 answered, 3 correct.
    expect(screen.getAllByText('3/3').length).toBeGreaterThanOrEqual(1);
  });

  it('hides "Try again" for mastery-phase struggle (no reteach anchor) and offers an honest dismiss', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ masteryQuestionIds: [q1.id, q2.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));

    // Certain + wrong on a mastery item triggers the struggle card immediately.
    await user.click(screen.getByRole('button', { name: 'Certain' }));
    await answerQuestion(user, q1, wrongIndex(q1), /check answer/i, /next/i);

    expect(screen.getByText(/let.*try this a different way/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
    const keepGoing = screen.getByRole('button', { name: /keep going/i });
    await user.click(keepGoing);
    expect(screen.queryByText(/let.*try this a different way/i)).not.toBeInTheDocument();
  });
});
