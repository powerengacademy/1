import { describe, expect, it } from 'vitest';
import { SM2 } from '@/contracts';
import type { SrsReviewInput } from '@/contracts';
import { nextEase, scheduleSrsReview } from './scheduler';

const base: Omit<SrsReviewInput, 'grade'> = {
  ease: SM2.DEFAULT_EASE,
  intervalDays: 0,
  reps: 0,
  lapses: 0,
};

describe('nextEase', () => {
  it('keeps ease unchanged on a grade of 4', () => {
    // delta at q=4: 0.1 - 1*(0.08 + 1*0.02) = 0.1 - 0.1 = 0
    expect(nextEase(2.5, 4)).toBeCloseTo(2.5, 6);
  });

  it('raises ease on a perfect grade of 5', () => {
    expect(nextEase(2.5, 5)).toBeCloseTo(2.6, 6);
  });

  it('lowers ease on a weak passing grade of 3', () => {
    // delta at q=3: 0.1 - 2*(0.08 + 2*0.02) = 0.1 - 2*0.12 = -0.14
    expect(nextEase(2.5, 3)).toBeCloseTo(2.36, 6);
  });

  it('never drops below the SM2 floor of 1.3', () => {
    expect(nextEase(1.3, 0)).toBe(SM2.MIN_EASE);
  });
});

describe('scheduleSrsReview — success path', () => {
  it('first successful rep schedules the first interval (1 day)', () => {
    const out = scheduleSrsReview({ ...base, grade: 5 });
    expect(out.reps).toBe(1);
    expect(out.intervalDays).toBe(SM2.FIRST_INTERVAL_DAYS);
    expect(out.dueInDays).toBe(SM2.FIRST_INTERVAL_DAYS);
    expect(out.lapses).toBe(0);
  });

  it('second successful rep schedules the second interval (6 days)', () => {
    const out = scheduleSrsReview({
      ...base,
      reps: 1,
      intervalDays: SM2.FIRST_INTERVAL_DAYS,
      grade: 4,
    });
    expect(out.reps).toBe(2);
    expect(out.intervalDays).toBe(SM2.SECOND_INTERVAL_DAYS);
    expect(out.dueInDays).toBe(SM2.SECOND_INTERVAL_DAYS);
  });

  it('third+ rep scales the previous interval by the ease, rounded', () => {
    const out = scheduleSrsReview({
      ease: 2.5,
      intervalDays: SM2.SECOND_INTERVAL_DAYS, // 6
      reps: 2,
      lapses: 0,
      grade: 4, // ease stays 2.5
    });
    expect(out.reps).toBe(3);
    expect(out.intervalDays).toBe(Math.round(6 * 2.5)); // 15
    expect(out.dueInDays).toBe(15);
  });

  it('returns integer intervals (Zod requires int)', () => {
    const out = scheduleSrsReview({
      ease: 2.36,
      intervalDays: 6,
      reps: 2,
      lapses: 0,
      grade: 3,
    });
    expect(Number.isInteger(out.intervalDays)).toBe(true);
    expect(Number.isInteger(out.dueInDays)).toBe(true);
  });
});

describe('scheduleSrsReview — lapse path', () => {
  it('resets the interval and increments lapses on a failing grade', () => {
    const out = scheduleSrsReview({
      ease: 2.5,
      intervalDays: 15,
      reps: 3,
      lapses: 1,
      grade: 2, // below PASS_GRADE
    });
    expect(out.reps).toBe(0);
    expect(out.intervalDays).toBe(SM2.FIRST_INTERVAL_DAYS);
    expect(out.dueInDays).toBe(SM2.FIRST_INTERVAL_DAYS);
    expect(out.lapses).toBe(2);
  });

  it('still lowers ease on a lapse', () => {
    const out = scheduleSrsReview({
      ease: 2.5,
      intervalDays: 15,
      reps: 3,
      lapses: 0,
      grade: 0,
    });
    expect(out.ease).toBeLessThan(2.5);
    expect(out.ease).toBeGreaterThanOrEqual(SM2.MIN_EASE);
  });

  it('treats exactly PASS_GRADE as a pass', () => {
    const out = scheduleSrsReview({ ...base, grade: SM2.PASS_GRADE });
    expect(out.reps).toBe(1);
    expect(out.lapses).toBe(0);
  });
});
