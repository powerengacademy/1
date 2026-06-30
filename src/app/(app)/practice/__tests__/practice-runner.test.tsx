import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES } from '@/modules/practice';
import { PracticeRunner } from '../practice-runner';

// The runner persists via a 'use server' action that pulls in next/headers; mock
// it so the interaction tests stay in jsdom (isSample runs are no-ops anyway).
vi.mock('@/modules/practice/persistence', () => ({
  recordPracticeAnswer: vi.fn(async () => ({ ok: true })),
  // The runner now grades server-side via checkPracticeAnswer (the client never holds the
  // answer key); return a graded result so the reveal can render.
  checkPracticeAnswer: vi.fn(async () => ({
    ok: true,
    correct: true,
    answerIndex: 0,
    explanation: 'Sample explanation.',
    masteryScore: 30,
  })),
}));

// ReportProblem pulls in a 'use server' feedback action (next/headers); stub it to
// a trivial control so the runner tests stay focused on the practice loop.
vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));

describe('PracticeRunner interaction', () => {
  it('selects an option, checks it, and does NOT swap the question on submit', async () => {
    const user = userEvent.setup();
    render(
      <PracticeRunner
        questions={SAMPLE_QUESTIONS}
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
      />,
    );

    const stem = screen.getByRole('heading', { level: 2 }).textContent;
    const check = screen.getByRole('button', { name: /check answer/i });
    expect(check).toBeDisabled();

    // Click an option -> it must show a visible selected state and enable Check.
    const options = screen.getAllByRole('radio');
    await user.click(options[0]!);
    expect(options[0]!).toHaveAttribute('data-state', 'selected');
    expect(check).toBeEnabled();

    // Submitting grades server-side (async) — the question must stay the same (regression).
    await user.click(check);
    expect(await screen.findByText(/^(correct|not quite)\.$/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(stem);
    // After reveal the options are locked.
    expect(screen.getAllByRole('radio')[0]!).toBeDisabled();

    // Advancing resets to a fresh, answerable question.
    await user.click(screen.getByRole('button', { name: /next question/i }));
    expect(screen.getAllByRole('radio')[0]!).not.toBeDisabled();
    expect(screen.getByRole('button', { name: /check answer/i })).toBeDisabled();
  });
});
