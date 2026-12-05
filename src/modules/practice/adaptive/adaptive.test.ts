import { describe, expect, it } from 'vitest';
import type { PublicQuestion } from '@/contracts';
import { SAMPLE_QUESTIONS } from '../sample-bank';
import { orderByZpd, selectNextQuestion, targetDifficulty } from './select';
import { updateMastery } from './mastery';

/** Minimal PublicQuestion for the weak-first selection tests (topic + difficulty only matter). */
function pq(id: string, topicId: string, difficultyValue: number): PublicQuestion {
  return {
    id,
    topicId,
    courseId: 'c0000000-0000-4000-8000-000000000000',
    classLevel: '4th',
    stem: `Q ${id}`,
    options: ['a', 'b', 'c', 'd'],
    difficulty: difficultyValue <= 2 ? 'easy' : difficultyValue >= 4 ? 'hard' : 'medium',
    difficultyValue,
    tags: [],
    verificationStatus: 'human_verified',
    verifiedAt: null,
    status: 'published',
    locale: 'en',
    createdAt: '2026-01-01T00:00:00+00:00',
    updatedAt: '2026-01-01T00:00:00+00:00',
  } as PublicQuestion;
}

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

  it('is reproducible for the same rng, but varies across sessions among equal-ZPD ties', () => {
    const fixed = () => 0.42;
    const a = selectNextQuestion({ questions: SAMPLE_QUESTIONS, masteryScore: 33, rng: fixed });
    const b = selectNextQuestion({ questions: SAMPLE_QUESTIONS, masteryScore: 33, rng: fixed });
    expect(a!.id).toBe(b!.id);

    // Many questions at one difficulty: different sessions must not all get the same one.
    const ties: PublicQuestion[] = Array.from({ length: 10 }, (_, i) => ({
      ...SAMPLE_QUESTIONS[0]!,
      id: `tie-${i}`,
      difficultyValue: 2,
    }));
    const picks = new Set(
      [0.01, 0.15, 0.35, 0.55, 0.75, 0.95].map(
        (r) => selectNextQuestion({ questions: ties, masteryScore: 25, rng: () => r })!.id,
      ),
    );
    expect(picks.size).toBeGreaterThan(3);
  });

  it('serves the freshest tier first (Cold Read memory across sessions)', () => {
    const pool: PublicQuestion[] = Array.from({ length: 6 }, (_, i) => ({
      ...SAMPLE_QUESTIONS[0]!,
      id: `f-${i}`,
      difficultyValue: 3,
    }));
    const freshnessById = { 'f-0': 3, 'f-1': 3, 'f-2': 2, 'f-3': 0, 'f-4': 3, 'f-5': 1 };
    for (const r of [0.1, 0.5, 0.9]) {
      const q = selectNextQuestion({ questions: pool, masteryScore: 50, freshnessById, rng: () => r });
      expect(q!.id).toBe('f-3');
    }
    // Once the never-seen one is used this session, the faded one is next.
    const next = selectNextQuestion({
      questions: pool,
      masteryScore: 50,
      freshnessById,
      seenIds: ['f-3'],
      rng: () => 0.5,
    });
    expect(next!.id).toBe('f-5');
  });
});

describe('selectNextQuestion — weak-first turn-to-turn (C2a)', () => {
  const WEAK = 'topic-weak';
  const STRONG = 'topic-strong';
  // A mixed-topic pool: a strong topic and a weak topic, each with a spread of
  // difficulties so ZPD has room to choose within a topic.
  const pool: PublicQuestion[] = [
    pq('q-strong-1', STRONG, 1),
    pq('q-strong-5', STRONG, 5),
    pq('q-weak-1', WEAK, 1),
    pq('q-weak-3', WEAK, 3),
    pq('q-weak-5', WEAK, 5),
  ];

  it('steers to the weakest TOUCHED topic before ZPD-matching within it', () => {
    const picked = selectNextQuestion({
      questions: pool,
      masteryScore: 50,
      masteryByTopic: { [STRONG]: 90, [WEAK]: 20 },
    });
    // WEAK is the weakest touched topic → the pick must come from WEAK...
    expect(picked!.topicId).toBe(WEAK);
    // ...and ZPD for mastery 20 targets ~2.12, so difficulty-3 is closest among
    // the weak topic's {1,3,5} (|3-2.12|=0.88 < |1-2.12|=1.12).
    expect(picked!.id).toBe('q-weak-3');
  });

  it('re-steers when the weakest topic changes (as its mastery rises)', () => {
    // Now WEAK has been drilled up above STRONG — STRONG becomes the target.
    const picked = selectNextQuestion({
      questions: pool,
      masteryScore: 50,
      masteryByTopic: { [STRONG]: 30, [WEAK]: 85 },
    });
    expect(picked!.topicId).toBe(STRONG);
  });

  it('ignores UNtouched topics (no reading to call weak) and uses global ZPD', () => {
    // Neither topic is in the map → no touched topic → pure ZPD across the pool.
    const target = targetDifficulty(100); // ~5
    const picked = selectNextQuestion({
      questions: pool,
      masteryScore: 100,
      masteryByTopic: {},
    });
    // Pure ZPD at high mastery picks a difficulty-5 question (either topic).
    expect(Math.abs(picked!.difficultyValue - target)).toBeLessThanOrEqual(0.5);
  });

  it('still avoids already-seen questions under weak-first', () => {
    const first = selectNextQuestion({
      questions: pool,
      masteryScore: 50,
      masteryByTopic: { [STRONG]: 90, [WEAK]: 20 },
    })!;
    const second = selectNextQuestion({
      questions: pool,
      masteryScore: 50,
      masteryByTopic: { [STRONG]: 90, [WEAK]: 20 },
      seenIds: [first.id],
    })!;
    expect(second.id).not.toBe(first.id);
    // Still within the weak topic while unseen weak questions remain.
    expect(second.topicId).toBe(WEAK);
  });

  it('matches pure-ZPD behaviour when no mastery map is supplied (unchanged path)', () => {
    const withMap = selectNextQuestion({ questions: pool, masteryScore: 50 });
    const withoutMap = selectNextQuestion({ questions: pool, masteryScore: 50 });
    expect(withMap!.id).toBe(withoutMap!.id);
  });

  it('is deterministic under weak-first for the same inputs', () => {
    const a = selectNextQuestion({
      questions: pool,
      masteryScore: 40,
      masteryByTopic: { [STRONG]: 70, [WEAK]: 25 },
    });
    const b = selectNextQuestion({
      questions: pool,
      masteryScore: 40,
      masteryByTopic: { [STRONG]: 70, [WEAK]: 25 },
    });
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
