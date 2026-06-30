import { describe, expect, it } from 'vitest';
import {
  classifyObjective,
  effectiveMastery,
  needsWork,
  MIN_SAMPLE,
  READINESS_TARGET,
  SOLID_MASTERY,
} from '../bands';

describe('classifyObjective', () => {
  it('is untouched only with no data', () => {
    expect(classifyObjective(0, 0)).toBe('untouched');
  });
  it('is weak below the 65 line', () => {
    expect(classifyObjective(40, 3)).toBe('weak');
    expect(classifyObjective(64, 10)).toBe('weak');
  });
  it('is shaky between 65 and 80', () => {
    expect(classifyObjective(65, 6)).toBe('shaky');
    expect(classifyObjective(79, 6)).toBe('shaky');
  });
  it('requires a real sample before declaring solid', () => {
    expect(classifyObjective(90, MIN_SAMPLE - 1)).toBe('confirm');
    expect(classifyObjective(90, MIN_SAMPLE)).toBe('solid');
  });
  it('treats a strong diagnostic (high score, few attempts) as confirm', () => {
    expect(classifyObjective(85, 2)).toBe('confirm');
  });
  it('thresholds line up with the contract', () => {
    expect(READINESS_TARGET).toBe(65);
    expect(SOLID_MASTERY).toBe(80);
  });
});

describe('needsWork', () => {
  it('is false only for solid', () => {
    expect(needsWork('solid')).toBe(false);
    for (const b of ['untouched', 'weak', 'shaky', 'confirm'] as const) {
      expect(needsWork(b)).toBe(true);
    }
  });
});

describe('effectiveMastery (SRS decay)', () => {
  it('is unchanged with no overdue reviews', () => {
    expect(effectiveMastery(80, 0, 0)).toBe(80);
  });
  it('decays with overdue reviews, bounded at 25 points', () => {
    expect(effectiveMastery(80, 3, 5)).toBe(66); // 80 - (9+5)
    expect(effectiveMastery(80, 10, 30)).toBe(55); // capped penalty 25
  });
  it('never goes below 0', () => {
    expect(effectiveMastery(10, 50, 50)).toBe(0);
  });
});
