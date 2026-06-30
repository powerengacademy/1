import { describe, expect, it } from 'vitest';
import {
  DIAGNOSTIC_QUESTIONS,
  diagnosticTopicSlugs,
  isCorrect,
  scoreDiagnostic,
  type DiagnosticAnswer,
} from '../diagnostic';

describe('diagnostic sample questions', () => {
  it('every question has a valid in-range answer index', () => {
    for (const q of DIAGNOSTIC_QUESTIONS) {
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(q.options.length);
    }
  });

  it('has unique question ids', () => {
    const ids = DIAGNOSTIC_QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('isCorrect', () => {
  it('matches the answer index', () => {
    const q = DIAGNOSTIC_QUESTIONS[0]!;
    expect(isCorrect(q, q.answerIndex)).toBe(true);
    expect(isCorrect(q, (q.answerIndex + 1) % q.options.length)).toBe(false);
  });
});

describe('scoreDiagnostic', () => {
  it('produces a per-topic baseline scaled 0-100', () => {
    // Answer two boiler questions: one right, one wrong -> 50.
    const boilerQs = DIAGNOSTIC_QUESTIONS.filter((q) => q.topicSlug === 'boilers');
    expect(boilerQs.length).toBeGreaterThanOrEqual(2);
    const [b0, b1] = boilerQs;
    if (!b0 || !b1) throw new Error('expected at least two boiler questions');
    const answers: DiagnosticAnswer[] = [
      { questionId: b0.id, selectedIndex: b0.answerIndex },
      { questionId: b1.id, selectedIndex: (b1.answerIndex + 1) % b1.options.length },
    ];
    const result = scoreDiagnostic(answers);
    const boilers = result.find((r) => r.topicSlug === 'boilers');
    expect(boilers).toBeDefined();
    expect(boilers?.total).toBe(2);
    expect(boilers?.correct).toBe(1);
    expect(boilers?.score).toBe(50);
  });

  it('gives 100 for all-correct and 0 for all-wrong', () => {
    const thermo = DIAGNOSTIC_QUESTIONS.filter((q) => q.topicSlug === 'thermodynamics');
    const allRight = thermo.map((q) => ({ questionId: q.id, selectedIndex: q.answerIndex }));
    const allWrong = thermo.map((q) => ({
      questionId: q.id,
      selectedIndex: (q.answerIndex + 1) % q.options.length,
    }));
    expect(scoreDiagnostic(allRight)[0]?.score).toBe(100);
    expect(scoreDiagnostic(allWrong)[0]?.score).toBe(0);
  });

  it('ignores unknown question ids and returns empty for no answers', () => {
    expect(scoreDiagnostic([])).toEqual([]);
    expect(scoreDiagnostic([{ questionId: 'does-not-exist', selectedIndex: 0 }])).toEqual([]);
  });

  it('groups multiple topics independently', () => {
    const answers: DiagnosticAnswer[] = DIAGNOSTIC_QUESTIONS.map((q) => ({
      questionId: q.id,
      selectedIndex: q.answerIndex,
    }));
    const result = scoreDiagnostic(answers);
    expect(result.length).toBe(diagnosticTopicSlugs().length);
    for (const r of result) expect(r.score).toBe(100);
  });
});

describe('diagnosticTopicSlugs', () => {
  it('returns distinct slugs in first-seen order', () => {
    const slugs = diagnosticTopicSlugs();
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs[0]).toBe('boilers');
    expect(slugs).toContain('thermodynamics');
  });
});
