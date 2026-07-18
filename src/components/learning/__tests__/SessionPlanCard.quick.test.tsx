import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { composeQuickSession, type CoachObjective, type SessionPlan } from '@/modules/learning';
import { SessionPlanCard } from '../SessionPlanCard';

/**
 * "Only have 10 minutes?" — the disclosure must swap the card to the quick plan
 * IN PLACE (a button, no navigation), keep the full plan as the default, and
 * step out through ordinary links. (Shift-worker mode; audit gap 2026-07.)
 */

const warm: CoachObjective = {
  objectiveId: 'warm54',
  title: 'Safety valves',
  sectionId: 's1',
  sectionTitle: 'Boiler Safety',
  paperCode: '4A',
  band: 'weak',
  mastery: 54,
  effectiveMastery: 54,
  attempts: 6,
  dueReviewCount: 3,
  servable: true,
  hasLesson: true,
  questionCount: 9,
  weight: 1,
};

const quick = composeQuickSession({
  today: '2026-07-17',
  examDate: null,
  daysUntilExam: null,
  objectives: [warm],
  srsDueTotal: 23,
  resume: { objectiveId: 'oNext', title: 'Boiler mountings', href: '/learn/oNext' },
  qualifyingMocks: 0,
});

const fullPlan: SessionPlan = {
  items: [
    { type: 'review', label: 'Clear 23 due reviews', href: '/review', reason: 'Reviews first.', estMinutes: 14 },
    { type: 'practice', objectiveId: 'warm54', label: 'Practice: Safety valves', href: '/practice?focus=weak', reason: 'Weakest open objective.', estMinutes: 8 },
    { type: 'lesson', objectiveId: 'oNext', label: 'Study & drill: Boiler mountings', href: '/learn/oNext', reason: 'Next on the path.', estMinutes: 10 },
  ],
  estMinutes: 32,
  focusLabel: 'Reviews first, then your weak spots',
  behind: false,
  reviewOverflow: 0,
  note: 'Steady progress.',
};

describe('SessionPlanCard — the 10-minute disclosure', () => {
  it('swaps to the quick plan in place (button, no navigation) and back; full plan is the default', async () => {
    const user = userEvent.setup();
    const hrefBefore = window.location.href;
    render(<SessionPlanCard plan={fullPlan} quickPlan={quick} weekMessage="On track." />);

    // Default: the FULL plan.
    expect(screen.getByText('Clear 23 due reviews')).toBeInTheDocument();
    expect(screen.queryByText('Clear 8 reviews')).not.toBeInTheDocument();

    // The control is a BUTTON (disclosure), not a link — nothing navigates.
    const toggle = screen.getByRole('button', { name: /only have 10 minutes\?/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(window.location.href).toBe(hrefBefore);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    // The quick plan renders: dues capped at 8, one warm drill, honest links.
    expect(screen.getByRole('link', { name: /clear 8 reviews/i })).toHaveAttribute('href', '/review');
    expect(screen.getByRole('link', { name: /six on safety valves/i })).toHaveAttribute(
      'href',
      '/practice?topic=warm54&session=6',
    );
    expect(screen.queryByText('Clear 23 due reviews')).not.toBeInTheDocument();
    // Ends on a win — the closer replaces the full plan's contract line.
    expect(screen.getByText(/the needle holds — tomorrow's already staged/i)).toBeInTheDocument();

    // And back to the full session, still without navigating.
    await user.click(screen.getByRole('button', { name: /back to the full session/i }));
    expect(screen.getByText('Clear 23 due reviews')).toBeInTheDocument();
    expect(screen.queryByText('Clear 8 reviews')).not.toBeInTheDocument();
    expect(window.location.href).toBe(hrefBefore);
  });

  it('hides the control when the full plan already fits inside ten minutes', () => {
    render(
      <SessionPlanCard
        plan={{ ...fullPlan, items: [fullPlan.items[0]!], estMinutes: 8 }}
        quickPlan={quick}
      />,
    );
    expect(screen.queryByRole('button', { name: /only have 10 minutes\?/i })).not.toBeInTheDocument();
  });

  it('hides the control when the quick composer had nothing to serve', () => {
    const empty = composeQuickSession({
      today: '2026-07-17',
      examDate: null,
      daysUntilExam: null,
      objectives: [],
      srsDueTotal: 0,
      resume: null,
      qualifyingMocks: 0,
    });
    render(<SessionPlanCard plan={fullPlan} quickPlan={empty} />);
    expect(screen.queryByRole('button', { name: /only have 10 minutes\?/i })).not.toBeInTheDocument();
  });
});
