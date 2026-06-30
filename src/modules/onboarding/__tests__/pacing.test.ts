import { describe, it, expect } from 'vitest';
import {
  GRIND_FLOOR_WEEKS,
  PACE_HOURS,
  addWeeksIso,
  daysBetween,
  remainingHours,
  estimatePace,
  computePacing,
  validateTargetDate,
  READY_TARGET,
} from '../pacing';

const FROM = '2026-06-22';

describe('date helpers', () => {
  it('addWeeksIso adds whole weeks in UTC', () => {
    expect(addWeeksIso('2026-06-22', 1)).toBe('2026-06-29');
    expect(addWeeksIso('2026-06-22', 13)).toBe('2026-09-21');
  });

  it('daysBetween is b - a in whole days', () => {
    expect(daysBetween('2026-06-22', '2026-06-29')).toBe(7);
    expect(daysBetween('2026-06-29', '2026-06-22')).toBe(-7);
  });
});

describe('remainingHours', () => {
  it('is the full budget at 0% readiness', () => {
    expect(remainingHours('4th', 0)).toBe(180); // FULL_PREP_HOURS['4th']
  });

  it('never drops below 15% of full even for a strong diagnostic', () => {
    const floor15 = 180 * 0.15;
    expect(remainingHours('4th', 100)).toBeCloseTo(floor15, 5);
    expect(remainingHours('4th', READY_TARGET)).toBeCloseTo(floor15, 5);
  });

  it('decreases monotonically as readiness rises', () => {
    const a = remainingHours('3rd', 10);
    const b = remainingHours('3rd', 40);
    const c = remainingHours('3rd', 65);
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
  });
});

describe('estimatePace — floors are honest minimums', () => {
  it('a perfect diagnostic still cannot beat the grind floor', () => {
    const est = estimatePace({ classLevel: '4th', readiness: 100, from: FROM }, 'intense');
    expect(est.weeks).toBe(GRIND_FLOOR_WEEKS['4th']); // floored at ~3 months
    expect(est.floored).toBe(true);
  });

  it('a cold start extends well beyond the floor', () => {
    const est = estimatePace({ classLevel: '2nd', readiness: 0, from: FROM }, 'sustainable');
    // 420h / 6 hpw = 70 weeks, far above the 26-week floor.
    expect(est.weeks).toBeGreaterThan(GRIND_FLOOR_WEEKS['2nd']);
    expect(est.weeks).toBe(Math.ceil(420 / PACE_HOURS.sustainable));
    expect(est.floored).toBe(false);
  });

  it('intense is never slower than sustainable for the same learner', () => {
    const input = { classLevel: '3rd' as const, readiness: 20, from: FROM };
    const intense = estimatePace(input, 'intense');
    const sustainable = estimatePace(input, 'sustainable');
    expect(intense.weeks).toBeLessThanOrEqual(sustainable.weeks);
  });
});

describe('computePacing', () => {
  it('returns two paces, intense first, with the floor', () => {
    const r = computePacing({ classLevel: '4th', readiness: 30, from: FROM });
    expect(r.paces).toHaveLength(2);
    expect(r.paces[0]!.pace).toBe('intense');
    expect(r.paces[1]!.pace).toBe('sustainable');
    expect(r.floorWeeks).toBe(GRIND_FLOOR_WEEKS['4th']);
    expect(r.earliestReadyDate).toBe(r.paces[0]!.readyDate);
  });
});

describe('validateTargetDate — tells the truth', () => {
  it('accepts a date at or beyond the realistic minimum', () => {
    // 4th floor ~13 weeks; aim 20 weeks out.
    const target = addWeeksIso(FROM, 20);
    const v = validateTargetDate({ classLevel: '4th', readiness: 50, from: FROM }, target);
    expect(v.ok).toBe(true);
  });

  it('rejects an impossible date and proposes an honest one', () => {
    const target = addWeeksIso(FROM, 3); // 3 weeks for a 4th class — impossible
    const v = validateTargetDate({ classLevel: '4th', readiness: 50, from: FROM }, target);
    expect(v.ok).toBe(false);
    if (!v.ok) {
      expect(v.reason).toBe('too_soon');
      expect(v.proposedWeeks).toBeGreaterThanOrEqual(GRIND_FLOOR_WEEKS['4th']);
      expect(daysBetween(FROM, v.proposedDate)).toBeGreaterThanOrEqual(
        GRIND_FLOOR_WEEKS['4th'] * 7 - 1,
      );
      expect(v.message).toMatch(/at least/i);
    }
  });

  it('never proposes a date below the grind floor', () => {
    const target = addWeeksIso(FROM, 1);
    const v = validateTargetDate({ classLevel: '1st', readiness: 90, from: FROM }, target);
    expect(v.ok).toBe(false);
    if (!v.ok) {
      expect(v.proposedWeeks).toBe(GRIND_FLOOR_WEEKS['1st']);
    }
  });
});
