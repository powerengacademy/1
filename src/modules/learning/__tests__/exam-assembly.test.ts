import { describe, expect, it } from 'vitest';
import type { Question } from '@/contracts';
import {
  allocateByWeight,
  assembleChapterExam,
  assembleMockExam,
  sampleSpread,
  shuffle,
} from '../exam-assembly';

/** Deterministic RNG (mulberry32) so assembly tests are reproducible. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function q(id: string, topicId: string, difficultyValue = 3): Question {
  return {
    id,
    topicId,
    courseId: 'course-1',
    classLevel: '4th',
    stem: `stem ${id}`,
    options: ['a', 'b', 'c', 'd'],
    answerIndex: 0,
    explanation: 'because',
    difficulty: 'medium',
    difficultyValue,
    tags: [],
    verificationStatus: 'draft',
    verifiedBy: null,
    verifiedAt: null,
    authorId: null,
    status: 'draft',
    locale: 'en',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

const pool = (topic: string, n: number) => Array.from({ length: n }, (_, i) => q(`${topic}-${i}`, topic));

describe('allocateByWeight', () => {
  it('allocates proportionally and sums to the target', () => {
    const a = allocateByWeight(
      [
        { key: 'K', weight: 30, available: 100 },
        { key: 'B', weight: 10, available: 100 },
      ],
      40,
    );
    expect(a.K).toBe(30);
    expect(a.B).toBe(10);
  });
  it('never exceeds availability and redistributes the remainder', () => {
    const a = allocateByWeight(
      [
        { key: 'K', weight: 30, available: 5 },
        { key: 'B', weight: 10, available: 100 },
      ],
      40,
    );
    expect(a.K).toBe(5); // capped
    expect((a.K ?? 0) + (a.B ?? 0)).toBe(40); // remainder went to B
  });
  it('caps at total capacity when undersupplied', () => {
    const a = allocateByWeight(
      [
        { key: 'K', weight: 1, available: 3 },
        { key: 'B', weight: 1, available: 2 },
      ],
      100,
    );
    expect((a.K ?? 0) + (a.B ?? 0)).toBe(5);
  });
});

describe('shuffle', () => {
  it('is a permutation and deterministic given the rng', () => {
    const src = ['a', 'b', 'c', 'd', 'e'];
    const s1 = shuffle(src, rng(1));
    const s2 = shuffle(src, rng(1));
    expect(s1).toEqual(s2);
    expect([...s1].sort()).toEqual([...src].sort());
  });
});

describe('sampleSpread', () => {
  it('returns exactly count and spreads across objectives', () => {
    const qs = [...pool('t1', 5), ...pool('t2', 5)];
    const picked = sampleSpread(qs, 4, rng(2));
    expect(picked).toHaveLength(4);
    const topics = new Set(picked.map((p) => p.topicId));
    expect(topics.size).toBe(2); // both objectives represented
  });
  it('returns all when count exceeds pool', () => {
    expect(sampleSpread(pool('t1', 3), 10, rng(3))).toHaveLength(3);
  });
});

describe('assembleChapterExam', () => {
  it('stays within the supplied (topic) pool', () => {
    const qs = [...pool('obj1', 4), ...pool('obj2', 4)];
    const exam = assembleChapterExam(qs, 6, rng(4));
    expect(exam).toHaveLength(6);
    for (const e of exam) expect(['obj1', 'obj2']).toContain(e.topicId);
  });
});

describe('assembleMockExam', () => {
  it('samples sections in proportion to weight', () => {
    const m = assembleMockExam(
      [
        { sectionKey: 'K', weight: 30, questions: pool('K', 50) },
        { sectionKey: 'B', weight: 10, questions: pool('B', 50) },
      ],
      40,
      rng(5),
    );
    expect(m.assembled).toBe(40);
    expect(m.allocation.K).toBe(30);
    expect(m.allocation.B).toBe(10);
  });
  it('never assembles more than available', () => {
    const m = assembleMockExam(
      [{ sectionKey: 'K', weight: 1, questions: pool('K', 8) }],
      100,
      rng(6),
    );
    expect(m.assembled).toBe(8);
  });
});
