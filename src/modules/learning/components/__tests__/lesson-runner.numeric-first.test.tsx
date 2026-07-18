import * as React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SAMPLE_QUESTIONS } from '@/modules/practice';
import type { Question } from '@/contracts';
import { optionDisplayOrder } from '@/lib/option-order';
import { recordPracticeAnswer } from '@/modules/practice/persistence';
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

/** A calculation question: all four options are numeric quantities. */
const NUMERIC_Q: Question = {
  ...SAMPLE_QUESTIONS[0]!,
  id: '00000000-0000-4000-8000-0000000000ee',
  stem: 'A 100 kg mass is raised 10 m. Taking g = 9.81 m/s², the potential energy gained is:',
  options: ['981 J', '9 810 J', '98 100 J', '9.81 J'],
  answerIndex: 1,
  explanation: 'PE = mgh = 100 × 9.81 × 10 = 9810 J.',
};
const q1 = SAMPLE_QUESTIONS[1]!; // prose options
const q2 = SAMPLE_QUESTIONS[2]!; // prose options
const byId = { [NUMERIC_Q.id]: NUMERIC_Q, [q1.id]: q1, [q2.id]: q2 };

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

/** Orient → guided practice (flows here have no teach steps). */
async function startLesson(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /let.*get into it/i }));
}

/** The radio button for the option at ORIGINAL index (display order is shuffled per id). */
function radioForOriginalIndex(question: Question, originalIndex: number) {
  const order = optionDisplayOrder(question.id, question.options.length);
  return screen.getAllByRole('radio')[order.indexOf(originalIndex)]!;
}

const NUMERIC_FLOW = () =>
  flow({ practiceQuestionIds: [NUMERIC_Q.id], masteryQuestionIds: [q1.id, q2.id] });

beforeEach(() => {
  // The runner persists its phase to sessionStorage; tests that stop mid-lesson
  // must not leak a resume position into the next render.
  window.sessionStorage.clear();
  vi.mocked(recordPracticeAnswer).mockClear();
});

describe('LessonRunner numeric-first guided practice (produce the number before the options)', () => {
  it('a numeric question shows the work-it-out stage: input only, no options, no scaffolds yet', async () => {
    const user = userEvent.setup();
    renderRunner(NUMERIC_FLOW());
    await startLesson(user);

    expect(screen.getByText('Work it out first — what do you get?')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /just show me the options/i })).toBeInTheDocument();
    // Options and the answer scaffolds wait until the number is locked in.
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /check answer/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /show worked solution/i })).not.toBeInTheDocument();
    // No nagging — but a blank lock-in is inert.
    expect(screen.getByRole('button', { name: /lock it in/i })).toBeDisabled();
  });

  it('lock-in with a matching value pre-selects that option; Check answer grades it unassisted', async () => {
    const user = userEvent.setup();
    renderRunner(NUMERIC_FLOW());
    await startLesson(user);

    await user.type(screen.getByRole('textbox'), '9 810');
    await user.click(screen.getByRole('button', { name: /lock it in/i }));

    // Options revealed, the matched option (original index 1) pre-selected.
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(radioForOriginalIndex(NUMERIC_Q, 1)).toHaveAttribute('aria-checked', 'true');
    // The learner's value is echoed above the options.
    expect(screen.getByRole('status').textContent).toContain('9 810');
    expect(screen.getByRole('status').textContent).toMatch(/selected below/i);
    // The scaffolds are back once the options are on screen.
    expect(screen.getByRole('button', { name: /show worked solution/i })).toBeInTheDocument();

    // The learner still presses Check answer — grading stays selectedIndex-based.
    await user.click(screen.getByRole('button', { name: /check answer/i }));
    expect(screen.getByText(/right\./i)).toBeInTheDocument();
    expect(recordPracticeAnswer).toHaveBeenCalledWith(
      expect.objectContaining({ selectedIndex: 1, isCorrect: true, assisted: false }),
    );
  });

  it('Enter locks the number in (form submit, no extra click)', async () => {
    const user = userEvent.setup();
    renderRunner(NUMERIC_FLOW());
    await startLesson(user);

    await user.type(screen.getByRole('textbox'), '9810{enter}');

    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(radioForOriginalIndex(NUMERIC_Q, 1)).toHaveAttribute('aria-checked', 'true');
  });

  it('a value matching no option reveals unselected options with the quiet no-match line', async () => {
    const user = userEvent.setup();
    renderRunner(NUMERIC_FLOW());
    await startLesson(user);

    await user.type(screen.getByRole('textbox'), '1234');
    await user.click(screen.getByRole('button', { name: /lock it in/i }));

    expect(screen.getAllByRole('radio')).toHaveLength(4);
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toHaveAttribute('aria-checked', 'false');
    }
    expect(screen.getByRole('status').textContent).toMatch(/none of the options match/i);
    expect(screen.getByRole('status').textContent).toContain('1234');
    // Nothing pre-selected → Check answer stays gated on a manual pick.
    expect(screen.getByRole('button', { name: /check answer/i })).toBeDisabled();
  });

  it('unparseable input just reveals the options — no match line, no validation nagging', async () => {
    const user = userEvent.setup();
    renderRunner(NUMERIC_FLOW());
    await startLesson(user);

    await user.type(screen.getByRole('textbox'), 'dunno');
    await user.click(screen.getByRole('button', { name: /lock it in/i }));

    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.queryByText(/none of the options match/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('the escape hatch shows the options and does NOT set assisted (declining is not a scaffold)', async () => {
    const user = userEvent.setup();
    renderRunner(NUMERIC_FLOW());
    await startLesson(user);

    await user.click(screen.getByRole('button', { name: /just show me the options/i }));

    // Options out, nothing selected, no echo of any value.
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await user.click(radioForOriginalIndex(NUMERIC_Q, NUMERIC_Q.answerIndex));
    await user.click(screen.getByRole('button', { name: /check answer/i }));
    expect(recordPracticeAnswer).toHaveBeenCalledWith(
      expect.objectContaining({ selectedIndex: NUMERIC_Q.answerIndex, isCorrect: true, assisted: false }),
    );
  });

  it('a matched pre-selection is still just a selection — the learner can switch before checking', async () => {
    const user = userEvent.setup();
    renderRunner(NUMERIC_FLOW());
    await startLesson(user);

    await user.type(screen.getByRole('textbox'), '981');
    await user.click(screen.getByRole('button', { name: /lock it in/i }));
    expect(radioForOriginalIndex(NUMERIC_Q, 0)).toHaveAttribute('aria-checked', 'true');

    // Rethink: switch to the right answer by hand.
    await user.click(radioForOriginalIndex(NUMERIC_Q, 1));
    await user.click(screen.getByRole('button', { name: /check answer/i }));
    expect(recordPracticeAnswer).toHaveBeenCalledWith(
      expect.objectContaining({ selectedIndex: 1, isCorrect: true }),
    );
  });

  it('non-numeric questions are unchanged — options render immediately, no stage', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ practiceQuestionIds: [q2.id], masteryQuestionIds: [q1.id] }));
    await startLesson(user);

    expect(screen.getAllByRole('radio')).toHaveLength(q2.options.length);
    expect(screen.queryByText(/work it out first/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /lock it in/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('numeric questions OUTSIDE guided practice (mastery check) get no stage — exam-like MCQ stays', async () => {
    const user = userEvent.setup();
    renderRunner(flow({ masteryQuestionIds: [NUMERIC_Q.id, q1.id] }));
    await startLesson(user);

    expect(screen.getByText(/mastery check — no hints this time/i)).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.queryByText(/work it out first/i)).not.toBeInTheDocument();
  });
});
