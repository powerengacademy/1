import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES, toPublicQuestions } from '@/modules/practice';
import type { ExamConfig } from '@/contracts';
import { ExamRunner } from '../exam-runner';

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
