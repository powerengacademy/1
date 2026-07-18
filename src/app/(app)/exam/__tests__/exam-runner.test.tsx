import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES, toPublicQuestions } from '@/modules/practice';
import type { ExamConfig, ExamResult } from '@/contracts';
import { ExamResults, ExamRunner } from '../exam-runner';

// ReportProblem (rendered in the post-submit answer review) pulls in a 'use server'
// feedback action via next/headers; stub it so the runner stays jsdom-renderable.
vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));

// Silence the intentional client_error fan-out in the failure-path tests.
vi.mock('@/lib/monitoring/report', () => ({
  reportError: vi.fn(),
}));

const config: ExamConfig = {
  courseId: SAMPLE_QUESTIONS[0]!.courseId,
  paperId: null,
  questionCount: SAMPLE_QUESTIONS.length,
  durationSeconds: 600,
  passMark: 0.65,
};

describe('ExamRunner interaction', () => {
  it('selects an option (with visible state) and navigates between questions', async () => {
    const user = userEvent.setup();
    render(
      <ExamRunner
        questions={toPublicQuestions(SAMPLE_QUESTIONS)}
        config={config}
        examAttemptId="test-attempt"
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
      />,
    );

    // Click through the pre-start screen first (spec 8.1).
    await user.click(screen.getByRole('button', { name: /start the.*clock/i }));

    const options = screen.getAllByRole('radio');
    await user.click(options[0]!);
    expect(options[0]!).toHaveAttribute('aria-checked', 'true');
    expect(options[0]!).toHaveAttribute('data-state', 'selected');

    // Jump to question 2 via the navigator, then select on the new question.
    await user.click(screen.getByRole('button', { name: /question 2, /i }));
    const optionsQ2 = screen.getAllByRole('radio');
    await user.click(optionsQ2[1]!);
    expect(optionsQ2[1]!).toHaveAttribute('data-state', 'selected');
  });
});

/** Matches sessionStorage KEY in ../exam-resume (the resume snapshot). */
const SNAPSHOT_KEY = 'pep:exam:standalone:v1';

function jsonOk(data: unknown): Response {
  return { ok: true, status: 200, json: async () => data } as unknown as Response;
}

