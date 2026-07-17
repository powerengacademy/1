import { describe, expect, it } from 'vitest';
import { MOCK_PASS_THRESHOLD, REQUIRED_MOCKS } from '../readiness';
import {
  buildExamVerdict,
  FULL_SITTING_MIN_QUESTIONS,
  isFullSitting,
  isQualifyingSitting,
  sittingKindOf,
} from '../exam-verdict';

// Every expectation is DERIVED from the readiness constants — if the founder
// moves the bar, these tests (and the copy) move with it, never drift from it.
const qualPct = Math.round(MOCK_PASS_THRESHOLD * 100);

describe('buildExamVerdict bands', () => {
  it('fails below the SOPEEC pass mark', () => {
    const v = buildExamVerdict({ correct: 50, total: 100, score: 0.5, passMark: 0.65, kind: 'paper' });
    expect(v.band).toBe('fail');
    expect(v.detail).toContain('50 of 100 correct');
    expect(v.detail).not.toMatch(/exam-ready|banked/i);
  });

  it('a 65%+ pass below the qualifying line NEVER claims exam-ready — it counts the marks short', () => {
    const v = buildExamVerdict({ correct: 70, total: 100, score: 0.7, passMark: 0.65, kind: 'paper' });
    expect(v.band).toBe('pass');
    // ceil(threshold * 100) correct needed; 70 banked → short by the difference.
    const need = Math.ceil(MOCK_PASS_THRESHOLD * 100 - 1e-9);
    expect(v.qualifyingCorrect).toBe(need);
    expect(v.marksShortOfQualifying).toBe(need - 70);
    expect(v.detail).toContain(`${need - 70} mark`);
    expect(v.detail).toContain(`${qualPct}%`);
    expect(v.detail).toContain(String(REQUIRED_MOCKS));
    expect(v.detail).not.toMatch(/exam-ready/i);
    expect(v.qualifyingCount).toBeNull();
  });

  it('computes the qualifying line correctly on a non-round paper length', () => {
    const total = 97;
    const need = Math.ceil(MOCK_PASS_THRESHOLD * total - 1e-9);
    const v = buildExamVerdict({ correct: 70, total, score: 70 / total, passMark: 0.65, kind: 'paper' });
    expect(v.qualifyingCorrect).toBe(need);
    expect(v.marksShortOfQualifying).toBe(need - 70);
  });

  it('the qualifying line is self-consistent: hitting it qualifies, one under is one short (FP guard)', () => {
    // On a length where threshold*total is an exact integer (e.g. 0.85 * 20 = 17)
    // a naive ceil of the FP product can land one too high — property-check it.
    const total = 20;
    const line = buildExamVerdict({ correct: 0, total, score: 0, passMark: 0.65, kind: 'paper' }).qualifyingCorrect;
    const at = buildExamVerdict({ correct: line, total, score: line / total, passMark: 0.65, kind: 'paper' });
    expect(at.band).toBe('qualifying');
    expect(at.marksShortOfQualifying).toBe(0);
    const under = buildExamVerdict({ correct: line - 1, total, score: (line - 1) / total, passMark: 0.65, kind: 'paper' });
    expect(under.band).not.toBe('qualifying');
    expect(under.marksShortOfQualifying).toBe(1);
  });

  it('exactly at the threshold qualifies with zero marks short', () => {
    const v = buildExamVerdict({
      correct: Math.ceil(MOCK_PASS_THRESHOLD * 100),
      total: 100,
      score: MOCK_PASS_THRESHOLD,
      passMark: 0.65,
      kind: 'paper',
    });
    expect(v.band).toBe('qualifying');
    expect(v.marksShortOfQualifying).toBe(0);
  });
});

