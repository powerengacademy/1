import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES } from '@/modules/practice';
import { PracticeRunner } from '../practice-runner';

vi.mock('@/modules/practice/persistence', () => ({
  recordPracticeAnswer: vi.fn(async () => ({ ok: true })),
}));

// ReportProblem pulls in a 'use server' feedback action (next/headers); stub it.
vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));

describe('PracticeRunner mastery hydration', () => {
  it('starts the gauge at the persisted mastery, not a reset to 25', () => {
    render(
      <PracticeRunner questions={SAMPLE_QUESTIONS} topicTitles={SAMPLE_TOPIC_TITLES} isSample initialMastery={72} />,
    );
    expect(screen.getAllByRole('meter')[0]).toHaveAttribute('aria-valuenow', '72');
  });
  it('falls back to the default when there is no persisted mastery', () => {
    render(<PracticeRunner questions={SAMPLE_QUESTIONS} topicTitles={SAMPLE_TOPIC_TITLES} isSample />);
    expect(screen.getAllByRole('meter')[0]).toHaveAttribute('aria-valuenow', '25');
  });
});
