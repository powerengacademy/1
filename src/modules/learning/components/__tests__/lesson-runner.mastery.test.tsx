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
// Strip animation so assertions don't race AnimatePresence exits.
vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: new Proxy(
    {},
    {
      get:
        (_t, tag: string) =>
        ({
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
          React.createElement(tag, rest, children),
    },
  ),
  useReducedMotion: () => true,
}));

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
// position using the SAME deterministic order the runner uses (seeded by question id).
async function answerQuestion(
  user: ReturnType<typeof userEvent.setup>,
  question: Question,
  originalIndex: number,
  submitName: RegExp,
  ctaName: RegExp,
) {
  const order = optionDisplayOrder(question.id, question.options.length);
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
    expect(screen.getByText(/objective complete/i)).toBeInTheDocument();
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
    // The single mastery question answered RIGHT.
    await answerQuestion(user, q1, q1.answerIndex, /check answer/i, /see result/i);

    expect(screen.getByText('1/1')).toBeInTheDocument(); // mastery check (lone question)
    expect(screen.getByText('1/2')).toBeInTheDocument(); // answered correctly overall
    expect(screen.queryByText(/objective mastered/i)).not.toBeInTheDocument();
    expect(screen.getByText(/objective complete/i)).toBeInTheDocument();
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
