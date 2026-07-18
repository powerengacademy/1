import { describe, expect, it, vi } from 'vitest';

// srs.ts is a server module: stub the server-only marker and its I/O deps so
// the PURE queue logic (ordering + chunking) is testable offline.
vi.mock('server-only', () => ({}));
vi.mock('@/lib/env', () => ({ isSupabaseConfigured: false }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn(), getCachedUser: vi.fn() }));
vi.mock('@/lib/monitoring/report', () => ({ reportServerError: vi.fn() }));
vi.mock('./questions', () => ({
  loadQuestions: vi.fn(),
  loadQuestionsByIds: vi.fn(),
  loadTopicTitlesByIds: vi.fn(),
}));
vi.mock('@/modules/learning/learner-reads', () => ({ readSrsSchedule: vi.fn(async () => []) }));

import {
  REVIEW_SET_SIZE,
  chunkIntoSets,
  daysOverdue,
  forecastDueCounts,
  orderDueCards,
} from './srs';

const TODAY = '2026-07-17';

/** Minimal row shape the ordering reads (id tags make order assertions terse). */
function row(id: string, due_date: string, lapses: number) {
  return { id, due_date, lapses };
}

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

describe('daysOverdue', () => {
  it('is 0 for a card due today', () => {
    expect(daysOverdue(TODAY, TODAY)).toBe(0);
  });

  it('counts whole days past due, across a month boundary', () => {
    expect(daysOverdue('2026-07-10', TODAY)).toBe(7);
    expect(daysOverdue('2026-06-30', '2026-07-02')).toBe(2);
  });

  it('clamps future-dated cards to 0 (never negative)', () => {
    expect(daysOverdue('2026-07-20', TODAY)).toBe(0);
  });
});

describe('orderDueCards — most-overdue + most-lapsed first', () => {
  it('orders by days overdue when lapses are equal', () => {
    const rows = [row('a', TODAY, 0), row('b', '2026-07-10', 0), row('c', '2026-07-15', 0)];
    expect(ids(orderDueCards(rows, TODAY))).toEqual(['b', 'c', 'a']);
  });

  it('weighs each lapse like 2 extra days overdue (fragile beats merely late)', () => {
    // b: 1 day overdue + 4 lapses -> priority 9; a: 7 days overdue, 0 lapses -> 7.
    const rows = [row('a', '2026-07-10', 0), row('b', '2026-07-16', 4)];
    expect(ids(orderDueCards(rows, TODAY))).toEqual(['b', 'a']);
  });

  it('breaks equal priority toward more lapses', () => {
    // a: 4 overdue + 0 lapses = 4; b: 2 overdue + 1 lapse = 4 -> b first.
    const rows = [row('a', '2026-07-13', 0), row('b', '2026-07-15', 1)];
    expect(ids(orderDueCards(rows, TODAY))).toEqual(['b', 'a']);
  });

  it('keeps input order on full ties (stable sort)', () => {
    // Priorities: a = 3+4 = 7, b = 5+2 = 7 (a wins on lapses); c and d tie
    // completely -> their input order is preserved.
    const rows = [
      row('c', '2026-07-16', 1),
      row('a', '2026-07-14', 2),
      row('d', '2026-07-16', 1),
      row('b', '2026-07-12', 1),
    ];
    expect(ids(orderDueCards(rows, TODAY))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('does not mutate the input array', () => {
    const rows = [row('a', TODAY, 0), row('b', '2026-07-10', 3)];
    const snapshot = ids(rows);
    orderDueCards(rows, TODAY);
    expect(ids(rows)).toEqual(snapshot);
  });
});

describe('forecastDueCounts', () => {
  const due = (due_date: string) => ({ due_date });

  it('buckets tomorrow separately from the rest of the week', () => {
    const rows = [
      due('2026-07-18'), // tomorrow
      due('2026-07-18'), // tomorrow
      due('2026-07-19'), // +2 -> later this week
      due('2026-07-24'), // +7 -> later this week (inclusive edge)
    ];
    expect(forecastDueCounts(rows, TODAY)).toEqual({ tomorrow: 2, laterThisWeek: 2 });
  });

  it('excludes today, overdue, and beyond-the-week cards (they are not forecast)', () => {
    const rows = [
      due(TODAY), // today's queue, not forecast
      due('2026-07-10'), // overdue -> today's queue
      due('2026-07-25'), // +8 -> beyond the window
    ];
    expect(forecastDueCounts(rows, TODAY)).toEqual({ tomorrow: 0, laterThisWeek: 0 });
  });

  it('is all-zero for an empty schedule', () => {
    expect(forecastDueCounts([], TODAY)).toEqual({ tomorrow: 0, laterThisWeek: 0 });
  });
});

describe('chunkIntoSets', () => {
  it('splits a backlog into REVIEW_SET_SIZE sets with a short final set', () => {
    const items = Array.from({ length: 34 }, (_, i) => i);
    const sets = chunkIntoSets(items, REVIEW_SET_SIZE);
    expect(sets.map((s) => s.length)).toEqual([15, 15, 4]);
    expect(sets.flat()).toEqual(items); // order preserved, nothing dropped
  });

  it('produces no empty trailing set on an exact multiple', () => {
    const sets = chunkIntoSets(Array.from({ length: 30 }, (_, i) => i), 15);
    expect(sets.map((s) => s.length)).toEqual([15, 15]);
  });

  it('returns a single set when the queue fits', () => {
    expect(chunkIntoSets([1, 2, 3], 15)).toEqual([[1, 2, 3]]);
  });

  it('returns [] for an empty queue', () => {
    expect(chunkIntoSets([], 15)).toEqual([]);
  });

  it('degrades a non-positive size to one whole set (never an empty loop)', () => {
    expect(chunkIntoSets([1, 2], 0)).toEqual([[1, 2]]);
  });

  it('does not mutate the input', () => {
    const items = [3, 1, 2];
    chunkIntoSets(items, 2);
    expect(items).toEqual([3, 1, 2]);
  });
});
