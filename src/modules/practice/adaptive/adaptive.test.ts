import { describe, expect, it } from 'vitest';
import { SAMPLE_QUESTIONS } from '../sample-bank';
import { orderByZpd, selectNextQuestion, targetDifficulty } from './select';
import { updateMastery } from './mastery';

describe('targetDifficulty', () => {
  it('targets near the easy end for a beginner', () => {
    expect(targetDifficulty(0)).toBeLessThan(2);
    expect(targetDifficulty(0)).toBeGreaterThan(1);
  });

  it('targets the hard end for high mastery', () => {
    expect(targetDifficulty(100)).toBeCloseTo(5, 6);
  });

  it('is monotonically increasing in mastery', () => {
    expect(targetDifficulty(80)).toBeGreaterThan(targetDifficulty(40));
  });
});

describe('selectNextQuestion', () => {
  it('returns null for an empty pool', () => {
    expect(selectNextQuestion({ questions: [], masteryScore: 50 })).toBeNull();
  });

  it('serves an easier question to a low-mastery learner', () => {
    const picked = selectNextQuestion({ questions: SAMPLE_QUESTIONS, masteryScore: 0 });
    expect(picked).not.toBeNull();
    expect(picked!.difficultyValue).toBeLessThanOrEqual(2);
  });

  it('serves a harder question to a high-mastery learner', () => {
    const picked = selectNextQuestion({ questions: SAMPLE_QUESTIONS, masteryScore: 100 });
    expect(picked).not.toBeNull();
    expect(picked!.difficultyValue).toBeGreaterThanOrEqual(4);
  });

  it('avoids already-seen questions when alternatives exist', () => {
    const first = selectNextQuestion({ questions: SAMPLE_QUESTIONS, masteryScore: 50 })!;
    const second = selectNextQuestion({
      questions: SAMPLE_QUESTIONS,
      masteryScore: 50,
      seenIds: [first.id],
    })!;
    expect(second.id).not.toBe(first.id);
  });

  it('falls back to the full pool when everything has been seen (endless)', () => {
    const allIds = SAMPLE_QUESTIONS.map((q) => q.id);
    const picked = selectNextQuestion({
      questions: SAMPLE_QUESTIONS,
      masteryScore: 50,
      seenIds: allIds,
    });
    expect(picked).not.toBeNull();
  });

  it('is deterministic for the same inputs', () => {
    const a = selectNextQuestion({ questions: SAMPLE_QUESTIONS, masteryScore: 33 });
    const b = selectNextQuestion({ questions: SAMPLE_QUESTIONS, masteryScore: 33 });
    expect(a!.id).toBe(b!.id);
  });
});

describe('orderByZpd', () => {
  it('orders the pool by closeness to the target difficulty', () => {
    const ordered = orderByZpd(SAMPLE_QUESTIONS, 0);
    expect(ordered).toHaveLength(SAMPLE_QUESTIONS.length);
    // first item should be among the easiest for a beginner
    expect(ordered[0]!.difficultyValue).toBeLessThanOrEqual(2);
  });

  it('does not mutate the input array', () => {
    const before = [...SAMPLE_QUESTIONS];
    orderByZpd(SAMPLE_QUESTIONS, 90);
    expect(SAMPLE_QUESTIONS).toEqual(before);
  });
});

describe('updateMastery', () => {
  it('raises mastery on a correct answer', () => {
    const out = updateMastery({ current: 40, correct: true });
    expect(out.score).toBeGreaterThan(40);
    expect(out.attemptsCount).toBe(1);
  });

  it('lowers mastery on a wrong answer', () => {
    const out = updateMastery({ current: 60, correct: false });
    expect(out.score).toBeLessThan(60);
  });

  it('clamps within 0-100', () => {
    const high = updateMastery({ current: 99, correct: true, difficultyValue: 5 });
    const low = updateMastery({ current: 1, correct: false, difficultyValue: 1 });
    expect(high.score).toBeLessThanOrEqual(100);
    expect(low.score).toBeGreaterThanOrEqual(0);
  });

  it('moves faster in the early attempts than later', () => {
    const early = updateMastery({ current: 50, correct: true, attemptsCount: 0 });
    const late = updateMastery({ current: 50, correct: true, attemptsCount: 50 });
    expect(early.score - 50).toBeGreaterThan(late.score - 50);
  });

  it('rewards a correct hard answer more than a correct easy one', () => {
    const hard = updateMastery({ current: 50, correct: true, difficultyValue: 5, attemptsCount: 20 });
    const easy = updateMastery({ current: 50, correct: true, difficultyValue: 1, attemptsCount: 20 });
    expect(hard.score).toBeGreaterThanOrEqual(easy.score);
  });

  it('returns integer scores', () => {
    const out = updateMastery({ current: 37, correct: true, difficultyValue: 3 });
    expect(Number.isInteger(out.score)).toBe(true);
  });
});
