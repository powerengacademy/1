import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES } from '@/modules/practice';
import { ReviewRunner, type ReviewCard } from '../review-runner';

// Mock the 'use server' persistence action (it imports next/headers); the sample
// review queue is a no-op for persistence regardless.
vi.mock('@/modules/practice/persistence', () => ({
  recordReview: vi.fn(async () => ({ ok: true })),
}));

// ReportProblem (per-card flag control) pulls in a 'use server' feedback action via
// next/headers; stub it so the review session stays focused + jsdom-renderable.
vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));

const cards: ReviewCard[] = SAMPLE_QUESTIONS.slice(0, 2).map((q, i) => ({
  cardId: `card-${i}`,
  question: q,
  ease: 2.5,
  intervalDays: 1,
  reps: 1,
  lapses: 0,
}));

describe('ReviewRunner interaction', () => {
  it('requires a selection to reveal, then advances on a rating', async () => {
    const user = userEvent.setup();
    render(<ReviewRunner cards={cards} topicTitles={SAMPLE_TOPIC_TITLES} isSample />);

    const showAnswer = screen.getByRole('button', { name: /show answer/i });
    expect(showAnswer).toBeDisabled();

    const options = screen.getAllByRole('radio');
    await user.click(options[0]!);
    expect(options[0]!).toHaveAttribute('data-state', 'selected');
    expect(showAnswer).toBeEnabled();

    await user.click(showAnswer);
    expect(screen.getByText(/^(correct|not quite)\.$/i)).toBeInTheDocument();

    // Self-rate -> advance to the second card.
    await user.click(screen.getByRole('button', { name: /^good$/i }));
    expect(screen.getByText('2/2')).toBeInTheDocument();
  });
});
