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

describe('Cold Read priority in assembly', () => {
  // 4 objectives × 10 questions; ids ending 0-2 are "never seen" (priority 0).
  const pool: Question[] = [];
  for (const t of ['t1', 't2', 't3', 't4'])
    for (let i = 0; i < 10; i++) pool.push(q(`${t}-${i}`, t));
  const priority = (x: Question) => (Number(x.id.split('-')[1]) < 3 ? 0 : 1);

  it('sampleSpread takes never-seen questions first and keeps objective coverage', () => {
    for (let run = 0; run < 5; run++) {
      const out = sampleSpread(pool, 12, Math.random, priority);
      expect(out).toHaveLength(12);
      expect(out.every((x) => priority(x) === 0)).toBe(true);
      expect(new Set(out.map((x) => x.topicId)).size).toBe(4);
    }
  });

  it('assembleMockExam threads the priority into every section', () => {
    const a = assembleMockExam(
      [
        { sectionKey: 'A', weight: 1, questions: pool.filter((x) => x.topicId < 't3') },
        { sectionKey: 'B', weight: 1, questions: pool.filter((x) => x.topicId >= 't3') },
      ],
      12,
      Math.random,
      priority,
    );
    expect(a.assembled).toBe(12);
    expect(a.questions.every((x) => priority(x) === 0)).toBe(true);
  });
});

describe('variant families', () => {
  it('never puts two number-variants of one item on the same paper', () => {
    const pool: Question[] = [];
    for (let i = 0; i < 20; i++) {
      const x = q(`v-${i}`, `t${i % 4}`);
      pool.push({ ...x, tags: i < 8 ? ['variant:fam-a'] : [] });
    }
    for (let run = 0; run < 10; run++) {
      const out = sampleSpread(pool, 13, Math.random);
      expect(out.filter((x) => x.tags.includes('variant:fam-a')).length).toBeLessThanOrEqual(1);
      const mock = assembleMockExam(
        [
          { sectionKey: 'A', weight: 1, questions: pool.slice(0, 10) },
          { sectionKey: 'B', weight: 1, questions: pool.slice(10).concat(pool.slice(0, 4).map((p) => ({ ...p, id: p.id + 'b' }))) },
        ],
        12,
      );
      expect(mock.questions.filter((x) => x.tags.includes('variant:fam-a')).length).toBeLessThanOrEqual(1);
    }
  });
});