describe('buildExamVerdict qualifying credit', () => {
  it('credits qualifying mock k of REQUIRED_MOCKS when the prior count is known', () => {
    const v = buildExamVerdict({
      correct: 90,
      total: 100,
      score: 0.9,
      passMark: 0.65,
      kind: 'paper',
      qualifyingBefore: 2,
    });
    expect(v.band).toBe('qualifying');
    expect(v.qualifyingCount).toBe(3);
    expect(v.mockGateMet).toBe(false);
    expect(v.detail).toContain(`3 of ${REQUIRED_MOCKS}`);
  });

  it('declares the mock gate met at REQUIRED_MOCKS — but never unconditional exam-ready', () => {
    const v = buildExamVerdict({
      correct: 90,
      total: 100,
      score: 0.9,
      passMark: 0.65,
      kind: 'paper',
      qualifyingBefore: REQUIRED_MOCKS - 1,
    });
    expect(v.mockGateMet).toBe(true);
    expect(v.detail).toContain(`${REQUIRED_MOCKS} of ${REQUIRED_MOCKS}`);
    // The green light also needs no holes — the copy must keep that condition.
    expect(v.detail).toMatch(/objective/i);
  });

  it('uses k-free copy when the prior count is unknown', () => {
    const v = buildExamVerdict({ correct: 90, total: 100, score: 0.9, passMark: 0.65, kind: 'paper' });
    expect(v.qualifyingCount).toBeNull();
    expect(v.detail).toContain('banks as a qualifying mock');
    expect(v.detail).toContain(String(REQUIRED_MOCKS));
  });

  it('a whole-class 85%+ never banks — it points at single-paper sittings', () => {
    const v = buildExamVerdict({
      correct: 90,
      total: 100,
      score: 0.9,
      passMark: 0.65,
      kind: 'class',
      qualifyingBefore: 4,
    });
    expect(v.band).toBe('qualifying');
    expect(v.qualifyingCount).toBeNull();
    expect(v.detail).toContain('single-paper');
    expect(v.detail).not.toContain('banked.');
  });

  it('a chapter check never banks regardless of score', () => {
    const v = buildExamVerdict({ correct: 14, total: 15, score: 14 / 15, passMark: 0.65, kind: 'chapter' });
    expect(v.qualifyingCount).toBeNull();
    expect(v.mockGateMet).toBe(false);
    expect(v.detail).toContain(`don't bank`);
    expect(v.detail).toContain(String(REQUIRED_MOCKS));
  });
});

describe('sitting classifiers', () => {
  it('classifies per-paper timed rows as qualifying-capable full sittings', () => {
    const row = { paperId: 'p1', totalQuestions: 100, durationSeconds: 5400, score: MOCK_PASS_THRESHOLD };
    expect(isFullSitting(row)).toBe(true);
    expect(isQualifyingSitting(row)).toBe(true);
    expect(sittingKindOf(row)).toBe('paper');
  });

  it('a sub-threshold or untimed per-paper row is not qualifying', () => {
    expect(
      isQualifyingSitting({ paperId: 'p1', totalQuestions: 100, durationSeconds: 5400, score: MOCK_PASS_THRESHOLD - 0.01 }),
    ).toBe(false);
    expect(
      isQualifyingSitting({ paperId: 'p1', totalQuestions: 100, durationSeconds: 0, score: 0.95 }),
    ).toBe(false);
  });

  it('excludes short paper_id-null chapter exams from full sittings', () => {
    const chapter = { paperId: null, totalQuestions: 15, durationSeconds: 900, score: 0.9 };
    expect(isFullSitting(chapter)).toBe(false);
    expect(isQualifyingSitting(chapter)).toBe(false);
    expect(sittingKindOf(chapter)).toBe('chapter');
  });

  it('admits the whole-class full sim at/above the question floor', () => {
    const sim = { paperId: null, totalQuestions: FULL_SITTING_MIN_QUESTIONS, durationSeconds: 3600, score: 0.7 };
    expect(isFullSitting(sim)).toBe(true);
    expect(sittingKindOf(sim)).toBe('class');
  });
});
