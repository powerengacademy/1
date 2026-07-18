import * as React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SAMPLE_QUESTIONS } from '@/modules/practice';
import { LessonRunner } from '../lesson-runner';
import type { LessonFlow, LessonStep } from '../../lesson-flow';

// Resume acknowledgment (live audit 2026-07-17): reopening a lesson with saved
// mid-flow progress mounts DIRECTLY at the saved position (orient is skipped),
// which used to teleport the learner into a mid-lesson step with zero cue. The
// runner now shows a quiet, dismissible strip on the resumed step — and only
// there: fresh starts, first-step saves, and deliberate jumpToPhase shortcuts
// never see it.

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
const byId = { [q1.id]: q1, [q2.id]: q2 };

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

function savePosition(position: Record<string, unknown>) {
  window.sessionStorage.setItem(
    'lesson-phase-obj-1',
    JSON.stringify({
      phase: 'teach', stepIndex: 0, practiceIndex: 0, masteryIndex: 0,
      masteryCorrect: 0, lessonCorrect: 0, lessonAnswered: 0, lessonId: null,
      ...position,
    }),
  );
}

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

const TWO_BEATS = flow({
  steps: [teach('t0', 'Beat A', 'A content.'), teach('t1', 'Beat B', 'B content.')],
  masteryQuestionIds: [q1.id, q2.id],
});

beforeEach(() => {
  window.sessionStorage.clear();
});

describe('LessonRunner — resume cue (live audit: resuming teleported mid-lesson with zero acknowledgment)', () => {
  it('a saved teach position past the first step shows the strip with that step heading, on the resumed step', () => {
    savePosition({ phase: 'teach', stepIndex: 1 });
    renderRunner(TWO_BEATS);

    // Resumed straight onto Beat B (orient skipped) — with the cue.
    expect(screen.getByText('B content.')).toBeInTheDocument();
    const strip = screen.getByText(/resuming where you left off/i);
    expect(strip).toHaveTextContent('Beat B');
  });

  it('the strip is dismissible', async () => {
    const user = userEvent.setup();
    savePosition({ phase: 'teach', stepIndex: 1 });
    renderRunner(TWO_BEATS);

    await user.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(screen.queryByText(/resuming where you left off/i)).not.toBeInTheDocument();
  });

  it('moving off the resumed step clears the strip (it never mislabels a later step)', async () => {
    const user = userEvent.setup();
    savePosition({ phase: 'teach', stepIndex: 1 });
    renderRunner(TWO_BEATS);
    expect(screen.getByText(/resuming where you left off/i)).toBeInTheDocument();

    // Advancing off the last teach beat enters the mastery gate.
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.queryByText(/resuming where you left off/i)).not.toBeInTheDocument();
  });

  it('a mastery-phase save is cued with the phase name', () => {
    savePosition({ phase: 'mastery', masteryIndex: 0 });
    renderRunner(flow({ masteryQuestionIds: [q1.id, q2.id] }));

    expect(screen.getByText(/how sure\?/i)).toBeInTheDocument(); // mastery phase
    expect(screen.getByText(/resuming where you left off/i)).toHaveTextContent('Mastery check');
  });

  it('a practice-phase save is cued with the phase name', () => {
    savePosition({ phase: 'practice', practiceIndex: 0 });
    renderRunner(flow({ practiceQuestionIds: [q2.id], masteryQuestionIds: [q1.id] }));

    expect(screen.getByText(/resuming where you left off/i)).toHaveTextContent('Guided practice');
  });

  it('a fresh start shows the orient card and NO strip', () => {
    renderRunner(TWO_BEATS);
    expect(screen.getByRole('button', { name: /let.*get into it/i })).toBeInTheDocument();
    expect(screen.queryByText(/resuming where you left off/i)).not.toBeInTheDocument();
  });

  it('a save still on the FIRST teach step is not worth cueing', () => {
    savePosition({ phase: 'teach', stepIndex: 0 });
    renderRunner(TWO_BEATS);
    expect(screen.getByText('A content.')).toBeInTheDocument();
    expect(screen.queryByText(/resuming where you left off/i)).not.toBeInTheDocument();
  });

  it('a deliberate jumpToPhase shortcut (Read view "Prove it") is NOT a resume — no strip', () => {
    renderRunner(
      flow({ practiceQuestionIds: [q2.id], masteryQuestionIds: [q1.id] }),
      { jumpToPhase: 'practice' },
    );
    // Lands on guided practice via the jump, with no resume claim.
    expect(screen.getByText(/guided practice/i)).toBeInTheDocument();
    expect(screen.queryByText(/resuming where you left off/i)).not.toBeInTheDocument();
  });
});
