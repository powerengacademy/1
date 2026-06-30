import { describe, expect, it } from 'vitest';
import type { StudyDay } from '@/contracts';
import { computeStreak, dayDiff } from '../streak';

let n = 0;
const day = (date: string, opts: Partial<StudyDay> = {}): StudyDay => ({
  id: `d-${n++}`,
  userId: 'u0000000-0000-0000-0000-000000000000',
  day: date,
  minutes: opts.minutes ?? 15,
  questionsAnswered: opts.questionsAnswered ?? 10,
  xp: opts.xp ?? 0,
  createdAt: `${date}T00:00:00+00:00`,
});

describe('dayDiff', () => {
  it('computes whole-day differences across month/year boundaries', () => {
    expect(dayDiff('2026-06-20', '2026-06-21')).toBe(1);
    expect(dayDiff('2026-06-21', '2026-06-20')).toBe(-1);
    expect(dayDiff('2026-01-31', '2026-02-01')).toBe(1);
    expect(dayDiff('2025-12-31', '2026-01-01')).toBe(1);
    expect(dayDiff('2026-06-21', '2026-06-21')).toBe(0);
  });
});

describe('computeStreak', () => {
  const TODAY = '2026-06-21';

  it('returns zeros for no history', () => {
    expect(computeStreak([], TODAY)).toEqual({ current: 0, longest: 0, studiedToday: false });
  });

  it('counts a streak ending today', () => {
    const days = [day('2026-06-19'), day('2026-06-20'), day('2026-06-21')];
    const s = computeStreak(days, TODAY);
    expect(s.current).toBe(3);
    expect(s.studiedToday).toBe(true);
    expect(s.longest).toBe(3);
  });

  it('keeps the streak alive when yesterday was studied but today is not done yet', () => {
    const days = [day('2026-06-19'), day('2026-06-20')];
    const s = computeStreak(days, TODAY);
    expect(s.current).toBe(2);
    expect(s.studiedToday).toBe(false);
  });

  it('breaks the streak when the most recent study day was two+ days ago', () => {
    const days = [day('2026-06-18'), day('2026-06-19')];
    const s = computeStreak(days, TODAY);
    expect(s.current).toBe(0);
    expect(s.longest).toBe(2);
  });

  it('ignores zero-activity days (no minutes and no questions)', () => {
    const days = [
      day('2026-06-21'),
      day('2026-06-20', { minutes: 0, questionsAnswered: 0 }), // does not count
      day('2026-06-19'),
    ];
    const s = computeStreak(days, TODAY);
    // 2026-06-20 is a gap -> only today counts
    expect(s.current).toBe(1);
  });

  it('counts a day active when only questions were answered (no minutes logged)', () => {
    const days = [day('2026-06-21', { minutes: 0, questionsAnswered: 5 })];
    const s = computeStreak(days, TODAY);
    expect(s.current).toBe(1);
    expect(s.studiedToday).toBe(true);
  });

  it('deduplicates multiple rows on the same day', () => {
    const days = [day('2026-06-21'), day('2026-06-21'), day('2026-06-20')];
    const s = computeStreak(days, TODAY);
    expect(s.current).toBe(2);
  });

  it('finds the longest historical run even when the current streak is short', () => {
    const days = [
      // a 4-day run in the past
      day('2026-06-01'),
      day('2026-06-02'),
      day('2026-06-03'),
      day('2026-06-04'),
      // a fresh single day today
      day('2026-06-21'),
    ];
    const s = computeStreak(days, TODAY);
    expect(s.longest).toBe(4);
    expect(s.current).toBe(1);
  });

  it('handles unordered input', () => {
    const days = [day('2026-06-21'), day('2026-06-19'), day('2026-06-20')];
    const s = computeStreak(days, TODAY);
    expect(s.current).toBe(3);
  });
});
