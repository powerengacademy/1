import { describe, expect, it } from 'vitest';
import {
  addDaysIso,
  dayDiff,
  isValidTimeZone,
  resolveUserTimeZone,
  todayInTimeZone,
} from '../dates';
import { computeStreak } from '@/modules/dashboard/streak';
import type { StudyDay } from '@/contracts';

describe('todayInTimeZone', () => {
  it('returns the UTC calendar day for UTC', () => {
    expect(todayInTimeZone('UTC', new Date('2026-07-17T15:00:00Z'))).toBe('2026-07-17');
  });

  it('an evening in Vancouver is still the SAME local day even though UTC has rolled over', () => {
    // Tue 2026-07-14 18:00 PDT (UTC-7) = 2026-07-15T01:00Z.
    const now = new Date('2026-07-15T01:00:00Z');
    expect(todayInTimeZone('America/Vancouver', now)).toBe('2026-07-14');
    expect(todayInTimeZone('UTC', now)).toBe('2026-07-15'); // the old broken convention
  });

  it('a morning in Vancouver matches the UTC day', () => {
    // Mon 2026-07-13 10:00 PDT = 2026-07-13T17:00Z.
    const now = new Date('2026-07-13T17:00:00Z');
    expect(todayInTimeZone('America/Vancouver', now)).toBe('2026-07-13');
  });

  it('handles the half-hour zone America/St_Johns (UTC-2:30 in summer)', () => {
    // 2026-07-17T02:00Z = 23:30 on the 16th in St. John's (NDT, UTC-2:30).
    expect(todayInTimeZone('America/St_Johns', new Date('2026-07-17T02:00:00Z'))).toBe('2026-07-16');
    // 2026-07-17T02:31Z = 00:01 on the 17th.
    expect(todayInTimeZone('America/St_Johns', new Date('2026-07-17T02:31:00Z'))).toBe('2026-07-17');
    // Winter (NST, UTC-3:30): 2026-01-10T03:29Z is still 23:59 on the 9th.
    expect(todayInTimeZone('America/St_Johns', new Date('2026-01-10T03:29:00Z'))).toBe('2026-01-09');
    expect(todayInTimeZone('America/St_Johns', new Date('2026-01-10T03:31:00Z'))).toBe('2026-01-10');
  });

  it('is DST-correct across the America/Toronto spring-forward (2026-03-08)', () => {
    // Before the jump: 2026-03-08T04:30Z = 23:30 Mar 7 EST (UTC-5).
    expect(todayInTimeZone('America/Toronto', new Date('2026-03-08T04:30:00Z'))).toBe('2026-03-07');
    // Just after local midnight, still EST: 05:30Z = 00:30 Mar 8.
    expect(todayInTimeZone('America/Toronto', new Date('2026-03-08T05:30:00Z'))).toBe('2026-03-08');
    // After the 02:00→03:00 jump (now EDT, UTC-4): 07:30Z = 03:30 Mar 8.
    expect(todayInTimeZone('America/Toronto', new Date('2026-03-08T07:30:00Z'))).toBe('2026-03-08');
    // The (23-hour) DST day still ends on time: 2026-03-09T03:59Z = 23:59 Mar 8 EDT.
    expect(todayInTimeZone('America/Toronto', new Date('2026-03-09T03:59:00Z'))).toBe('2026-03-08');
    expect(todayInTimeZone('America/Toronto', new Date('2026-03-09T04:00:00Z'))).toBe('2026-03-09');
  });

  it('is DST-correct across the fall-back (2026-11-01, the 25-hour day)', () => {
    // 2026-11-02T04:59Z = 23:59 Nov 1 EST (UTC-5 again after fall-back).
    expect(todayInTimeZone('America/Toronto', new Date('2026-11-02T04:59:00Z'))).toBe('2026-11-01');
    expect(todayInTimeZone('America/Toronto', new Date('2026-11-02T05:00:00Z'))).toBe('2026-11-02');
  });

  it('falls back to UTC for an invalid timezone instead of throwing', () => {
    const now = new Date('2026-07-15T01:00:00Z');
    expect(todayInTimeZone('Not/AZone', now)).toBe('2026-07-15');
    expect(todayInTimeZone('', now)).toBe('2026-07-15');
    expect(todayInTimeZone('<script>', now)).toBe('2026-07-15');
  });
});

