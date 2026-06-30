import { describe, it, expect } from 'vitest';
import { remainingFromSnapshot, isResumable, parseSnapshot, type ExamSnapshot } from '../exam-resume';

const base: ExamSnapshot = {
  v: 1,
  attemptId: 'a1',
  startedAtMs: 1_000_000,
  durationSeconds: 9000, // 2.5h
  questions: [{ id: 'q1', stem: 's', options: ['a', 'b'], topicId: 't', difficulty: 'medium' } as never],
  answers: { q1: 0 },
  flagged: ['q1'],
  index: 0,
};

describe('remainingFromSnapshot', () => {
  it('derives remaining from the absolute start time', () => {
    expect(remainingFromSnapshot(base, 1_000_000)).toBe(9000); // just started
    expect(remainingFromSnapshot(base, 1_000_000 + 60_000)).toBe(8940); // 60s later
  });
  it('clamps to zero when the clock has run out', () => {
    expect(remainingFromSnapshot(base, 1_000_000 + 9000_000 + 5000)).toBe(0);
  });
});

describe('isResumable (FAIL-SAFE)', () => {
  it('resumes a well-formed, non-expired snapshot', () => {
    expect(isResumable(base, 1_000_000 + 60_000)).toBe(true);
  });
  it('refuses null / empty questions / no attempt', () => {
    expect(isResumable(null, 1_000_000)).toBe(false);
    expect(isResumable({ ...base, questions: [] }, 1_000_000)).toBe(false);
    expect(isResumable({ ...base, attemptId: '' }, 1_000_000)).toBe(false);
  });
  it('refuses an expired snapshot (clock ran out while away)', () => {
    expect(isResumable(base, 1_000_000 + 9000_000 + 1)).toBe(false);
  });
});

describe('parseSnapshot', () => {
  it('round-trips a valid snapshot', () => {
    expect(parseSnapshot(JSON.stringify(base))).toEqual(base);
  });
  it('rejects corrupt / wrong-version / partial JSON', () => {
    expect(parseSnapshot(null)).toBeNull();
    expect(parseSnapshot('not json')).toBeNull();
    expect(parseSnapshot(JSON.stringify({ ...base, v: 2 }))).toBeNull();
    expect(parseSnapshot(JSON.stringify({ attemptId: 'a' }))).toBeNull();
  });
});
