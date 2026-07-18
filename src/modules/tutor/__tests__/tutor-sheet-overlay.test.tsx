import * as React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

/**
 * TutorSheet overlay contract (the founder ask: "the chief should pop over as
 * an overlay over the lesson"). The Chief floats OVER the lesson — NON-modal:
 *  - the lesson behind stays visible, in the a11y tree, and CLICKABLE;
 *  - interacting with the lesson never dismisses the panel (explicit close
 *    only: the X or Escape);
 *  - opening one Chief closes any other (panels never stack);
 *  - the lesson carry-in still reaches the chat inside the overlay.
 */

vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));

// Deterministic next/dynamic: resolve the body chunk through React.lazy so the
// real TutorSheetBody + TutorChat mount under vitest without Next's loader.
vi.mock('next/dynamic', () => ({
  default: (loader: () => Promise<React.ComponentType<Record<string, unknown>>>) => {
    const Lazy = React.lazy(async () => ({ default: await loader() }));
    return function DynamicBody(props: Record<string, unknown>) {
      return (
        <React.Suspense fallback={null}>
          <Lazy {...props} />
        </React.Suspense>
      );
    };
  },
}));

import { TutorSheet } from '../components/tutor-sheet';
import type { TutorConfusedBeatContext } from '../context';

const CONFUSED_BEAT: TutorConfusedBeatContext = {
  kind: 'confused-beat',
  objectiveTitle: 'Applied mechanics',
  beatHeading: 'Impulse and momentum',
  beatMarkdown: 'Impulse is the force applied over a span of time; it changes momentum.',
};

// The chat fires a best-effort session-resume GET on mount; answer it empty.
const fetchMock = vi.fn(
  async () =>
    ({
      ok: true,
      status: 200,
      json: async () => ({ sessionId: null, messages: [] }),
    }) as unknown as Response,
);

beforeAll(() => {
  Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
});

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

function LessonWithChief({ onLessonClick }: { onLessonClick?: () => void }) {
  return (
    <div>
      <p>Steam drum internals beat</p>
      <button type="button" onClick={onLessonClick}>
        Continue the lesson
      </button>
      <TutorSheet topicId="t-1" topicTitle="Boiler fundamentals">
        <button type="button">I don&apos;t understand this</button>
      </TutorSheet>
    </div>
  );
}

describe('TutorSheet — the Chief pops over as a non-modal overlay', () => {
  it('opens over the lesson: no modal lock, the lesson stays visible and clickable', async () => {
    const onLessonClick = vi.fn();
    render(<LessonWithChief onLessonClick={onLessonClick} />);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /understand this/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Ask the Chief' });
    // NON-modal: no aria-modal, no page pointer lock, no aria-hidden on the lesson.
    expect(dialog).not.toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.pointerEvents).not.toBe('none');
    const beat = screen.getByText('Steam drum internals beat');
    expect(beat).toBeVisible();
    expect(beat.closest('[aria-hidden="true"]')).toBeNull();

    // The learner works the lesson underneath WITHOUT dismissing the Chief —
    // outside interaction must never close the panel.
    await user.click(screen.getByRole('button', { name: 'Continue the lesson' }));
    expect(onLessonClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog', { name: 'Ask the Chief' })).toBeInTheDocument();
  });

  it('Escape closes the overlay and returns focus to the trigger', async () => {
    render(<LessonWithChief />);
    const user = userEvent.setup();
    const trigger = screen.getByRole('button', { name: /understand this/ });

    await user.click(trigger);
    await screen.findByRole('dialog', { name: 'Ask the Chief' });

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('the X closes the overlay', async () => {
    render(<LessonWithChief />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /understand this/ }));
    await screen.findByRole('dialog', { name: 'Ask the Chief' });

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('one Chief on deck: opening a second overlay closes the first', async () => {
    render(
      <div>
        <TutorSheet topicId="t-1" topicTitle="Pumps">
          <button type="button">Ask A</button>
        </TutorSheet>
        <TutorSheet topicId="t-2" topicTitle="Valves">
          <button type="button">Ask B</button>
        </TutorSheet>
      </div>,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Ask A' }));
    // A's panel is up (subtitle names its objective).
    await screen.findByText('Pumps');

    await user.click(screen.getByRole('button', { name: 'Ask B' }));
    await screen.findByText('Valves');
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1));
    expect(screen.queryByText('Pumps')).not.toBeInTheDocument();
  });

  it('the confused-beat carry-in reaches the Chief inside the overlay', async () => {
    render(
      <TutorSheet topicId="t-1" topicTitle="Applied mechanics" context={CONFUSED_BEAT}>
        <button type="button">I don&apos;t understand this</button>
      </TutorSheet>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /understand this/ }));

    // The chat mounted inside the overlay, greeting on the stuck beat…
    expect(await screen.findByText(/come at it from a different angle/)).toBeInTheDocument();
    // …and the header subtitle anchors the panel to the exact beat behind it.
    expect(screen.getByText('Re-teaching · Impulse and momentum')).toBeInTheDocument();
  });

  it('the expand toggle switches the panel between split view and full height', async () => {
    render(<LessonWithChief />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /understand this/ }));
    const expand = await screen.findByRole('button', { name: 'Expand the panel' });
    expect(expand).toHaveAttribute('aria-pressed', 'false');

    await user.click(expand);
    expect(expand).toHaveAttribute('aria-pressed', 'true');

    await user.click(expand);
    expect(expand).toHaveAttribute('aria-pressed', 'false');
  });
});
