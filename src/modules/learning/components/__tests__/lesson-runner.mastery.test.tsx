import * as React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SAMPLE_QUESTIONS } from '@/modules/practice';
import type { Question } from '@/contracts';
import { optionDisplayOrder } from '@/lib/option-order';
import { LessonRunner } from '../lesson-runner';
import type { LessonFlow } from '../../lesson-flow';
import { saveLessonPosition } from '@/modules/learning/lesson-progress';
import { recordLessonMastered, recordPracticeAnswer } from '@/modules/practice/persistence';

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
// Strip animation so assertions don't race AnimatePresence exits. The per-tag
// CACHE is load-bearing: a Proxy `get` that returns a fresh function on every
// `motion.div` access gives React a new element TYPE each render, remounting
// the whole card subtree (and wiping question state like `revealed`) on any
// parent re-render — real framer-motion has stable component identities.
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

function renderRunner(f: LessonFlow) {
  return render(
    <LessonRunner
      objectiveId="obj-1"
      objectiveTitle="Obj"
      sectionTitle="Sec"
      hasLesson
      flow={f}
      questionsById={byId}
      isSample
    />,
  );
}

// Options are now presentation-shuffled (Stage-1 #3). Selection stays in ORIGINAL-
// index space, so to click a specific original option we map it to its DISPLAY
// position using the SAME deterministic order the runner uses (seeded by question
// id, plus the mastery-retry attempt nonce when retrying).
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

