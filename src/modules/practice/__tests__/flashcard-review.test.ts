import { describe, it, expect } from 'vitest';
import { SM2 } from '@/contracts';
import { buildFlashcardReviewInput } from '../persistence-db';

describe('buildFlashcardReviewInput (Cards-mode SM-2 mapping)', () => {
  it('uses SM-2 defaults for a never-seen card', () => {
    expect(buildFlashcardReviewInput('q1', 't1', 4, undefined)).toEqual({
      questionId: 'q1',
      topicId: 't1',
      grade: 4,
      isCorrect: true,
      ease: SM2.DEFAULT_EASE,
      intervalDays: 0,
      reps: 0,
      lapses: 0,
    });
  });

  it('carries an existing card state forward', () => {
    const r = buildFlashcardReviewInput('q1', 't1', 5, {
      ease: 2.6,
      interval_days: 10,
      reps: 3,
      lapses: 1,
    });
    expect(r).toMatchObject({ ease: 2.6, intervalDays: 10, reps: 3, lapses: 1, isCorrect: true });
  });

  it('treats grade < 3 as a lapse (not recalled), >= 3 as recalled', () => {
    expect(buildFlashcardReviewInput('q', 't', 1, undefined).isCorrect).toBe(false);
    expect(buildFlashcardReviewInput('q', 't', 3, undefined).isCorrect).toBe(true);
    expect(buildFlashcardReviewInput('q', 't', 5, undefined).isCorrect).toBe(true);
  });
});
