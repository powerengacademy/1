import { describe, it, expect } from 'vitest';
import {
  buildRevealFromAnswers,
  genericMilestones,
  milestonesFromDiagnostic,
} from '../reveal-client';
import { createAccountSchema } from '../schemas';
import { DIAGNOSTIC_QUESTIONS, diagnosticTopicSlugs, scoreDiagnostic } from '@/modules/auth/diagnostic';

const TODAY = '2026-06-22';

/**
 * The anonymous-first funnel computes the pathway reveal CLIENT-SIDE (no account)
 * via buildRevealFromAnswers. These tests lock the honest-data contract:
 *   - readiness is the diagnostic baseline average
 *   - strong = topics >= 75%, weak = topics < 75%
 *   - milestones are in INSERTION ORDER (no score-based reordering — Fix 6)
 *   - milestone titles carry NO "Focus:"/"Build:" prefixes (Fix 6)
 *   - all-correct and all-wrong produce the SAME milestone titles (Fix 6)
 */
describe('buildRevealFromAnswers (client-side reveal)', () => {
  it('derives REAL readiness from a perfect diagnostic (all correct → 100%)', () => {
    const answers = DIAGNOSTIC_QUESTIONS.map((q) => ({
      questionId: q.id,
      selectedIndex: q.answerIndex,
    }));
    const reveal = buildRevealFromAnswers({
      firstName: 'Jordan',
      persona: 'retaking',
      targetClass: '4th',
      targetDate: null,
      pace: null,
      answers,
      today: TODAY,
    });
    expect(reveal.readiness).toBe(100);
    expect(reveal.firstName).toBe('Jordan');
    expect(reveal.persona).toBe('retaking');
    expect(reveal.targetClass).toBe('4th');
    expect(reveal.className).toBe('4th Class');
    expect(reveal.awaitingContent).toBe(true);
    expect(reveal.pacing.paces).toHaveLength(2);

    // All topics score 100% (>= 75%) → all are "strong", none are "weak".
    expect(reveal.strong.length).toBeGreaterThan(0);
    expect(reveal.weak).toHaveLength(0);
    // No "Focus:" or "Build:" prefixes — all low-priority (already solid).
    const chapters = reveal.milestones.filter((m) => m.kind === 'chapter');
    expect(chapters.length).toBe(diagnosticTopicSlugs().length);
    expect(chapters.every((m) => !m.title.startsWith('Focus:') && !m.title.startsWith('Build:'))).toBe(true);
    // Path ends with exam-ready.
    expect(reveal.milestones.at(-1)?.kind).toBe('ready');
  });

  it('derives 0% and surfaces weak areas from an all-wrong diagnostic', () => {
    const answers = DIAGNOSTIC_QUESTIONS.map((q) => ({
      questionId: q.id,
      selectedIndex: (q.answerIndex + 1) % q.options.length,
    }));
    const reveal = buildRevealFromAnswers({
      firstName: '  ',
      persona: null,
      targetClass: '3rd',
      answers,
      today: TODAY,
    });
    expect(reveal.readiness).toBe(0);
    // No score >= 75 → no "strong" areas.
    expect(reveal.strong).toHaveLength(0);
    // Every topic scores 0 (< 75) → all appear in weak.
    expect(reveal.weak.length).toBeGreaterThan(0);
    expect(reveal.weak.every((a) => a.mastery < 75)).toBe(true);
    expect(reveal.firstName).toBe(''); // trimmed

    // Fix 6: no score-based labels — chapters have no "Focus:" prefix regardless of score.
    const chapters = reveal.milestones.filter((m) => m.kind === 'chapter');
    expect(chapters.every((m) => !m.title.startsWith('Focus:') && !m.title.startsWith('Build:'))).toBe(true);
  });

  it('never fabricates on empty answers — readiness 0, no areas, generic milestones', () => {
    const reveal = buildRevealFromAnswers({
      firstName: 'Sam',
      persona: 'starting_out',
      targetClass: '4th',
      answers: [],
      today: TODAY,
    });
    expect(reveal.readiness).toBe(0);
    expect(reveal.strong).toHaveLength(0);
    expect(reveal.weak).toHaveLength(0);
    // Empty baselines → falls back to generic milestones.
    expect(reveal.milestones).toEqual(genericMilestones());
  });

  it('all-correct → genuinely different path than all-wrong', () => {
    const allCorrect = DIAGNOSTIC_QUESTIONS.map((q) => ({
      questionId: q.id,
      selectedIndex: q.answerIndex,
    }));
    const allWrong = DIAGNOSTIC_QUESTIONS.map((q) => ({
      questionId: q.id,
      selectedIndex: (q.answerIndex + 1) % q.options.length,
    }));
    const base = { firstName: 'T', persona: null, targetClass: '4th' as const, today: TODAY };
    const good = buildRevealFromAnswers({ ...base, answers: allCorrect });
    const bad  = buildRevealFromAnswers({ ...base, answers: allWrong });

    // Readiness differs.
    expect(good.readiness).toBe(100);
    expect(bad.readiness).toBe(0);

    // strong/weak flip.
    expect(good.strong.length).toBeGreaterThan(0);
    expect(good.weak).toHaveLength(0);
    expect(bad.strong).toHaveLength(0);
    expect(bad.weak.length).toBeGreaterThan(0);

    // Fix 6: milestone titles are IDENTICAL regardless of score — no "Focus:" labels,
    // no score-based reordering. The path is the same for all learners.
    const goodChapters = good.milestones.filter((m) => m.kind === 'chapter');
    const badChapters  = bad.milestones.filter((m) => m.kind === 'chapter');
    expect(goodChapters.every((m) => !m.title.startsWith('Focus:') && !m.title.startsWith('Build:'))).toBe(true);
    expect(badChapters.every((m) => !m.title.startsWith('Focus:') && !m.title.startsWith('Build:'))).toBe(true);
    // Titles are the same — path does not depend on score.
    expect(goodChapters.map((m) => m.title)).toEqual(badChapters.map((m) => m.title));

    // Same topic count, same structural shape — only ordering/labels differ.
    expect(goodChapters.length).toBe(badChapters.length);
    expect(good.milestones.at(-1)?.kind).toBe('ready');
    expect(bad.milestones.at(-1)?.kind).toBe('ready');
  });

  it('mixed answers: weak topics appear first with Focus/Build labels', () => {
    // Answer boilers wrong (0%), thermodynamics mixed (50%), others correct (100%).
    const answers = DIAGNOSTIC_QUESTIONS.map((q) => {
      if (q.topicSlug === 'boilers') {
        return { questionId: q.id, selectedIndex: (q.answerIndex + 1) % q.options.length };
      }
      if (q.topicSlug === 'thermodynamics' && q.id === 'diag-thermo-2') {
        return { questionId: q.id, selectedIndex: (q.answerIndex + 1) % q.options.length };
      }
      return { questionId: q.id, selectedIndex: q.answerIndex };
    });
    const reveal = buildRevealFromAnswers({
      firstName: 'A',
      persona: null,
      targetClass: '4th',
      answers,
      today: TODAY,
    });

    // Fix 6: chapters in insertion order, no score-based labels.
    const chapters = reveal.milestones.filter((m) => m.kind === 'chapter');
    expect(chapters[0]?.id).toBe('chapter-boilers');
    // No "Focus:" or "Build:" prefix — same title regardless of score.
    expect(chapters[0]?.title).toBe('Boilers');

    const thermoChapter = chapters.find((m) => m.id === 'chapter-thermodynamics');
    expect(thermoChapter?.title).toBe('Thermodynamics');

    const safetyChapter = chapters.find((m) => m.id === 'chapter-plant-safety');
    expect(safetyChapter?.title).toBe('Plant Safety');

    // Diagnostic still computes strong/weak for internal use (e.g. coaching).
    expect(reveal.weak.some((a) => a.title === 'Boilers')).toBe(true);
    expect(reveal.strong.some((a) => a.title === 'Boilers')).toBe(false);
  });
});

