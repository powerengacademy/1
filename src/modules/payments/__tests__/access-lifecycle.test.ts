import { describe, expect, it } from 'vitest';
import { addMonths, addDays } from 'date-fns';
import { computeAccessExpiry } from '../access-lifecycle';

const grant = new Date('2026-07-01T00:00:00Z');

describe('computeAccessExpiry', () => {
  it('no exam date → the 6-month floor', () => {
    expect(computeAccessExpiry(grant, null).getTime()).toBe(addMonths(grant, 6).getTime());
  });

  it('exam within 6 months → still the 6-month floor (never shortens below it)', () => {
    const exam = addMonths(grant, 2); // exam + 30d is well under the 6-month floor
    expect(computeAccessExpiry(grant, exam).getTime()).toBe(addMonths(grant, 6).getTime());
  });

  it('exam beyond 6 months → exam date + 30-day grace (within the cap)', () => {
    const exam = addMonths(grant, 7);
    expect(computeAccessExpiry(grant, exam).getTime()).toBe(addDays(exam, 30).getTime());
  });

  it('exam far in the future → capped at 9 months', () => {
    const exam = addMonths(grant, 12);
    expect(computeAccessExpiry(grant, exam).getTime()).toBe(addMonths(grant, 9).getTime());
  });

  it('invalid exam date → the 6-month floor (never NaN)', () => {
    expect(computeAccessExpiry(grant, new Date('not-a-date')).getTime()).toBe(
      addMonths(grant, 6).getTime(),
    );
  });
});