describe('LessonRunner — completion reflects ACTUAL performance', () => {
  it('mastery-only, all WRONG → 0 correct, NOT mastered (regression: showed 1/1 100%)', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ masteryQuestionIds: [q1.id, q2.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await answerQuestion(user, q1, wrongIndex(q1), /check answer/i, /next/i);
    await answerQuestion(user, q2, wrongIndex(q2), /check answer/i, /see result/i);

    expect(screen.getAllByText('0/2').length).toBeGreaterThanOrEqual(1); // answered + mastery
    expect(screen.queryByText(/objective mastered/i)).not.toBeInTheDocument();
    expect(screen.getByText(/check not passed yet/i)).toBeInTheDocument();
  });

  it('mastery-only, one RIGHT one WRONG → 1 of 2, not mastered', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ masteryQuestionIds: [q1.id, q2.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await answerQuestion(user, q1, q1.answerIndex, /check answer/i, /next/i);
    await answerQuestion(user, q2, wrongIndex(q2), /check answer/i, /see result/i);

    expect(screen.getAllByText('1/2').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/objective mastered/i)).not.toBeInTheDocument();
  });

  it('substantive check (>=2), all RIGHT → mastered', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ masteryQuestionIds: [q1.id, q2.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await answerQuestion(user, q1, q1.answerIndex, /check answer/i, /next/i);
    await answerQuestion(user, q2, q2.answerIndex, /check answer/i, /see result/i);

    expect(screen.getAllByText('2/2').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/objective mastered/i)).toBeInTheDocument();
  });

  it('THIN bank: a missed question + the lone mastery question RIGHT → NOT mastered, overall 1/2', async () => {
    // The exact reported scenario: one mastery question, other questions missed.
    // Acing the single mastery item must NOT read as "100% / mastered", and the
    // summary must show the missed work (1 of 2 answered correctly).
    const user = userEvent.setup();
    renderRunner(flow({ practiceQuestionIds: [q2.id], masteryQuestionIds: [q1.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    // Guided practice answered WRONG.
    await answerQuestion(user, q2, wrongIndex(q2), /check answer/i, /to the mastery check/i);
    // The miss triggers the clean-up round (one fresh shot, reshuffled options).
    // Missing it AGAIN moves on — and REPLACES the earlier grade (no double count).
    expect(screen.getByText(/clean up your misses/i)).toBeInTheDocument();
    await answerQuestion(user, q2, wrongIndex(q2), /check answer/i, /to the mastery check/i, 1);
    // The single mastery question answered RIGHT.
    await answerQuestion(user, q1, q1.answerIndex, /check answer/i, /see result/i);

    expect(screen.getByText('1/1')).toBeInTheDocument(); // mastery check (lone question)
    expect(screen.getByText('1/2')).toBeInTheDocument(); // answered correctly overall
    expect(screen.queryByText(/objective mastered/i)).not.toBeInTheDocument();
    expect(screen.getByText(/check not passed yet/i)).toBeInTheDocument();
  });
});

describe('LessonRunner — orient shows the OBJECTIVE title, not the unit', () => {
  it('the lesson heading is the objective; the unit is only context (regression: showed unit name)', () => {
    render(
      <LessonRunner
        objectiveId="obj-1"
        objectiveTitle="Calculate boiler efficiency"
        sectionTitle="1. Applied Mathematics"
        hasLesson
        flow={flow({ masteryQuestionIds: [q1.id] })}
        questionsById={byId}
        isSample
      />,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Calculate boiler efficiency');
    expect(screen.getByText('1. Applied Mathematics')).toBeInTheDocument(); // unit as context
    expect(screen.getByRole('heading', { level: 1 })).not.toHaveTextContent('Applied Mathematics');
  });
});

describe('LessonRunner — jumpToPhase (Read view "Prove it" CTA, regression: looped back to orient)', () => {
  it('jumps straight to guided practice, skipping orient and every teach beat', () => {
    render(
      <LessonRunner
        objectiveId="obj-1"
        objectiveTitle="Obj"
        sectionTitle="Sec"
        hasLesson
        flow={flow({
          steps: [{ type: 'teach', id: 't0', heading: 'Some beat', markdown: 'Some content.', workedExample: false, misconceptions: false }],
          practiceQuestionIds: [q2.id],
          masteryQuestionIds: [q1.id],
        })}
        questionsById={byId}
        isSample
        jumpToPhase="practice"
      />,
    );
    // Lands directly on guided practice — not the orient card, not a teach beat.
    expect(screen.getByText(/guided practice/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /let.*get into it/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Some content.')).not.toBeInTheDocument();
  });

  it('never regresses a learner already further along than the jump target', () => {
    // Simulate an in-progress mastery-phase snapshot already in sessionStorage —
    // a jumpToPhase="practice" request must NOT pull them back to practice.
    window.sessionStorage.setItem(
      'lesson-phase-obj-1',
      JSON.stringify({
        phase: 'mastery', stepIndex: 0, practiceIndex: 1, masteryIndex: 0,
        masteryCorrect: 0, lessonCorrect: 1, lessonAnswered: 1,
      }),
    );
    render(
      <LessonRunner
        objectiveId="obj-1"
        objectiveTitle="Obj"
        sectionTitle="Sec"
        hasLesson
        flow={flow({ practiceQuestionIds: [q2.id], masteryQuestionIds: [q1.id] })}
        questionsById={byId}
        isSample
        jumpToPhase="practice"
      />,
    );
    expect(screen.getByText(/how sure\?/i)).toBeInTheDocument(); // confidence calibration — mastery phase only
    expect(screen.queryByText(/guided practice/i)).not.toBeInTheDocument();
    window.sessionStorage.clear();
  });
});

describe('LessonRunner — flushes the pending position save on exit (live report: quick exits kept losing progress)', () => {
  it('saves immediately when the tab is hidden, instead of waiting out the debounce', async () => {
    const savePosition = vi.mocked(saveLessonPosition);
    savePosition.mockClear();
    const user = userEvent.setup();
    renderRunner(flow({
      steps: [
        { type: 'teach', id: 't0', heading: 'Beat A', markdown: 'A content.', workedExample: false, misconceptions: false },
        { type: 'teach', id: 't1', heading: 'Beat B', markdown: 'B content.', workedExample: false, misconceptions: false },
      ],
      masteryQuestionIds: [q1.id],
    }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await user.click(screen.getByRole('button', { name: /continue/i })); // teach step 0 -> 1

    // The 800ms debounce hasn't elapsed — nothing saved yet.
    expect(savePosition).not.toHaveBeenCalled();

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));

    expect(savePosition).toHaveBeenCalledTimes(1);
    expect(savePosition).toHaveBeenCalledWith(
      expect.objectContaining({
        objectiveId: 'obj-1',
        position: expect.objectContaining({ phase: 'teach', stepIndex: 1 }),
      }),
    );

    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });
});

// ---------------------------------------------------------------------------
// Audit fixes: mastery retry freshness, assisted answers, safe hints,
// confidence wiring, ratio integrity, and the mastery-pass SRS intake.
// ---------------------------------------------------------------------------

const q4 = SAMPLE_QUESTIONS[3]!;

/** Custom question with a SAFE hint sentence after a citation opener. */
const HINT_Q: Question = {
  ...q3,
  id: '00000000-0000-4000-8000-0000000000aa',
  stem: 'Which Greek letter comes first?',
  options: ['Alpha thing', 'Beta thing', 'Gamma thing', 'Delta thing'],
  answerIndex: 0,
  explanation:
    'Source: PanGlobal Fourth Class Ch.9. Think of the start of the Greek alphabet. Alpha thing is the right pick.',
};

/** Custom question whose every explanation sentence states the answer — no safe hint. */
const LEAKY_Q: Question = {
  ...q3,
  id: '00000000-0000-4000-8000-0000000000bb',
  stem: 'Pick the leaky one.',
  options: ['Alpha thing', 'Beta thing', 'Gamma thing', 'Delta thing'],
  answerIndex: 0,
  explanation: 'Alpha thing is the right pick.',
};

describe('LessonRunner — mastery retry is a fresh test (regression: replayed the same set in the same order)', () => {
  it('draws a DIFFERENT mastery set from the unsurfaced bank on retry; passing it records the intake', async () => {
    vi.mocked(recordLessonMastered).mockClear();
    const user = userEvent.setup();
    const byId4 = { [q1.id]: q1, [q2.id]: q2, [q3.id]: q3, [q4.id]: q4 };
    render(
      <LessonRunner
        objectiveId="obj-1"
        objectiveTitle="Obj"
        sectionTitle="Sec"
        hasLesson
        flow={flow({ masteryQuestionIds: [q1.id, q2.id] })}
        questionsById={byId4}
        isSample
      />,
    );
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await answerQuestion(user, q1, wrongIndex(q1), /check answer/i, /next/i);
    await answerQuestion(user, q2, wrongIndex(q2), /check answer/i, /see result/i);
    expect(screen.getByText(/check not passed yet/i)).toBeInTheDocument();
    expect(recordLessonMastered).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /try the mastery check again/i }));
    // The retry serves the two bank questions the flow never surfaced (q3, q4) —
    // never the question whose answer was revealed seconds ago.
    expect(screen.getByText(q3.stem)).toBeInTheDocument();
    expect(screen.queryByText(q1.stem)).not.toBeInTheDocument();
    await answerQuestion(user, q3, q3.answerIndex, /check answer/i, /next/i, 1);
    await answerQuestion(user, q4, q4.answerIndex, /check answer/i, /see result/i, 1);

    expect(screen.getByText(/objective mastered/i)).toBeInTheDocument();
    expect(screen.getAllByText('2/2').length).toBeGreaterThanOrEqual(1);
    // The pass intakes exactly the ids answered correctly COLD this run.
    const call = vi.mocked(recordLessonMastered).mock.calls.at(-1)![0];
    expect(call.topicId).toBe('obj-1');
    expect(call.correctQuestionIds).toEqual([q3.id, q4.id]);
  });

  it('reuses the same questions ONLY when the bank is exhausted — and reshuffles their option order', async () => {
    const user = userEvent.setup();
    const byId2 = { [q1.id]: q1, [q2.id]: q2 };
    render(
      <LessonRunner
        objectiveId="obj-1"
        objectiveTitle="Obj"
        sectionTitle="Sec"
        hasLesson
        flow={flow({ masteryQuestionIds: [q1.id, q2.id] })}
        questionsById={byId2}
        isSample
      />,
    );
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await answerQuestion(user, q1, wrongIndex(q1), /check answer/i, /next/i);
    await answerQuestion(user, q2, wrongIndex(q2), /check answer/i, /see result/i);
    await user.click(screen.getByRole('button', { name: /try the mastery check again/i }));

    // Nothing else in the bank — q1 comes back...
    expect(screen.getByText(q1.stem)).toBeInTheDocument();
    // ...but in the attempt-1 display order, never the just-revealed attempt-0 order.
    const order0 = optionDisplayOrder(q1.id, q1.options.length);
    const order1 = optionDisplayOrder(q1.id, q1.options.length, 1);
    expect(order1).not.toEqual(order0); // deterministic precondition for this id
    const labels = screen.getAllByRole('radio').map((r) => r.textContent ?? '');
    order1.forEach((origIdx, pos) => {
      expect(labels[pos]).toContain(q1.options[origIdx]!);
    });
  });
});

describe('LessonRunner — assisted answers are tracked honestly', () => {
  it('opening the hint before answering sends assisted: true, excludes the id from the pass intake, and the done copy says so', async () => {
    vi.mocked(recordPracticeAnswer).mockClear();
    vi.mocked(recordLessonMastered).mockClear();
    const user = userEvent.setup();
    const byId = { [HINT_Q.id]: HINT_Q, [q1.id]: q1, [q2.id]: q2 };
    render(
      <LessonRunner
        objectiveId="obj-1"
        objectiveTitle="Obj"
        sectionTitle="Sec"
        hasLesson
        flow={flow({ practiceQuestionIds: [HINT_Q.id], masteryQuestionIds: [q1.id, q2.id] })}
        questionsById={byId}
        isSample
      />,
    );
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));

    // Guided practice: open the (answer-safe) hint, then answer correctly.
    await user.click(screen.getByRole('button', { name: /need a hint/i }));
    expect(screen.getByText('Think of the start of the Greek alphabet.')).toBeInTheDocument();
    const order = optionDisplayOrder(HINT_Q.id, HINT_Q.options.length);
    await user.click(screen.getAllByRole('radio')[order.indexOf(HINT_Q.answerIndex)]!);
    await user.click(screen.getByRole('button', { name: /check answer/i }));
    expect(recordPracticeAnswer).toHaveBeenLastCalledWith(
      expect.objectContaining({ questionId: HINT_Q.id, isCorrect: true, assisted: true }),
    );
    // Explanation display leads with the teaching; the citation trails as a footnote.
    const body = screen.getByText(/Think of the start of the Greek alphabet\. Alpha thing is the right pick\./);
    expect(body.textContent!.startsWith('Source')).toBe(false);
    expect(screen.getByText('Source: PanGlobal Fourth Class Ch.9.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /to the mastery check/i }));

    // Mastery (no hints there): both correct, cold.
    await answerQuestion(user, q1, q1.answerIndex, /check answer/i, /next/i);
    await answerQuestion(user, q2, q2.answerIndex, /check answer/i, /see result/i);
    expect(recordPracticeAnswer).toHaveBeenLastCalledWith(
      expect.objectContaining({ questionId: q2.id, assisted: false }),
    );

    expect(screen.getByText(/objective mastered/i)).toBeInTheDocument();
    // Completion copy names the assist instead of overclaiming.
    expect(screen.getByText(/1 of those used a hint/i)).toBeInTheDocument();
    // The assisted-correct id never enters the pass intake — only the cold ones.
    const call = vi.mocked(recordLessonMastered).mock.calls.at(-1)![0];
    expect(call.correctQuestionIds).toEqual([q1.id, q2.id]);
  });

  it('hides the hint affordance entirely when no answer-safe sentence exists', async () => {
    const user = userEvent.setup();
    const byId = { [LEAKY_Q.id]: LEAKY_Q, [q1.id]: q1 };
    render(
      <LessonRunner
        objectiveId="obj-1"
        objectiveTitle="Obj"
        sectionTitle="Sec"
        hasLesson
        flow={flow({ practiceQuestionIds: [LEAKY_Q.id], masteryQuestionIds: [q1.id] })}
        questionsById={byId}
        isSample
      />,
    );
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    expect(screen.getByText(LEAKY_Q.stem)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /need a hint/i })).not.toBeInTheDocument();
    // The worked solution stays available (it is assistance by design).
    expect(screen.getByRole('button', { name: /show worked solution/i })).toBeInTheDocument();
  });
});