describe('resolveUserTimeZone / isValidTimeZone', () => {
  it('passes validated IANA zones through', () => {
    expect(resolveUserTimeZone('America/Toronto')).toBe('America/Toronto');
    expect(resolveUserTimeZone('America/St_Johns')).toBe('America/St_Johns');
    expect(resolveUserTimeZone('America/Vancouver')).toBe('America/Vancouver');
  });

  it('falls back to UTC for null / undefined / invalid (preserves pre-timezone behavior)', () => {
    expect(resolveUserTimeZone(null)).toBe('UTC');
    expect(resolveUserTimeZone(undefined)).toBe('UTC');
    expect(resolveUserTimeZone('')).toBe('UTC');
    expect(resolveUserTimeZone('Mars/OlympusMons')).toBe('UTC');
  });

  it('rejects non-strings and oversized values', () => {
    expect(isValidTimeZone(42)).toBe(false);
    expect(isValidTimeZone(null)).toBe(false);
    expect(isValidTimeZone('A'.repeat(65))).toBe(false);
    expect(isValidTimeZone('America/Toronto')).toBe(true);
  });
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

describe('addDaysIso', () => {
  it('adds days with month/year rollover', () => {
    expect(addDaysIso('2026-07-30', 5)).toBe('2026-08-04');
    expect(addDaysIso('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysIso('2026-07-17', 0)).toBe('2026-07-17');
  });

  it('clamps negative days at 0 (a due date never moves before the reference day)', () => {
    expect(addDaysIso('2026-07-17', -3)).toBe('2026-07-17');
  });
});

describe('REGRESSION: the Mon-10am / Tue-6pm PT streak survives (audit finding #1)', () => {
  const TZ = 'America/Vancouver';
  const day = (d: string): StudyDay => ({
    id: `sd-${d}`,
    userId: 'u1',
    day: d,
    minutes: 5,
    questionsAnswered: 3,
    xp: 30,
    createdAt: `${d}T00:00:00Z`,
  });

  it('writes consecutive user-local days and the streak reads 2', () => {
    // Monday 2026-07-13 10:00 PT and Tuesday 2026-07-14 18:00 PT.
    const mondaySession = new Date('2026-07-13T17:00:00Z');
    const tuesdaySession = new Date('2026-07-15T01:00:00Z'); // 18:00 PT Tue = 01:00Z Wed

    const mondayDay = todayInTimeZone(TZ, mondaySession);
    const tuesdayDay = todayInTimeZone(TZ, tuesdaySession);
    expect(mondayDay).toBe('2026-07-13');
    expect(tuesdayDay).toBe('2026-07-14');
    expect(dayDiff(mondayDay, tuesdayDay)).toBe(1); // consecutive — no gap

    const streak = computeStreak([day(mondayDay), day(tuesdayDay)], tuesdayDay);
    expect(streak.current).toBe(2);
    expect(streak.studiedToday).toBe(true);
  });

  it('documents the OLD UTC behavior this fix removes: the same two sessions broke the streak', () => {
    const mondayDay = todayInTimeZone('UTC', new Date('2026-07-13T17:00:00Z')); // 2026-07-13
    const tuesdayDay = todayInTimeZone('UTC', new Date('2026-07-15T01:00:00Z')); // 2026-07-15 (!)
    expect(dayDiff(mondayDay, tuesdayDay)).toBe(2); // a phantom gap despite daily study
    const streak = computeStreak([day(mondayDay), day(tuesdayDay)], tuesdayDay);
    expect(streak.current).toBe(1); // the shame moment: streak reset to 1
  });
});
