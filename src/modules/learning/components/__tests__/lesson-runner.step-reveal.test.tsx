import * as React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SAMPLE_QUESTIONS } from '@/modules/practice';
import type { Question } from '@/contracts';
import { optionDisplayOrder } from '@/lib/option-order';
import { LessonRunner } from '../lesson-runner';
import type { LessonFlow } from '../../lesson-flow';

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
// mastery test for why the per-tag cache is load-bearing).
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

const CHAIN_EXPLANATION =
  'P2 = P1×(V1/V2)^n = 110×(2.5/0.4)^1.3 = 110×6.25^1.3 = 110×10.833 = 1191.3 kPa.';

/** A question whose explanation carries a 5-step worked chain. */
const CHAIN_Q: Question = {
  ...SAMPLE_QUESTIONS[0]!,
  id: '00000000-0000-4000-8000-0000000000cd',
  explanation: CHAIN_EXPLANATION,
};
const q1 = SAMPLE_QUESTIONS[1]!;
const q2 = SAMPLE_QUESTIONS[2]!;
const byId = { [CHAIN_Q.id]: CHAIN_Q, [q1.id]: q1, [q2.id]: q2 };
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

/** Click the option at ORIGINAL index (display order is shuffled per id), then submit. */
async function pickAndCheck(
  user: ReturnType<typeof userEvent.setup>,
  question: Question,
  originalIndex: number,
) {
  const order = optionDisplayOrder(question.id, question.options.length);
  await user.click(screen.getAllByRole('radio')[order.indexOf(originalIndex)]!);
  await user.click(screen.getByRole('button', { name: /check answer/i }));
}

beforeEach(() => {
  // The runner persists its phase to sessionStorage; tests that stop mid-lesson
  // must not leak a resume position into the next render.
  window.sessionStorage.clear();
});

describe('LessonRunner step-reveal worked solutions (wrong-answer retrieval practice)', () => {
  it('check-as-you-go MISS: the chain reveals one step per tap, with the show-all escape hatch', async () => {
    const user = userEvent.setup();
    renderRunner(
      flow({
        steps: [
          { type: 'teach', id: 't0', heading: 'Beat', markdown: 'Content.', workedExample: false, misconceptions: false },
          { type: 'check', id: 'c0', questionId: CHAIN_Q.id, reteachHeading: 'Beat' },
        ],
        masteryQuestionIds: [q1.id, q2.id],
      }),
    );
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await user.click(screen.getByRole('button', { name: /continue/i })); // teach beat -> check
    await pickAndCheck(user, CHAIN_Q, wrongIndex(CHAIN_Q));

    expect(screen.getByText(/not quite — here's the trap\./i)).toBeInTheDocument();
    // Setup line only; the derivation waits behind "Next step →".
    expect(screen.queryByText(/10\.833/)).not.toBeInTheDocument();
    expect(screen.getByText('Work it forward — what comes next?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /next step/i }));
    expect(screen.getByText(/2\.5\/0\.4/)).toBeInTheDocument();
    expect(screen.queryByText(/1191\.3/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /show all steps/i }));
    expect(screen.getByText(/1191\.3/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next step/i })).not.toBeInTheDocument();
    // The remediation affordances still follow the reveal block.
    expect(screen.getByRole('button', { name: /got it — next/i })).toBeInTheDocument();
  });

  it('guided-practice MISS: the reveal replaces the full display', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ practiceQuestionIds: [CHAIN_Q.id], masteryQuestionIds: [q1.id, q2.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await pickAndCheck(user, CHAIN_Q, wrongIndex(CHAIN_Q));

    expect(screen.getByText(/not quite — here's the trap\./i)).toBeInTheDocument();
    expect(screen.queryByText(/10\.833/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next step/i }));
    expect(screen.getByText(/2\.5\/0\.4/)).toBeInTheDocument();
  });

  it('guided-practice CORRECT — and the pre-answer worked solution — keep the full chain', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ practiceQuestionIds: [CHAIN_Q.id], masteryQuestionIds: [q1.id, q2.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));

    // The scaffold's "Show worked solution" is a deliberate full display —
    // the learner asked for the whole derivation, so nothing hides.
    await user.click(screen.getByRole('button', { name: /show worked solution/i }));
    expect(screen.getByText(/1191\.3/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next step/i })).not.toBeInTheDocument();

    await pickAndCheck(user, CHAIN_Q, CHAIN_Q.answerIndex);
    expect(screen.getByText(/right\./i)).toBeInTheDocument();
    // Correct keeps today's full display: whole chain out, no reveal control.
    expect(screen.getByText(/1191\.3/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next step/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/work it forward/i)).not.toBeInTheDocument();
  });

  it('mastery-check MISS: the reveal runs there too', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ masteryQuestionIds: [CHAIN_Q.id, q1.id] }));
    await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
    await pickAndCheck(user, CHAIN_Q, wrongIndex(CHAIN_Q));

    expect(screen.getByText(/not quite — here's the trap\./i)).toBeInTheDocument();
    expect(screen.queryByText(/10\.833/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next step/i }));
    expect(screen.getByText(/2\.5\/0\.4/)).toBeInTheDocument();
  });
});
