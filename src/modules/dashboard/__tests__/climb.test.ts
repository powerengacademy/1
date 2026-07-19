import { describe, it, expect } from 'vitest';
import { climbFraming } from '../climb';

describe('climbFraming — climb-not-cliff progress framing', () => {
  it('a fresh learner (nothing practiced) is reassured, not crushed', () => {
    const f = climbFraming({ total: 100, mastered: 0, practiced: 0, averageMastery: 0 });
    expect(f.tone).toBe('start');
    expect(f.headline).toMatch(/starts here/i);
    expect(f.message).toMatch(/everyone starts at zero/i);
    expect(f.notStarted).toBe(100);
    expect(f.mastered).toBe(0);
    expect(f.nextMilestone).toEqual({ label: 'your first objective mastered', remaining: 1 });
  });

  it('an underway learner leads with wins (climbing)', () => {
    const f = climbFraming({ total: 100, mastered: 6, practiced: 20, averageMastery: 18 });
    expect(f.tone).toBe('climbing');
    expect(f.headline).toMatch(/6 objectives mastered/i);
    expect(f.inProgress).toBe(14);
    expect(f.notStarted).toBe(80);
  });

  it('a strong learner is told they are closing in (% of the way)', () => {
    const f = climbFraming({ total: 100, mastered: 40, practiced: 80, averageMastery: 62 });
    expect(f.tone).toBe('closing');
    expect(f.headline).toMatch(/62% of the way/i);
  });

  it('every objective mastered reaches the summit and has no further milestone', () => {
    // Summit fires on FULL mastery only (audit C3a: no divergent avg>=80 branch).
    const f = climbFraming({
      total: 100,
      mastered: 100,
      practiced: 100,
      averageMastery: 100,
    });
    expect(f.tone).toBe('ready');
    expect(f.headline).toMatch(/summit/i);
    expect(f.nextMilestone).toBeNull();
  });

  it('a high average WITHOUT full mastery is NOT summit (no second readiness engine)', () => {
    // 90/100 mastered, avg 85 — the old code called this "ready" via avg>=80.
    // Now it is still "closing", because the summit is a gate, not an average.
    const f = climbFraming({ total: 100, mastered: 90, practiced: 100, averageMastery: 85 });
    expect(f.tone).not.toBe('ready');
  });

  it('the distribution always partitions the total', () => {
    for (const c of [
      { total: 50, mastered: 5, practiced: 12, averageMastery: 15 },
      { total: 107, mastered: 30, practiced: 70, averageMastery: 55 },
      { total: 8, mastered: 0, practiced: 0, averageMastery: 0 },
    ]) {
      const f = climbFraming(c);
      expect(f.mastered + f.inProgress + f.notStarted).toBe(c.total);
    }
  });

  it('clamps incoherent input (mastered > practiced) without breaking the partition', () => {
    const f = climbFraming({ total: 10, mastered: 8, practiced: 3, averageMastery: 70 });
    expect(f.mastered).toBe(8);
    expect(f.inProgress).toBe(0);
    expect(f.notStarted).toBe(2);
    expect(f.mastered + f.inProgress + f.notStarted).toBe(10);
  });

  it('the next milestone advances with progress', () => {
    expect(
      climbFraming({ total: 100, mastered: 10, practiced: 40, averageMastery: 20 }).nextMilestone,
    ).toEqual({ label: 'a quarter of the way', remaining: 15 });
    expect(
      climbFraming({ total: 100, mastered: 30, practiced: 60, averageMastery: 40 }).nextMilestone,
    ).toEqual({ label: 'halfway there', remaining: 20 });
  });
});