describe('ExamRunner grade failure (audit: silent submit failure)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it(
    'silently retries once, then blocks with a retry dialog that resubmits the SAME attempt id ' +
      'and never clears the on-device snapshot until grading succeeds',
    async () => {
      const gradeBodies: string[] = [];
      const gradeSuccess = {
        result: {
          examAttemptId: 'test-attempt',
          total: SAMPLE_QUESTIONS.length,
          correct: 0,
          score: 0,
          passMark: 0.65,
          passed: false,
          durationSeconds: 5,
          breakdown: [],
        },
        answerKey: {},
        explanations: {},
      };
      // Grade calls 1 + 2 die like a flaky mobile network; call 3 succeeds.
      const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/api/practice/exam/grade')) {
          gradeBodies.push(String(init?.body));
          if (gradeBodies.length <= 2) throw new TypeError('Failed to fetch');
          return jsonOk(gradeSuccess);
        }
        return jsonOk({}); // analytics beacons etc.
      });
      vi.stubGlobal('fetch', fetchMock);

      const user = userEvent.setup();
      render(
        <ExamRunner
          questions={toPublicQuestions(SAMPLE_QUESTIONS)}
          config={config}
          examAttemptId="test-attempt"
          topicTitles={SAMPLE_TOPIC_TITLES}
          isSample
          gradeRetryDelayMs={10}
        />,
      );

      await user.click(screen.getByRole('button', { name: /start the.*clock/i }));
      // Answer question 1 only, then submit past the blank warning.
      await user.click(screen.getAllByRole('radio')[0]!);
      await user.click(screen.getByRole('button', { name: /^submit exam$/i }));
      await user.click(screen.getByRole('button', { name: /submit anyway/i }));

      // Both tries failed → the BLOCKING dialog (not a silent client_error).
      expect(
        await screen.findByRole('dialog', { name: /couldn.t reach the grader/i }),
      ).toBeInTheDocument();
      // Exactly ONE silent auto-retry before surfacing — no runaway loop.
      expect(gradeBodies).toHaveLength(2);
      // The retry resubmitted the IDENTICAL payload (same attempt id, same answers).
      expect(gradeBodies[1]).toBe(gradeBodies[0]);
      expect(
        (JSON.parse(gradeBodies[0]!) as { submission: { examAttemptId: string } }).submission
          .examAttemptId,
      ).toBe('test-attempt');

      // The resume snapshot survives a failed grade — answers safe on device.
      const snap = JSON.parse(window.sessionStorage.getItem(SNAPSHOT_KEY) ?? 'null') as {
        attemptId: string;
        answers: Record<string, number>;
      } | null;
      expect(snap).not.toBeNull();
      expect(snap!.attemptId).toBe('test-attempt');
      expect(Object.keys(snap!.answers)).toHaveLength(1);

      // Retry from the dialog → same attempt id again → graded results render.
      await user.click(screen.getByRole('button', { name: /try again/i }));
      expect(await screen.findByText(/graded result/i)).toBeInTheDocument();
      expect(gradeBodies).toHaveLength(3);
      expect(
        (JSON.parse(gradeBodies[2]!) as { submission: { examAttemptId: string } }).submission
          .examAttemptId,
      ).toBe('test-attempt');
      // Only a SUCCESSFUL grade clears the snapshot.
      expect(window.sessionStorage.getItem(SNAPSHOT_KEY)).toBeNull();
    },
  );

  it('dismissing the failure dialog returns to the paper with every answer intact', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/api/practice/exam/grade')) {
        throw new TypeError('Failed to fetch');
      }
      return jsonOk({});
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(
      <ExamRunner
        questions={toPublicQuestions(SAMPLE_QUESTIONS)}
        config={config}
        examAttemptId="test-attempt"
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
        gradeRetryDelayMs={0}
      />,
    );

    await user.click(screen.getByRole('button', { name: /start the.*clock/i }));
    await user.click(screen.getAllByRole('radio')[0]!);
    await user.click(screen.getByRole('button', { name: /^submit exam$/i }));
    await user.click(screen.getByRole('button', { name: /submit anyway/i }));

    expect(
      await screen.findByRole('dialog', { name: /couldn.t reach the grader/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /back to the paper/i }));

    // Still on the live exam (question 1), selection preserved, inline record shown.
    expect(screen.getAllByRole('radio')[0]!).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(/your answers are safe on this device/i);
  });
});

// ---------------------------------------------------------------------------
// ExamResults: the exam → practice drill handoff + the honest SRS line
// ---------------------------------------------------------------------------

/** A graded-result fixture around a per-objective breakdown. */
function resultWith(breakdown: ExamResult['breakdown']): ExamResult {
  const total = breakdown.reduce((s, b) => s + b.total, 0);
  const correct = breakdown.reduce((s, b) => s + b.correct, 0);
  return {
    examAttemptId: 'attempt-1',
    total,
    correct,
    score: total > 0 ? correct / total : 0,
    passMark: 0.65,
    passed: total > 0 && correct / total >= 0.65,
    durationSeconds: 1800,
    breakdown,
  };
}

function renderResults(props: Partial<ComponentProps<typeof ExamResults>> = {}) {
  return render(
    <ExamResults
      result={resultWith([])}
      questions={[]}
      answers={{}}
      answerKey={{}}
      explanations={{}}
      topicTitles={{}}
      examAttemptId="attempt-1"
      {...props}
    />,
  );
}

