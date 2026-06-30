import { describe, expect, it } from 'vitest';
import type { Mastery, Topic } from '@/contracts';
import { joinTopicMastery, summarizeMastery, weakestFirst } from '../mastery';

const topic = (id: string, title: string, sortOrder = 0): Topic => ({
  id,
  courseId: 'c0000000-0000-0000-0000-000000000000',
  paperId: null,
  parentTopicId: null,
  slug: title.toLowerCase().replace(/\s+/g, '-'),
  title,
  description: null,
  weight: null,
  sortOrder,
  createdAt: '2026-01-01T00:00:00+00:00',
  updatedAt: '2026-01-01T00:00:00+00:00',
});

const mastery = (topicId: string, score: number): Mastery => ({
  id: `m-${topicId}`,
  userId: 'u0000000-0000-0000-0000-000000000000',
  topicId,
  score,
  attemptsCount: 5,
  lastPracticedAt: '2026-01-01T00:00:00+00:00',
  updatedAt: '2026-01-01T00:00:00+00:00',
});

const T1 = '11111111-1111-1111-1111-111111111111';
const T2 = '22222222-2222-2222-2222-222222222222';
const T3 = '33333333-3333-3333-3333-333333333333';

describe('joinTopicMastery', () => {
  it('defaults unpracticed topics to score 0 / not practiced', () => {
    const joined = joinTopicMastery([topic(T1, 'A'), topic(T2, 'B')], [mastery(T1, 70)]);
    expect(joined).toHaveLength(2);
    expect(joined[0]).toMatchObject({ topicId: T1, score: 70, practiced: true });
    expect(joined[1]).toMatchObject({ topicId: T2, score: 0, practiced: false });
  });

  it('clamps out-of-range mastery scores', () => {
    const joined = joinTopicMastery([topic(T1, 'A')], [mastery(T1, 140)]);
    expect(joined[0]!.score).toBe(100);
  });

  it('returns an empty array for no topics (empty content state)', () => {
    expect(joinTopicMastery([], [])).toEqual([]);
  });
});

describe('summarizeMastery', () => {
  it('averages across ALL topics (untouched count as 0)', () => {
    const joined = joinTopicMastery(
      [topic(T1, 'A'), topic(T2, 'B'), topic(T3, 'C')],
      [mastery(T1, 90), mastery(T2, 30)],
    );
    const s = summarizeMastery(joined);
    // (90 + 30 + 0) / 3 = 40
    expect(s.averageMastery).toBe(40);
    // practiced average = (90 + 30) / 2 = 60
    expect(s.practicedAverage).toBe(60);
    expect(s.practicedCount).toBe(2);
    expect(s.topicCount).toBe(3);
  });

  it('identifies the weakest topic (lowest score, including untouched)', () => {
    const joined = joinTopicMastery(
      [topic(T1, 'A'), topic(T2, 'B'), topic(T3, 'C')],
      [mastery(T1, 90), mastery(T2, 30)],
    );
    const s = summarizeMastery(joined);
    expect(s.weakestTopic?.topicId).toBe(T3); // untouched = 0
    expect(s.weakestTopic?.score).toBe(0);
  });

  it('picks the first unmastered topic in syllabus order as next', () => {
    const joined = joinTopicMastery(
      [topic(T1, 'A'), topic(T2, 'B'), topic(T3, 'C')],
      [mastery(T1, 95), mastery(T2, 50)],
    );
    const s = summarizeMastery(joined);
    expect(s.nextUnmasteredTopic?.topicId).toBe(T2); // T1 is mastered (>=80)
  });

  it('counts mastered and weak topics by the shared thresholds', () => {
    const joined = joinTopicMastery(
      [topic(T1, 'A'), topic(T2, 'B'), topic(T3, 'C')],
      [mastery(T1, 85), mastery(T2, 49), mastery(T3, 80)],
    );
    const s = summarizeMastery(joined);
    expect(s.masteredCount).toBe(2); // 85, 80
    expect(s.weakCount).toBe(1); // 49 < 50
    expect(s.examReady).toBe(false); // avg = 71.3
  });

  it('reports exam-ready when the all-topic average clears the bar', () => {
    const joined = joinTopicMastery([topic(T1, 'A'), topic(T2, 'B')], [mastery(T1, 90), mastery(T2, 80)]);
    const s = summarizeMastery(joined);
    expect(s.averageMastery).toBe(85);
    expect(s.examReady).toBe(true);
    expect(s.nextUnmasteredTopic).toBeNull(); // both mastered
  });

  it('handles the empty-content case without dividing by zero', () => {
    const s = summarizeMastery([]);
    expect(s.averageMastery).toBe(0);
    expect(s.practicedAverage).toBe(0);
    expect(s.weakestTopic).toBeNull();
    expect(s.nextUnmasteredTopic).toBeNull();
    expect(s.examReady).toBe(false);
  });

  it('breaks weakest-topic ties deterministically by title', () => {
    const joined = joinTopicMastery(
      [topic(T1, 'Zebra'), topic(T2, 'Alpha')],
      [mastery(T1, 20), mastery(T2, 20)],
    );
    const s = summarizeMastery(joined);
    expect(s.weakestTopic?.title).toBe('Alpha');
  });
});

describe('weakestFirst', () => {
  it('sorts topics ascending by score', () => {
    const joined = joinTopicMastery(
      [topic(T1, 'A'), topic(T2, 'B'), topic(T3, 'C')],
      [mastery(T1, 90), mastery(T2, 10), mastery(T3, 50)],
    );
    const sorted = weakestFirst(joined);
    expect(sorted.map((t) => t.score)).toEqual([10, 50, 90]);
  });

  it('does not mutate the input array', () => {
    const joined = joinTopicMastery([topic(T1, 'A'), topic(T2, 'B')], [mastery(T1, 90), mastery(T2, 10)]);
    const before = joined.map((t) => t.score);
    weakestFirst(joined);
    expect(joined.map((t) => t.score)).toEqual(before);
  });
});
