import { describe, expect, it } from 'vitest';
import type { Question } from '@/contracts';
import { assembleBoundedExam, boundedPracticePool } from '../sampling';

const mk = (id: string, topicId: string): Question =>
  ({ id, topicId }) as unknown as Question;

// A bank of 200 questions spread across 10 topics.
const BANK: Question[] = Array.from({ length: 200 }, (_, i) =>
  mk(`q${i}`, `topic${i % 10}`),
);

describe('assembleBoundedExam', () => {
  it('caps the exam to exactly `count` when the bank is larger', () => {
    const exam = assembleBoundedExam(BANK, 100);
    expect(exam).toHaveLength(100);
  });

  it('never returns duplicates and only returns questions from the bank', () => {
    const exam = assembleBoundedExam(BANK, 100);
    const ids = new Set(exam.map((q) => q.id));
    expect(ids.size).toBe(exam.length);
    const bankIds = new Set(BANK.map((q) => q.id));
    expect(exam.every((q) => bankIds.has(q.id))).toBe(true);
  });

  it('spreads across topics (topic-balanced), not all from one topic', () => {
    const exam = assembleBoundedExam(BANK, 50);
    const topics = new Set(exam.map((q) => q.topicId));
    expect(topics.size).toBeGreaterThan(1);
  });

  it('returns the whole (shuffled) bank when it is smaller than `count`', () => {
    const small = BANK.slice(0, 6);
    const exam = assembleBoundedExam(small, 100);
    expect(exam).toHaveLength(6);
    expect(new Set(exam.map((q) => q.id))).toEqual(new Set(small.map((q) => q.id)));
  });

  it('handles a zero/negative count safely', () => {
    expect(assembleBoundedExam(BANK, 0)).toEqual([]);
  });
});

describe('boundedPracticePool', () => {
  it('caps the pool to `max` when the bank is larger', () => {
    expect(boundedPracticePool(BANK, 60)).toHaveLength(60);
  });

  it('returns the set unchanged when it already fits', () => {
    const small = BANK.slice(0, 20);
    expect(boundedPracticePool(small, 60)).toBe(small);
  });

  it('only returns questions from the bank, no duplicates', () => {
    const pool = boundedPracticePool(BANK, 60);
    const ids = new Set(pool.map((q) => q.id));
    expect(ids.size).toBe(60);
    const bankIds = new Set(BANK.map((q) => q.id));
    expect(pool.every((q) => bankIds.has(q.id))).toBe(true);
  });
});
