import { describe, it, expect } from 'vitest';
import { updateMastery } from '../mastery';

/**
 * The mastery EMA is the source of truth that drives readiness, the path, and
 * weak-areas — so a wrong answer MUST lower it and a right answer MUST raise it.
 * Locks that against any regression to "mastered regardless of performance".
 */
describe('updateMastery — reflects actual correctness', () => {
  it('a WRONG answer lowers mastery (target 0)', () => {
    const next = updateMastery({ current: 60, correct: false, attemptsCount: 10 });
    expect(next.score).toBeLessThan(60);
  });

  it('a CORRECT answer raises mastery (target 100)', () => {
    const next = updateMastery({ current: 60, correct: true, attemptsCount: 10 });
    expect(next.score).toBeGreaterThan(60);
  });

  it('repeated WRONG answers drive mastery toward 0, never up', () => {
    let score = 80;
    for (let i = 0; i < 12; i++) {
      const prev = score;
      score = updateMastery({ current: score, correct: false, attemptsCount: i }).score;
      expect(score).toBeLessThanOrEqual(prev);
    }
    expect(score).toBeLessThan(20);
  });

  it('a single correct answer from zero does NOT jump to 100 (no fake mastery)', () => {
    const next = updateMastery({ current: 0, correct: true, attemptsCount: 0 });
    expect(next.score).toBeGreaterThan(0);
    expect(next.score).toBeLessThan(50);
  });

  it('stays clamped to 0..100 and counts the attempt', () => {
    const hi = updateMastery({ current: 100, correct: true, attemptsCount: 0 });
    expect(hi.score).toBeLessThanOrEqual(100);
    const lo = updateMastery({ current: 0, correct: false, attemptsCount: 0 });
    expect(lo.score).toBeGreaterThanOrEqual(0);
    expect(lo.attemptsCount).toBe(1);
  });

  it('missing an easy question costs more than missing a hard one', () => {
    const missEasy = updateMastery({ current: 60, correct: false, difficultyValue: 1, attemptsCount: 10 });
    const missHard = updateMastery({ current: 60, correct: false, difficultyValue: 5, attemptsCount: 10 });
    expect(missEasy.score).toBeLessThan(missHard.score);
  });
});

describe('updateMastery — Cold Read evidence weight', () => {
  it('a recently-seen correct answer moves mastery less than a cold read', () => {
    const cold = updateMastery({ current: 50, correct: true, attemptsCount: 20 });
    const warm = updateMastery({ current: 50, correct: true, attemptsCount: 20, evidenceWeight: 0.25 });
    expect(cold.score - 50).toBeGreaterThan(warm.score - 50);
    expect(warm.score).toBeGreaterThanOrEqual(50);
  });

  it('warm answers do not trigger the mastered-band close step', () => {
    const warm = updateMastery({ current: 90, correct: true, attemptsCount: 40, evidenceWeight: 0.25 });
    expect(warm.score).toBeLessThan(92);
  });

  it('default weight is unchanged behaviour', () => {
    expect(updateMastery({ current: 40, correct: false, evidenceWeight: 1 })).toEqual(
      updateMastery({ current: 40, correct: false }),
    );
  });
});
