import { describe, expect, it } from 'vitest';
import type { Question } from '@/contracts';
import { groupMockPools, type MockPoolSection } from '../mock-pools';
import { sectionWeightFraction } from '../weightings';

/**
 * groupMockPools is the PURE replacement for loadMockPaperPools' old two-
 * queries-per-section loop: given the flat objective + question rows of the new
 * two-query fetch, it must regroup into exactly the per-section pool shape the
 * per-section queries used to produce.
 */

function q(id: string, topicId: string): Question {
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
    difficultyValue: 3,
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

const obj = (id: string, sectionId: string | null) => ({ id, parent_topic_id: sectionId });

// '4A' has real weightings: K = 15/100, B = 10/100 (weightings.ts).
const SECTIONS: MockPoolSection[] = [
  { id: 's-k', title: 'K. Boilers' },
  { id: 's-b', title: 'B. Chemistry and Thermodynamics' },
  { id: 's-empty', title: 'D. Plant and Fire Safety' }, // objectives, no questions
  { id: 's-bare', title: 'E. Electricity' }, // no objectives at all
  { id: 's-odd', title: 'Unlabelled section' }, // unparseable key
];

const OBJECTIVES = [
  obj('o-k1', 's-k'),
  obj('o-k2', 's-k'),
  obj('o-b1', 's-b'),
  obj('o-empty', 's-empty'),
  obj('o-odd', 's-odd'),
];

const QUESTIONS = [
  q('q1', 'o-k1'),
  q('q2', 'o-k2'),
  q('q3', 'o-k1'),
  q('q4', 'o-b1'),
  q('q5', 'o-odd'),
  q('q-stray', 'o-not-in-this-paper'), // must be dropped, not mis-pooled
];

describe('groupMockPools', () => {
  it('groups questions to their section via the objective mapping, in section order', () => {
    const pools = groupMockPools('4A', SECTIONS, OBJECTIVES, QUESTIONS);
    expect(pools.map((p) => p.sectionKey)).toEqual(['K', 'B', 's-odd']);
    expect(pools[0]?.questions.map((x) => x.id)).toEqual(['q1', 'q2', 'q3']);
    expect(pools[1]?.questions.map((x) => x.id)).toEqual(['q4']);
  });

  it('skips a section with no objectives and a section whose objectives have no questions', () => {
    const pools = groupMockPools('4A', SECTIONS, OBJECTIVES, QUESTIONS);
    const keys = pools.map((p) => p.sectionKey);
    expect(keys).not.toContain('D'); // s-empty: objectives but no questions
    expect(keys).not.toContain('E'); // s-bare: no objectives
  });

  it('drops questions whose topic is not one of the paper objectives', () => {
    const pools = groupMockPools('4A', SECTIONS, OBJECTIVES, QUESTIONS);
    const allIds = pools.flatMap((p) => p.questions.map((x) => x.id));
    expect(allIds).not.toContain('q-stray');
  });

  it('uses the real weighting fraction for a recognized paper/section', () => {
    const pools = groupMockPools('4A', SECTIONS, OBJECTIVES, QUESTIONS);
    expect(pools[0]?.weight).toBe(sectionWeightFraction('4A', 'K'));
    expect(pools[0]?.weight).toBeCloseTo(0.15);
    expect(pools[1]?.weight).toBeCloseTo(0.1);
  });

  it('falls back to the section id as key and an equal share of ALL sections when the title has no key', () => {
    const pools = groupMockPools('4A', SECTIONS, OBJECTIVES, QUESTIONS);
    const odd = pools.find((p) => p.sectionKey === 's-odd');
    // Denominator is the FULL section list (5), including the skipped ones —
    // the historical behavior of the per-section loop.
    expect(odd?.weight).toBeCloseTo(1 / 5);
  });

  it('falls back to an equal share for an UNKNOWN paper code even with a parsed key', () => {
    const pools = groupMockPools('ZZ99', SECTIONS, OBJECTIVES, QUESTIONS);
    const k = pools.find((p) => p.sectionKey === 'K');
    expect(k?.weight).toBeCloseTo(1 / 5);
  });

  it('ignores defensive null-parent objective rows and returns [] for empty inputs', () => {
    expect(groupMockPools('4A', [], [], [])).toEqual([]);
    const pools = groupMockPools(
      '4A',
      [{ id: 's-k', title: 'K. Boilers' }],
      [obj('o-k1', null)],
      [q('q1', 'o-k1')],
    );
    expect(pools).toEqual([]);
  });
});