describe('LessonRunner — confidence wiring (the widget feeds the contract, not a void)', () => {
  it("sends confidence: 'sure' when Certain is picked, and the done screen names the certain-wrong miss", async () => {
    vi.mocked(recordPracticeAnswer).mockClear();
    const user = userEvent.setup();
    renderRunner(flow({ masteryQuestionIds: [q1.id, q2.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));

    await user.click(screen.getByRole('button', { name: 'Certain' }));
    await answerQuestion(user, q1, wrongIndex(q1), /check answer/i, /next/i);
    expect(recordPracticeAnswer).toHaveBeenLastCalledWith(
      expect.objectContaining({ questionId: q1.id, confidence: 'sure', isCorrect: false }),
    );

    // Second question: widget was reset — nothing is sent.
    await answerQuestion(user, q2, q2.answerIndex, /check answer/i, /see result/i);
    expect(recordPracticeAnswer).toHaveBeenLastCalledWith(
      expect.objectContaining({ questionId: q2.id, confidence: undefined }),
    );

    expect(screen.getByText(/you were certain on 1 you missed/i)).toBeInTheDocument();
    expect(screen.getByText(/queued for review today/i)).toBeInTheDocument();
  });
});

describe('LessonRunner — mastery ratio integrity across a resume repair (regression: 2-of-3-answered graded as 2/2)', () => {
  it('a repaired (shrunk) mastery resume clamps banked correct — missing the final question is NOT mastered', async () => {
    const user = userEvent.setup();
    // Saved against a 3-question set: 2 answered, 2 correct. The current flow
    // serves only 2 — the repair clamps the cursor to 1 AND correct to 1.
    window.sessionStorage.setItem(
      'lesson-phase-obj-1',
      JSON.stringify({
        phase: 'mastery', stepIndex: 0, practiceIndex: 0, masteryIndex: 2,
        masteryCorrect: 2, lessonCorrect: 2, lessonAnswered: 2, lessonId: null,
      }),
    );
    renderRunner(flow({ masteryQuestionIds: [q1.id, q2.id] }));
    // Resumes on the last question of the current set.
    expect(screen.getByText(q2.stem)).toBeInTheDocument();
    await answerQuestion(user, q2, wrongIndex(q2), /check answer/i, /see result/i);

    // Old bug: unclamped masteryCorrect 2 / current set 2 = "mastered" despite the miss.
    expect(screen.queryByText(/objective mastered/i)).not.toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument(); // mastery check: 1 of 2
    window.sessionStorage.clear();
  });
});
