import { describe, expect, it } from 'vitest';
import { buildMock } from '@/coach/mocks';
import { newLearner } from '@/coach/learner';
import { paper3A2 } from './setup-3a2';

const { course } = paper3A2;

// SOPEEC publishes no per-section split; these are the published Power Engineering 101 counts
// (founder 2026-12-08: weight mocks by the exam, not by textbook pages).
const EXAM_3A2: Record<string, number> = {
  ch1: 5, ch2: 3, ch3: 19, ch4: 6, ch5: 4, ch6: 4, ch7: 7, ch8: 7, ch9: 7, ch10: 6, ch11: 8, ch12: 5, ch13: 13, ch14: 5, ch15: 1,
};

describe('3A2 exam weights', () => {
  it('weights each chapter by its questions on the real paper, not its pages', () => {
    const got = Object.fromEntries(course.chapters.map((c) => [c.id, Math.round(c.weight * 100)]));
    expect(got).toEqual(EXAM_3A2);
  });

  it('builds a 100-question mock with each chapter at its exam count', () => {
    const state = newLearner(course, 'u', null, 60);
    const mock = buildMock(course, state, { learnerKey: 'u', number: 1, length: 100 });
    expect(mock.questionIds).toHaveLength(100);
    expect(mock.byChapter).toEqual(EXAM_3A2);
  });
});
