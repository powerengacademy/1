import { describe, it, expect } from 'vitest';
import {
  remainingFromSnapshot,
  isResumable,
  parseSnapshot,
  learningExamKey,
  type LearningExamSnapshot,
} from '../learning-exam-resume';

const base: LearningExamSnapshot = {
  v: 1,
  examAttemptId: 'att1',
  config: { courseId: 'c', paperId: 'p', questionCount: 2, durationSeconds: 9000, passMark: 0.65 },
  questions: [{ id: 'q1', stem: 's', options: ['a', 'b'], topicId: 't', difficulty: 'medium' } as never],
  answers: { q1: 0 },
  flagged: ['q1'],
  startedAtMs: 1_000_000,
};

describe('remainingFromSnapshot', () => {
  it('derives remaining from the absolute start time', () => {
    expect(remainingFromSnapshot(base, 1_000_000)).toBe(9000);
    expect(remainingFromSnapshot(base, 1_000_000 + 60_000)).toBe(8940);
  });
  it('clamps to zero when the clock has run out', () => {
    expect(remainingFromSnapshot(base, 1_000_000 + 9_000_000 + 1)).toBe(0);
  });
});

describe('isResumable (FAIL-SAFE)', () => {
  it('resumes a well-formed, non-expired snapshot', () => {
    expect(isResumable(base, 1_000_000 + 60_000)).toBe(true);
  });
  it('refuses null / empty questions / no attempt / expired', () => {
    expect(isResumable(null, 1_000_000)).toBe(false);
    expect(isResumable({ ...base, questions: [] }, 1_000_000)).toBe(false);
    expect(isResumable({ ...base, examAttemptId: '' }, 1_000_000)).toBe(false);
    expect(isResumable(base, 1_000_000 + 9_000_001)).toBe(false);
  });
});

describe('parseSnapshot', () => {
  it('round-trips a valid snapshot (incl. flagged)', () => {
    expect(parseSnapshot(JSON.stringify(base))).toEqual(base);
  });
  it('defaults flagged to [] for an older snapshot that lacks it', () => {
    const legacy = JSON.stringify({ ...base, flagged: undefined });
    expect(parseSnapshot(legacy)?.flagged).toEqual([]);
  });
  it('rejects corrupt / wrong-version / partial JSON', () => {
    expect(parseSnapshot(null)).toBeNull();
    expect(parseSnapshot('not json')).toBeNull();
    expect(parseSnapshot(JSON.stringify({ ...base, v: 2 }))).toBeNull();
    expect(parseSnapshot(JSON.stringify({ examAttemptId: 'x' }))).toBeNull();
  });
});

describe('learningExamKey', () => {
  it('is stable and distinct per exam instance', () => {
    expect(learningExamKey('/api/x', { paperId: 'a' })).toBe(learningExamKey('/api/x', { paperId: 'a' }));
    expect(learningExamKey('/api/x', { paperId: 'a' })).not.toBe(
      learningExamKey('/api/x', { paperId: 'b' }),
    );
    expect(learningExamKey('/api/mock', { paperId: 'a' })).not.toBe(
      learningExamKey('/api/chapter', { sectionId: 'a' }),
    );
  });
});
