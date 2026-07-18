import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES } from '@/modules/practice';
import { checkPracticeAnswer } from '@/modules/practice/persistence';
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

/** Answer the current question (any option) and reveal the grade. */
async function answerOne(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getAllByRole('radio')[0]!);
  await user.click(screen.getByRole('button', { name: /check answer/i }));
  await screen.findByText(/^(correct|not quite)\.$/i);
}

describe('PracticeRunner session container', () => {
  it('plan mode: finishing the set shows the completion screen with Done + Keep drilling', async () => {
    const user = userEvent.setup();
    render(
      <PracticeRunner
        questions={SAMPLE_QUESTIONS}
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
        session={{ mode: 'plan', setSize: 2 }}
      />,
    );

    await answerOne(user);
    await user.click(screen.getByRole('button', { name: /next question/i }));
    await answerOne(user);

    // At the boundary the primary action becomes "Finish set" — never "Next question".
    expect(screen.queryByRole('button', { name: /next question/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /finish set/i }));

    // Completion screen: correct-of-answered, Done back to the plan, Keep drilling.
    expect(screen.getByRole('heading', { name: /set complete/i })).toBeInTheDocument();
    expect(screen.getByText(/2 of 2 right/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /done — back to your plan/i })).toHaveAttribute(
      'href',
      '/learn',
    );

    // "Keep drilling" opens an endless continuation with a fresh, answerable question.
    await user.click(screen.getByRole('button', { name: /keep drilling/i }));
    expect(screen.getAllByRole('radio')[0]!).not.toBeDisabled();
    expect(screen.getByRole('button', { name: /check answer/i })).toBeDisabled();
  });

  it('standalone (endless) mode: pauses at a lightweight set checkpoint, then continues', async () => {
    const user = userEvent.setup();
    render(
      <PracticeRunner
        questions={SAMPLE_QUESTIONS}
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
        session={{ mode: 'endless', setSize: 2 }}
      />,
    );

    await answerOne(user);
    await user.click(screen.getByRole('button', { name: /next question/i }));
    await answerOne(user);
    await user.click(screen.getByRole('button', { name: /finish set/i }));

    // Lightweight checkpoint — keep-going framing with an honest way out.
    expect(screen.getByRole('heading', { name: /set complete — keep going\?/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /done for today/i })).toHaveAttribute('href', '/learn');

    await user.click(screen.getByRole('button', { name: /keep drilling — next 2/i }));
    expect(screen.getAllByRole('radio')[0]!).not.toBeDisabled();
  });

  it('shows the set position in the instrument readout, clamped to the pool', () => {
    render(
      <PracticeRunner
        questions={SAMPLE_QUESTIONS}
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
        session={{ mode: 'endless', setSize: 4 }}
      />,
    );
    // First question of a set of 4 (the visible session container).
    expect(screen.getByText('1/4')).toBeInTheDocument();
  });

  it('reframes a NEGATIVE mastery movement as a re-teach line, never a raw stat', async () => {
    const user = userEvent.setup();
    // One topic only, so the drop and its lesson link are deterministic.
    const topicId = SAMPLE_QUESTIONS[0]!.topicId;
    const pool = SAMPLE_QUESTIONS.filter((q) => q.topicId === topicId);
    // Two graded answers land the topic at 36 from a starting gauge of 60 (-24).
    vi.mocked(checkPracticeAnswer)
      .mockResolvedValueOnce({
        ok: true,
        correct: false,
        answerIndex: 0,
        explanation: 'x',
        masteryScore: 48,
      })
      .mockResolvedValueOnce({
        ok: true,
        correct: false,
        answerIndex: 0,
        explanation: 'x',
        masteryScore: 36,
      });
    render(
      <PracticeRunner
        questions={pool}
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
        initialMasteryByTopic={{ [topicId]: 60 }}
        session={{ mode: 'plan', setSize: 2 }}
      />,
    );

    await answerOne(user);
    await user.click(screen.getByRole('button', { name: /next question/i }));
    await answerOne(user);
    await user.click(screen.getByRole('button', { name: /finish set/i }));

    // No bare negative headline stat anywhere on the completion card.
    expect(screen.queryByText('-24')).not.toBeInTheDocument();
    // The plain-language reframe carries the story, with a re-teach lesson link.
    expect(screen.getByText(/mastery moved down 24 on thermodynamics/i)).toBeInTheDocument();
    expect(screen.getByText(/needs a re-teach, not more drilling/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /re-teach thermodynamics/i })).toHaveAttribute(
      'href',
      `/learn/${topicId}`,
    );
  });

  it('clamps an oversized set to the served pool (honest short set, no repeats)', () => {
    render(
      <PracticeRunner
        questions={SAMPLE_QUESTIONS}
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
        session={{ mode: 'plan', setSize: 50 }}
      />,
    );
    // The sample pool has 6 questions — a requested set of 50 serves as 6.
    expect(screen.getByText(`1/${SAMPLE_QUESTIONS.length}`)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Path-aware framing (set frame + cold-read labeling)
// ---------------------------------------------------------------------------

describe('PracticeRunner path-aware framing', () => {
  const topicId = SAMPLE_QUESTIONS[0]!.topicId;
  const singleTopicPool = SAMPLE_QUESTIONS.filter((q) => q.topicId === topicId);

  it('frames the set composition in one quiet line', () => {
    render(
      <PracticeRunner
        questions={singleTopicPool}
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
        initialMasteryByTopic={{ [topicId]: 80 }}
      />,
    );
    expect(
      screen.getByText(
        `This set: ${SAMPLE_TOPIC_TITLES[topicId]} ×${singleTopicPool.length}`,
      ),
    ).toBeInTheDocument();
  });

  it('tags a never-attempted objective as a COLD READ (deliberate probing)', () => {
    render(
      <PracticeRunner questions={singleTopicPool} topicTitles={SAMPLE_TOPIC_TITLES} isSample />,
    );
    expect(screen.getByText(/seeing where you stand/i)).toBeInTheDocument();
  });

  it('shows no cold-read tag once the objective has been attempted', () => {
    render(
      <PracticeRunner
        questions={singleTopicPool}
        topicTitles={SAMPLE_TOPIC_TITLES}
        isSample
        initialMasteryByTopic={{ [topicId]: 30 }}
      />,
    );
    expect(screen.queryByText(/seeing where you stand/i)).not.toBeInTheDocument();
  });

  it('holds the tag through the reveal, then drops it once the topic is warm', async () => {
    const user = userEvent.setup();
    render(
      <PracticeRunner questions={singleTopicPool} topicTitles={SAMPLE_TOPIC_TITLES} isSample />,
    );
    expect(screen.getByText(/seeing where you stand/i)).toBeInTheDocument();

    // Grading returns a mastery reading (mock: 30) — the tag must NOT vanish
    // off the very card being answered…
    await answerOne(user);
    expect(screen.getByText(/seeing where you stand/i)).toBeInTheDocument();

    // …but the NEXT question on the now-warm topic is no longer a cold read.
    await user.click(screen.getByRole('button', { name: /next question/i }));
    expect(screen.queryByText(/seeing where you stand/i)).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Step-reveal worked solutions (wrong-answer retrieval practice)
// ---------------------------------------------------------------------------

const CHAIN_EXPLANATION =
  'P2 = P1×(V1/V2)^n = 110×(2.5/0.4)^1.3 = 110×6.25^1.3 = 110×10.833 = 1191.3 kPa.';

describe('PracticeRunner step-reveal worked solutions', () => {
  it('WRONG answer: the worked chain reveals one step per tap behind "Next step →"', async () => {
    const user = userEvent.setup();
    vi.mocked(checkPracticeAnswer).mockResolvedValueOnce({
      ok: true,
      correct: false,
      answerIndex: 0,
      explanation: CHAIN_EXPLANATION,
      masteryScore: 20,
    });
    render(
      <PracticeRunner questions={SAMPLE_QUESTIONS} topicTitles={SAMPLE_TOPIC_TITLES} isSample />,
    );
    await answerOne(user);
    expect(screen.getByText(/not quite\./i)).toBeInTheDocument();

    // Only the setup line is out; the rest waits behind the single control.
    expect(screen.queryByText(/10\.833/)).not.toBeInTheDocument();
    expect(screen.queryByText(/1191\.3/)).not.toBeInTheDocument();
    expect(screen.getByText('Work it forward — what comes next?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /next step/i }));
    expect(screen.getByText(/2\.5\/0\.4/)).toBeInTheDocument();
    expect(screen.queryByText(/10\.833/)).not.toBeInTheDocument();

    // The escape hatch opens the whole derivation and retires both controls.
    await user.click(screen.getByRole('button', { name: /show all steps/i }));
    expect(screen.getByText(/1191\.3/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next step/i })).not.toBeInTheDocument();
  });

  it('CORRECT answer keeps the full worked chain (no reveal control)', async () => {
    const user = userEvent.setup();
    vi.mocked(checkPracticeAnswer).mockResolvedValueOnce({
      ok: true,
      correct: true,
      answerIndex: 0,
      explanation: CHAIN_EXPLANATION,
      masteryScore: 40,
    });
    render(
      <PracticeRunner questions={SAMPLE_QUESTIONS} topicTitles={SAMPLE_TOPIC_TITLES} isSample />,
    );
    await answerOne(user);
    expect(screen.getByText(/^correct\.\s*$/i)).toBeInTheDocument();
    expect(screen.getByText(/1191\.3/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next step/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/work it forward/i)).not.toBeInTheDocument();
  });

});
