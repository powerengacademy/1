import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES, toPublicQuestions } from '@/modules/practice';
import type { ExamConfig } from '@/contracts';
import { ExamRunner } from '../exam-runner';

// ReportProblem (rendered in the post-submit answer review) pulls in a 'use server'
// feedback action via next/headers; stub it so the runner stays jsdom-renderable.
vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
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
