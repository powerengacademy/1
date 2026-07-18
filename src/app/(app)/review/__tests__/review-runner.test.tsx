import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES } from '@/modules/practice';
import { recordReview } from '@/modules/practice/persistence';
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

/** Click the option whose text IS/ISN'T the correct answer (display order is shuffled). */
async function answer(user: ReturnType<typeof userEvent.setup>, card: ReviewCard, correct: boolean) {
  const q = card.question;
  const correctText = q.options[q.answerIndex]!;
  const options = screen.getAllByRole('radio');
  const target = options.find((o) =>
    correct ? o.textContent?.includes(correctText) : !o.textContent?.includes(correctText),
  )!;
  await user.click(target);
  await user.click(screen.getByRole('button', { name: /show answer/i }));
}

beforeEach(() => {
  vi.mocked(recordReview).mockClear();
});

describe('ReviewRunner interaction', () => {
  it('requires a selection to reveal, then advances on a rating (correct = all four grades)', async () => {
    const user = userEvent.setup();
    render(<ReviewRunner sets={[cards]} topicTitles={SAMPLE_TOPIC_TITLES} isSample />);

    const showAnswer = screen.getByRole('button', { name: /show answer/i });
    expect(showAnswer).toBeDisabled();

    await answer(user, cards[0]!, true);
    expect(screen.getByText(/^correct\.\s*$/i)).toBeInTheDocument();

    // A correct answer offers the full tier, Good/Easy included.
    expect(screen.getByRole('button', { name: /^good$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^easy$/i })).toBeInTheDocument();

    // Self-rate -> advance to the second card.
    await user.click(screen.getByRole('button', { name: /^good$/i }));
    expect(screen.getByText('2/2')).toBeInTheDocument();
    expect(vi.mocked(recordReview)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(recordReview).mock.calls[0]![0]).toMatchObject({ grade: 4 });
  });

  it('offers ONLY the lapse tier after a wrong answer (server-clamp mirror) and re-queues it', async () => {
    const user = userEvent.setup();
    render(<ReviewRunner sets={[cards]} topicTitles={SAMPLE_TOPIC_TITLES} isSample />);

    await answer(user, cards[0]!, false);
    expect(screen.getByText(/not quite\./i)).toBeInTheDocument();

    // Good/Easy would show schedules the server never writes for a wrong answer.
    expect(screen.queryByRole('button', { name: /^good$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^easy$/i })).not.toBeInTheDocument();
    // Honest intervals: both lapse grades come back tomorrow.
    expect(screen.getAllByText(/in 1 day/i).length).toBeGreaterThanOrEqual(2);

    // Rating Again (grade 1) persists once and re-queues the card at the END of
    // the set — but the SET COUNT stays stable at 2 (the re-serve tail announces
    // itself as the retrieval pass later; the set never silently "grows" to 3).
    await user.click(screen.getByRole('button', { name: /^again$/i }));
    expect(screen.getByText('2/2')).toBeInTheDocument();
    expect(screen.queryByText('2/3')).not.toBeInTheDocument();
    expect(vi.mocked(recordReview)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(recordReview).mock.calls[0]![0]).toMatchObject({ grade: 1 });
  });

  it('re-serves a lapsed card display-only (no second persist) until retrieved, then completes', async () => {
    const user = userEvent.setup();
    const single = [cards[0]!];
    render(<ReviewRunner sets={[single]} topicTitles={SAMPLE_TOPIC_TITLES} isSample />);

    // Miss the scheduled review -> lapse, rated Hard (grade 2).
    await answer(user, single[0]!, false);
    await user.click(screen.getByRole('button', { name: /^hard$/i }));
    expect(vi.mocked(recordReview)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(recordReview).mock.calls[0]![0]).toMatchObject({ grade: 2 });

    // The same card re-serves as pure retrieval practice: no rating buttons,
    // no second write — just Continue after the reveal. (findBy: AnimatePresence
    // mode="wait" mounts the re-serve only after the exit animation resolves.)
    await screen.findByRole('button', { name: /show answer/i });
    // Both the card badge AND the header counter announce the retrieval pass
    // (sr-only dt + dd + badge) — the counter never reads like the set grew
    // ("1/1" must not become "2/2").
    expect(screen.getAllByText(/retrieval pass/i).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('1 of 1')).toBeInTheDocument();
    expect(screen.queryByText('2/2')).not.toBeInTheDocument();
    await answer(user, single[0]!, true);
    expect(screen.queryByRole('button', { name: /^again$/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    expect(vi.mocked(recordReview)).toHaveBeenCalledTimes(1); // still one write

    // Session closed on a successful retrieval.
    expect(screen.getByText(/review complete/i)).toBeInTheDocument();
  });

  it('pauses at a set checkpoint with an honest stop, and Continue serves the next set', async () => {
    const user = userEvent.setup();
    render(
      <ReviewRunner sets={[[cards[0]!], [cards[1]!]]} topicTitles={SAMPLE_TOPIC_TITLES} isSample />,
    );

    // Entry headline frames the SET, not the whole backlog.
    expect(screen.getByText(/1 more behind them/i)).toBeInTheDocument();

    await answer(user, cards[0]!, true);
    await user.click(screen.getByRole('button', { name: /^good$/i }));

    // Between sets: "{n} re-secured — {remaining} left" + Continue / Done.
    expect(screen.getByText(/1 re-secured/i)).toBeInTheDocument();
    expect(screen.getByText(/queued for tomorrow/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^continue — next 1 card$/i }));
    expect(screen.getByText(cards[1]!.question.stem)).toBeInTheDocument();
  });

  it('Done at a checkpoint ends the session and reports the remainder as queued', async () => {
    const user = userEvent.setup();
    render(
      <ReviewRunner sets={[[cards[0]!], [cards[1]!]]} topicTitles={SAMPLE_TOPIC_TITLES} isSample />,
    );

    await answer(user, cards[0]!, true);
    await user.click(screen.getByRole('button', { name: /^good$/i }));
    await user.click(screen.getByRole('button', { name: /done for today/i }));

    expect(screen.getByText(/review complete/i)).toBeInTheDocument();
    expect(screen.getByText(/1 QUEUED/i)).toBeInTheDocument();
  });
});

describe('ReviewRunner due forecast', () => {
  it('shows the quiet forecast line under the briefing headline', () => {
    render(
      <ReviewRunner
        sets={[cards]}
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
        forecast={{ tomorrow: 3, laterThisWeek: 7 }}
      />,
    );
    expect(screen.getByText(/3 due tomorrow · 7 later this week/i)).toBeInTheDocument();
  });

  it('shows the forecast on the all-clear panel (0 due today, real tomorrow)', () => {
    render(
      <ReviewRunner
        sets={[]}
        topicTitles={{}}
        isSample={false}
        forecast={{ tomorrow: 2, laterThisWeek: 5 }}
      />,
    );
    expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
    expect(screen.getByText(/2 due tomorrow · 5 later this week/i)).toBeInTheDocument();
  });

  it('omits the line when the forecast is absent or all-zero (no wall of zeros)', () => {
    const { rerender } = render(
      <ReviewRunner sets={[cards]} topicTitles={SAMPLE_TOPIC_TITLES} isSample forecast={null} />,
    );
    expect(screen.queryByText(/due tomorrow/i)).not.toBeInTheDocument();
    rerender(
      <ReviewRunner
        sets={[cards]}
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
        forecast={{ tomorrow: 0, laterThisWeek: 0 }}
      />,
    );
    expect(screen.queryByText(/due tomorrow/i)).not.toBeInTheDocument();
  });
});

describe('ReviewRunner step-reveal worked solutions', () => {
  const CHAIN_EXPLANATION =
    'P2 = P1×(V1/V2)^n = 110×(2.5/0.4)^1.3 = 110×6.25^1.3 = 110×10.833 = 1191.3 kPa.';
  const chainCard: ReviewCard = {
    cardId: 'card-chain',
    question: { ...SAMPLE_QUESTIONS[0]!, explanation: CHAIN_EXPLANATION },
    ease: 2.5,
    intervalDays: 1,
    reps: 1,
    lapses: 0,
  };

  it('missed recall: the chain reveals step-by-step and never blocks rating', async () => {
    const user = userEvent.setup();
    render(<ReviewRunner sets={[[chainCard]]} topicTitles={SAMPLE_TOPIC_TITLES} isSample />);
    await answer(user, chainCard, false);
    expect(screen.getByText(/not quite\./i)).toBeInTheDocument();

    // Setup line only; the derivation waits behind "Next step →".
    expect(screen.queryByText(/10\.833/)).not.toBeInTheDocument();
    expect(screen.getByText('Work it forward — what comes next?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next step/i }));
    expect(screen.getByText(/2\.5\/0\.4/)).toBeInTheDocument();
    expect(screen.queryByText(/1191\.3/)).not.toBeInTheDocument();

    // The lapse-tier rating buttons stay available the whole time.
    expect(screen.getByRole('button', { name: /^again$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^hard$/i })).toBeInTheDocument();
  });

  it('correct recall keeps the full chain with no reveal control', async () => {
    const user = userEvent.setup();
    render(<ReviewRunner sets={[[chainCard]]} topicTitles={SAMPLE_TOPIC_TITLES} isSample />);
    await answer(user, chainCard, true);
    expect(screen.getByText(/^correct\.\s*$/i)).toBeInTheDocument();
    expect(screen.getByText(/1191\.3/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next step/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/work it forward/i)).not.toBeInTheDocument();
  });
});

describe('ReviewRunner interval previews', () => {
  /** A card at a given SM-2 state (question fixed to the first sample). */
  const cardAt = (state: { ease: number; intervalDays: number; reps: number; lapses: number }) => ({
    cardId: 'card-preview',
    question: SAMPLE_QUESTIONS[0]!,
    ...state,
  });

  it('new card (reps 0): true converged 1-day previews, tagged + captioned as intended', async () => {
    const user = userEvent.setup();
    const fresh = cardAt({ ease: 2.5, intervalDays: 0, reps: 0, lapses: 0 });
    render(<ReviewRunner sets={[[fresh]]} topicTitles={SAMPLE_TOPIC_TITLES} isSample />);

    // Tagged before the reveal so the identical ladder reads as designed.
    expect(screen.getByText(/new card/i)).toBeInTheDocument();

    await answer(user, fresh, true);
    // All four grades genuinely schedule ~1 day for a first pass (matches persistReview).
    expect(screen.getAllByText('→ in 1 day').length).toBe(4);
    // The convergence is explained, not left looking broken.
    expect(
      screen.getByText(/first pass — hard, good and easy all land in 1 day/i),
    ).toBeInTheDocument();
  });

  it('mature card: previews diverge per grade from the card state (Hard 14d · Good 15d · Easy 16d)', async () => {
    const user = userEvent.setup();
    const mature = cardAt({ ease: 2.5, intervalDays: 6, reps: 2, lapses: 0 });
    render(<ReviewRunner sets={[[mature]]} topicTitles={SAMPLE_TOPIC_TITLES} isSample />);

    expect(screen.queryByText(/new card/i)).not.toBeInTheDocument();

    await answer(user, mature, true);
    // SM-2 from {ease 2.5, interval 6, reps 2}: Hard -> 14d, Good -> 15d, Easy -> 16d, Again -> 1d.
    expect(screen.getByText(/in 14 days/i)).toBeInTheDocument();
    expect(screen.getByText(/in 15 days/i)).toBeInTheDocument();
    expect(screen.getByText(/in 16 days/i)).toBeInTheDocument();
    expect(screen.getByText(/in 1 day$/i)).toBeInTheDocument();
    // Divergent futures need no convergence caption.
    expect(screen.queryByText(/the gaps open from the next review/i)).not.toBeInTheDocument();
  });
});
