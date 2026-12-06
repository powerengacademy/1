import { describe, expect, it } from 'vitest';
import type { Question } from '@/contracts';
import { seededRng } from '@/modules/practice/exposure';
import { apportion, buildSet, interleave, SET_RULES, type SetInput, type SetSection } from '../sets';

function q(id: string, topicId: string): Question {
  return {
    id,
    topicId,
    courseId: 'c',
    classLevel: '4th',
    stem: `stem ${id}`,
    options: ['a', 'b', 'c', 'd'],
    answerIndex: 0,
    explanation: 'because',
    difficulty: 'medium',
    difficultyValue: 0.5,
    tags: [],
    conceptTag: null,
    verificationStatus: 'human_verified',
    verifiedBy: null,
    verifiedAt: null,
    authorId: null,
    status: 'published',
    locale: 'en',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  } as Question;
}

function section(id: string, weight: number, n: number): SetSection {
  return { id, title: `Section ${id}`, weight, questions: Array.from({ length: n }, (_, i) => q(`${id}${i}`, `t-${id}`)) };
}

const SECTIONS = [section('a', 0.5, 60), section('b', 0.3, 60), section('c', 0.2, 60)];

function input(over: Partial<SetInput> = {}): SetInput {
  return {
    sections: SECTIONS,
    estimates: [],
    due: [],
    userId: null,
    exposure: new Map(),
    nowMs: Date.UTC(2026, 11, 5),
    rng: seededRng('t'),
    ...over,
  };
}

describe('apportion', () => {
  it('splits by score and sums to the total', () => {
    const out = apportion(new Map([['a', 5], ['b', 3], ['c', 2]]), 30, new Map());
    expect([...out.values()].reduce((s, x) => s + x, 0)).toBe(30);
    expect(out.get('a')).toBe(15);
  });
  it('redistributes past a cap', () => {
    const out = apportion(new Map([['a', 9], ['b', 1]]), 10, new Map([['a', 4]]));
    expect(out.get('a')).toBe(4);
    expect(out.get('b')).toBe(6);
  });
});

describe('interleave', () => {
  it('avoids back-to-back sections when possible', () => {
    const items = [...'aaabbbccc'].map((s, i) => ({ sectionId: s, i }));
    const out = interleave(items, seededRng('x'));
    for (let i = 1; i < out.length; i++) expect(out[i]!.sectionId).not.toBe(out[i - 1]!.sectionId);
  });
});

describe('buildSet', () => {
  it('first reading: 30 unique questions spread across every section', () => {
    const set = buildSet('first', input());
    expect(set).toHaveLength(SET_RULES.FIRST_SIZE);
    expect(new Set(set.map((s) => s.question.id)).size).toBe(30);
    for (const id of ['a', 'b', 'c']) expect(set.some((s) => s.sectionId === id)).toBe(true);
  });

  it('today: folds in at most REVIEW_PER_SET due reviews, never duplicates', () => {
    const due = SECTIONS[0]!.questions.slice(0, 40).map((x) => x.id);
    const set = buildSet('today', input({ due }));
    expect(set).toHaveLength(SET_RULES.TODAY_SIZE);
    expect(set.filter((s) => s.review)).toHaveLength(SET_RULES.REVIEW_PER_SET);
    expect(new Set(set.map((s) => s.question.id)).size).toBe(set.length);
  });

  it('today: a half-done day gets a set the size of what is left, reviews in proportion', () => {
    const due = SECTIONS[0]!.questions.slice(0, 40).map((x) => x.id);
    const set = buildSet('today', input({ due }), { size: 9 });
    expect(set).toHaveLength(9);
    expect(set.filter((s) => s.review)).toHaveLength(4); // 12 × 9/30, rounded
  });

  it('today: leans toward the weak or unmeasured section', () => {
    const estimates = [
      { id: 'a', title: 'A', weight: 0.5, evidence: 40, rate: 90, measured: true },
      { id: 'b', title: 'B', weight: 0.3, evidence: 40, rate: 85, measured: true },
      { id: 'c', title: 'C', weight: 0.2, evidence: 0, rate: null, measured: false },
    ];
    const set = buildSet('today', input({ estimates }));
    const count = (id: string) => set.filter((s) => s.sectionId === id).length;
    // Section c is 20% of the paper but unmeasured: it gets well over its weight
    // (up to the per-section cap), and at least as much as the strong heavy section.
    expect(count('c')).toBeGreaterThan(0.2 * set.length);
    expect(count('c')).toBeGreaterThanOrEqual(count('a'));
  });

  it('section: only that section, its reviews first', () => {
    const due = [SECTIONS[1]!.questions[0]!.id, SECTIONS[0]!.questions[0]!.id];
    const set = buildSet('section', input({ due }), { sectionId: 'b' });
    expect(set.every((s) => s.sectionId === 'b')).toBe(true);
    expect(set[0]!.review).toBe(true);
    expect(set).toHaveLength(SET_RULES.SECTION_SIZE);
  });

  it('serves never-seen questions before seen ones', () => {
    const exposure = new Map(
      SECTIONS.flatMap((s) => s.questions.slice(0, 50)).map((x) => [
        x.id,
        { seen: 1, lastSeenMs: Date.UTC(2026, 11, 4), lastCorrect: true, inMock: false },
      ]),
    );
    const set = buildSet('mixed', input({ exposure }));
    expect(set.every((s) => !exposure.has(s.question.id))).toBe(true);
  });
});
