import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { SAMPLE_QUESTIONS, toPublicQuestions } from '@/modules/practice';
import { LearningExamRunner } from '../exam-runner';
import { learningExamKey } from '../learning-exam-resume';

// ReportProblem pulls in a 'use server' feedback action via next/headers; stub it
// so the runner stays jsdom-renderable (same shim as the standalone runner tests).
vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));

// Silence the intentional client_error fan-out in the failure-path tests.
vi.mock('@/lib/monitoring/report', () => ({
  reportError: vi.fn(),
}));

const ASSEMBLE_URL = '/api/test/assemble';
const GRADE_URL = '/api/test/grade';
const ASSEMBLE_BODY = { paperId: 'p1' };
const ATTEMPT_ID = 'mock-attempt-1';

const questions = toPublicQuestions(SAMPLE_QUESTIONS.slice(0, 2));

const assembleResponse = {
  examAttemptId: ATTEMPT_ID,
  config: {
    courseId: 'c1',
    paperId: null,
    questionCount: questions.length,
    durationSeconds: 600,
    passMark: 0.65,
  },
  questions,
};

const gradeSuccess = {
  result: {
    score: 1,
    passed: true,
    total: questions.length,
    correct: questions.length,
    passMark: 0.65,
    breakdown: [],
  },
  answerKey: {},
  explanations: {},
};

function jsonOk(data: unknown): Response {
  return { ok: true, status: 200, json: async () => data } as unknown as Response;
}

describe('LearningExamRunner grade failure (audit: silent submit failure)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it(
    'silently retries once, then blocks with a retry dialog that resubmits the SAME attempt id ' +
      'and never clears the on-device snapshot until grading succeeds',
    async () => {
      const gradeBodies: string[] = [];
      // Grade calls 1 + 2 die like a flaky mobile network; call 3 succeeds.
      const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === ASSEMBLE_URL) return jsonOk(assembleResponse);
        if (url === GRADE_URL) {
          gradeBodies.push(String(init?.body));
          if (gradeBodies.length <= 2) throw new TypeError('Failed to fetch');
          return jsonOk(gradeSuccess);
        }
        return jsonOk({});
      });
      vi.stubGlobal('fetch', fetchMock);

      const user = userEvent.setup();
      render(
        <LearningExamRunner
          title="Paper 1 mock"
          assembleUrl={ASSEMBLE_URL}
          assembleBody={ASSEMBLE_BODY}
          gradeUrl={GRADE_URL}
          gradeExtra={{ mode: 'mock' }}
          gradeRetryDelayMs={10}
        />,
      );

      // Assemble → pre-start → start the clock.
      await user.click(await screen.findByRole('button', { name: /start the clock/i }));

      // Answer both questions, then submit (no blanks → straight to grading).
      await user.click(screen.getAllByRole('radio')[0]!);
      await user.click(screen.getByRole('button', { name: /next/i }));
      await user.click(screen.getAllByRole('radio')[0]!);
      await user.click(screen.getByRole('button', { name: /^submit exam$/i }));

      // Both tries failed → the BLOCKING dialog (not a near-invisible note).
      expect(
        await screen.findByRole('dialog', { name: /couldn.t reach the grader/i }),
      ).toBeInTheDocument();
      // Exactly ONE silent auto-retry before surfacing — no runaway loop.
      expect(gradeBodies).toHaveLength(2);
      // The retry resubmitted the IDENTICAL payload (same attempt id, same answers).
      expect(gradeBodies[1]).toBe(gradeBodies[0]);
      const firstBody = JSON.parse(gradeBodies[0]!) as {
        examAttemptId: string;
        submission: { examAttemptId: string };
      };
      expect(firstBody.examAttemptId).toBe(ATTEMPT_ID);
      expect(firstBody.submission.examAttemptId).toBe(ATTEMPT_ID);

      // The resume snapshot survives a failed grade — answers safe on device.
      const key = learningExamKey(ASSEMBLE_URL, ASSEMBLE_BODY);
      const snap = JSON.parse(window.sessionStorage.getItem(key) ?? 'null') as {
        examAttemptId: string;
        answers: Record<string, number>;
      } | null;
      expect(snap).not.toBeNull();
      expect(snap!.examAttemptId).toBe(ATTEMPT_ID);
      expect(Object.keys(snap!.answers)).toHaveLength(2);

      // Retry from the dialog → same attempt id again → graded result renders.
      await user.click(screen.getByRole('button', { name: /try again/i }));
      expect(await screen.findByText(/paper 1 mock — result/i)).toBeInTheDocument();
      expect(gradeBodies).toHaveLength(3);
      expect(
        (JSON.parse(gradeBodies[2]!) as { examAttemptId: string }).examAttemptId,
      ).toBe(ATTEMPT_ID);
      // Only a SUCCESSFUL grade clears the snapshot.
      expect(window.sessionStorage.getItem(key)).toBeNull();
    },
  );

  it('dismissing the failure dialog returns to the paper with every answer intact', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === ASSEMBLE_URL) return jsonOk(assembleResponse);
      if (url === GRADE_URL) throw new TypeError('Failed to fetch');
      return jsonOk({});
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(
      <LearningExamRunner
        title="Paper 1 mock"
        assembleUrl={ASSEMBLE_URL}
        assembleBody={ASSEMBLE_BODY}
        gradeUrl={GRADE_URL}
        gradeExtra={{ mode: 'mock' }}
        gradeRetryDelayMs={0}
      />,
    );

    await user.click(await screen.findByRole('button', { name: /start the clock/i }));
    await user.click(screen.getAllByRole('radio')[0]!);
    await user.click(screen.getByRole('button', { name: /next/i }));
    await user.click(screen.getAllByRole('radio')[1]!);
    await user.click(screen.getByRole('button', { name: /^submit exam$/i }));

    expect(
      await screen.findByRole('dialog', { name: /couldn.t reach the grader/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /back to the paper/i }));

    // Still on the live exam (question 2), selection preserved, inline record shown.
    expect(screen.getAllByRole('radio')[1]!).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(/your answers are safe on this device/i);
  });
});