describe('ExamResults drill handoff (audit: diagnoses beautifully then dead-ends)', () => {
  it('links the worst below-65 objectives as one multi-topic set, skipping 1-question noise', () => {
    renderResults({
      result: resultWith([
        { topicId: 'tC', title: 'Draft', total: 2, correct: 1, score: 0.5 },
        { topicId: 'tA', title: 'Boiler fittings', total: 4, correct: 1, score: 0.25 },
        { topicId: 'tD', title: 'Noise', total: 1, correct: 0, score: 0 }, // 1 question — noise
        { topicId: 'tB', title: 'Feedwater', total: 3, correct: 1, score: 1 / 3 },
        { topicId: 'tE', title: 'Combustion', total: 5, correct: 5, score: 1 },
      ]),
    });

    const drill = screen.getByRole('link', { name: /drill my weakest from this sitting/i });
    expect(drill).toHaveAttribute('href', '/practice?topics=tA,tB,tC');
    // The sub-line names the picked objectives and the set contract.
    expect(screen.getByText('Boiler fittings · Feedwater · Draft — 12 questions')).toBeInTheDocument();
    // The old single-topic CTA yields to the multi-topic set (one primary action).
    expect(
      screen.queryByRole('link', { name: /turn this into your next session/i }),
    ).not.toBeInTheDocument();
  });

  it('a clean pass still offers the lowest 3 objectives (sharpen the weakest edge)', () => {
    renderResults({
      result: resultWith([
        { topicId: 'tI', title: 'Draft', total: 10, correct: 9, score: 0.9 },
        { topicId: 'tG', title: 'Pumps', total: 10, correct: 7, score: 0.7 },
        { topicId: 'tJ', title: 'Codes', total: 10, correct: 10, score: 1 },
        { topicId: 'tH', title: 'Water treatment', total: 10, correct: 8, score: 0.8 },
      ]),
    });
    expect(screen.getByRole('link', { name: /drill my weakest from this sitting/i })).toHaveAttribute(
      'href',
      '/practice?topics=tG,tH,tI',
    );
    expect(screen.getByText('Pumps · Water treatment · Draft — 12 questions')).toBeInTheDocument();
  });

  it('nothing diagnosable (<2 questions everywhere) → falls back to the single-topic CTA', () => {
    renderResults({
      result: resultWith([
        { topicId: 'tA', title: 'Boiler fittings', total: 1, correct: 0, score: 0 },
        { topicId: 'tB', title: 'Feedwater', total: 1, correct: 1, score: 1 },
      ]),
    });
    expect(
      screen.queryByRole('link', { name: /drill my weakest from this sitting/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /turn this into your next session/i }),
    ).toHaveAttribute('href', '/practice?topic=tA');
  });
});

describe('ExamResults SRS truth line (exam-fold already queues answered misses)', () => {
  // Three sample questions: q0 answered WRONG, q1 answered right, q2 left BLANK.
  const qs = toPublicQuestions(SAMPLE_QUESTIONS.slice(0, 3));
  const answerKey = Object.fromEntries(
    SAMPLE_QUESTIONS.slice(0, 3).map((q) => [q.id, q.answerIndex]),
  );
  const answers = {
    [qs[0]!.id]: (answerKey[qs[0]!.id]! + 1) % qs[0]!.options.length,
    [qs[1]!.id]: answerKey[qs[1]!.id]!,
  };
  const props = { questions: qs, answers, answerKey, topicTitles: SAMPLE_TOPIC_TITLES };

  it('live verdict: counts only ANSWERED misses (blanks are never queued)', () => {
    renderResults(props);
    // 2 wrong on the paper (1 answered miss + 1 blank) — but only the answered
    // miss entered the review queue, and the line says exactly that.
    expect(
      screen.getByText("Your 1 miss is already queued for tomorrow's review."),
    ).toBeInTheDocument();
  });

  it('replay (past sitting) speaks in the past tense', () => {
    renderResults({ ...props, sittingLabel: 'Past sitting · Jul 12, 2026' });
    expect(
      screen.getByText('Your 1 miss was queued for spaced review after this sitting.'),
    ).toBeInTheDocument();
  });

  it('sample sittings persist nothing — the line must not claim they queued', () => {
    renderResults({ ...props, missesQueued: false });
    expect(screen.queryByText(/queued for/i)).not.toBeInTheDocument();
  });
});