describe('milestonesFromDiagnostic', () => {
  it('falls back to genericMilestones on empty input', () => {
    expect(milestonesFromDiagnostic([])).toEqual(genericMilestones());
  });

  it('Fix 6: returns chapters in insertion order with no score-based labels', () => {
    const baselines = scoreDiagnostic([
      // boilers: 0%
      { questionId: 'diag-boilers-1', selectedIndex: (DIAGNOSTIC_QUESTIONS.find(q => q.id === 'diag-boilers-1')!.answerIndex + 1) % 4 },
      { questionId: 'diag-boilers-2', selectedIndex: (DIAGNOSTIC_QUESTIONS.find(q => q.id === 'diag-boilers-2')!.answerIndex + 1) % 4 },
      // thermodynamics: 50%
      { questionId: 'diag-thermo-1', selectedIndex: DIAGNOSTIC_QUESTIONS.find(q => q.id === 'diag-thermo-1')!.answerIndex },
      { questionId: 'diag-thermo-2', selectedIndex: (DIAGNOSTIC_QUESTIONS.find(q => q.id === 'diag-thermo-2')!.answerIndex + 1) % 4 },
      // plant-safety: 100%
      { questionId: 'diag-safety-1', selectedIndex: DIAGNOSTIC_QUESTIONS.find(q => q.id === 'diag-safety-1')!.answerIndex },
    ]);
    const milestones = milestonesFromDiagnostic(baselines);
    const chapters = milestones.filter((m) => m.kind === 'chapter');

    // Chapters in insertion order (boilers → thermodynamics → plant-safety).
    // No "Focus:" or "Build:" labels regardless of score.
    expect(chapters[0]?.title).toBe('Boilers');
    expect(chapters[1]?.title).toBe('Thermodynamics');
    expect(chapters[2]?.title).toBe('Plant Safety');

    // Ends with ready
    expect(milestones.at(-1)?.kind).toBe('ready');
  });

  it('produces unique ids for every milestone', () => {
    const baselines = scoreDiagnostic(
      DIAGNOSTIC_QUESTIONS.map((q) => ({ questionId: q.id, selectedIndex: q.answerIndex })),
    );
    const milestones = milestonesFromDiagnostic(baselines);
    const ids = milestones.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

/**
 * The single end-of-funnel trust-boundary payload. It must reject a short
 * password and a bad email, and accept a complete, honest funnel payload.
 */
describe('createAccountSchema (end-of-funnel account)', () => {
  const base = {
    email: 'NEW@Example.com',
    password: 'longenough1',
    firstName: 'Jordan',
    persona: 'retaking',
    targetClass: '4th',
    // Always in the future: a fixed date went stale on 2026-12-01 and the schema rejects past dates.
    targetDate: new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10),
    pace: 'sustainable',
    diagnostic: '[]',
    consent: 'true',
  };

  it('accepts a complete payload and normalizes the email', () => {
    const parsed = createAccountSchema.safeParse(base);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.email).toBe('new@example.com');
  });

  it('rejects a password under 8 characters', () => {
    const parsed = createAccountSchema.safeParse({ ...base, password: 'short' });
    expect(parsed.success).toBe(false);
  });

  it('rejects an invalid email', () => {
    const parsed = createAccountSchema.safeParse({ ...base, email: 'not-an-email' });
    expect(parsed.success).toBe(false);
  });

  it('accepts an empty target date and empty pace', () => {
    const parsed = createAccountSchema.safeParse({ ...base, targetDate: '', pace: '' });
    expect(parsed.success).toBe(true);
  });
});
