import type { ClassLevel } from '@/contracts';
import { scoreDiagnostic, type DiagnosticAnswer, type TopicBaseline } from '@/modules/auth/diagnostic';
import { computePacing } from './pacing';
import type { Pace } from './pacing';
import type { Persona } from './personas';
import type { RevealArea, RevealData, RevealMilestone } from './reveal-data';

/**
 * @module modules/onboarding/reveal-client (CLIENT-SAFE — no 'server-only')
 *
 * The anonymous-first funnel computes the pathway reveal CLIENT-SIDE, before any
 * account exists. Derives REAL readiness/strong/weak from diagnostic answers via
 * `scoreDiagnostic`, builds a DIAGNOSTIC-DRIVEN milestone path (weakest topics
 * first, with "Focus:"/"Build:" labels), and computes honest pacing.
 *
 * Thresholds: strong = score >= 75%, weak = score < 75%.
 * Milestone priority: score < 50 → "Focus: [topic]", 50-75 → "Build: [topic]",
 * > 75 → "[topic]" (lower priority, appears last in the drawn path).
 *
 * NEVER fabricates numbers. The seeded-catalog path renders later, once the
 * learner is in the app and server-side getRevealData runs against their baseline.
 */

const CLASS_LABEL: Record<ClassLevel, string> = {
  '5th': '5th Class',
  '4th': '4th Class',
  '3rd': '3rd Class',
  '2nd': '2nd Class',
  '1st': '1st Class',
  refrigeration: 'Refrigeration',
  compressor: 'Compressor',
  special_boiler: 'Special Boiler',
};

/** Fallback when there are no diagnostic answers to drive topic ordering. */
export function genericMilestones(): RevealMilestone[] {
  return [
    { id: 'foundations', kind: 'chapter', title: 'Foundations & safety' },
    { id: 'foundations-exam', kind: 'chapter_exam', title: 'Foundations chapter exam' },
    { id: 'core', kind: 'chapter', title: 'Core operating theory' },
    { id: 'core-exam', kind: 'chapter_exam', title: 'Core chapter exam' },
    { id: 'systems', kind: 'chapter', title: 'Plant systems & equipment' },
    { id: 'systems-exam', kind: 'chapter_exam', title: 'Systems chapter exam' },
    { id: 'mock-1', kind: 'mock', title: 'Full timed mock exam' },
    { id: 'mock-2', kind: 'mock', title: 'Second timed mock — prove it' },
    { id: 'ready', kind: 'ready', title: 'Exam-ready' },
  ];
}

/**
 * Build a milestone path from diagnostic baselines in their original
 * (pedagogical insertion) order. Fix 6: scores do NOT reorder chapters.
 * Everyone gets the same path — no "Focus:"/"Build:" labels, no weak-first ordering.
 * Falls back to genericMilestones() when there are no baselines.
 */
export function milestonesFromDiagnostic(baselines: readonly TopicBaseline[]): RevealMilestone[] {
  if (baselines.length === 0) return genericMilestones();

  // Preserve the original insertion order from DIAGNOSTIC_QUESTIONS — no score sorting.
  const milestones: RevealMilestone[] = [];
  for (const topic of baselines) {
    milestones.push({
      id: `chapter-${topic.topicSlug}`,
      kind: 'chapter',
      title: topic.topicLabel,
    });
    milestones.push({
      id: `exam-${topic.topicSlug}`,
      kind: 'chapter_exam',
      title: `${topic.topicLabel} checkpoint`,
    });
  }

  milestones.push({ id: 'mock-1', kind: 'mock',  title: 'Full timed mock exam' });
  milestones.push({ id: 'mock-2', kind: 'mock',  title: 'Second timed mock — prove it' });
  milestones.push({ id: 'ready', kind: 'ready', title: 'Exam-ready' });
  return milestones;
}

export interface BuildRevealInput {
  firstName: string;
  persona: Persona | null;
  targetClass: ClassLevel;
  /** Committed pace, if already chosen (the anonymous funnel commits at reveal). */
  pace?: Pace | null;
  /** ISO target date (YYYY-MM-DD) or null. */
  targetDate?: string | null;
  /** The just-collected diagnostic answers (held in client state). */
  answers: readonly DiagnosticAnswer[];
  /** Reference "today" (YYYY-MM-DD) for pacing — passed from the server page. */
  today: string;
}

/**
 * Build the reveal payload entirely from client-held funnel state. PURE: same
 * inputs → same RevealData, no I/O. Mirrors the diagnostic-baseline branch of the
 * server `getRevealData` so anonymous and authed reveals are consistent.
 */
export function buildRevealFromAnswers(input: BuildRevealInput): RevealData {
  const baselines = scoreDiagnostic(input.answers);

  let readiness = 0;
  let strong: RevealArea[] = [];
  let weak: RevealArea[] = [];

  if (baselines.length > 0) {
    readiness = Math.round(baselines.reduce((s, b) => s + b.score, 0) / baselines.length);
    // strong = genuinely solid (>= 75%); weak = genuinely needs work (< 75%).
    // These thresholds match milestonesFromDiagnostic so the card text and path agree.
    strong = [...baselines]
      .sort((a, b) => b.score - a.score)
      .filter((b) => b.score >= 75)
      .slice(0, 3)
      .map((b) => ({ title: b.topicLabel, mastery: b.score }));
    weak = [...baselines]
      .sort((a, b) => a.score - b.score)
      .filter((b) => b.score < 75)
      .slice(0, 3)
      .map((b) => ({ title: b.topicLabel, mastery: b.score }));
  }

  const pacing = computePacing({
    classLevel: input.targetClass,
    readiness,
    from: input.today,
  });

  return {
    firstName: input.firstName.trim(),
    persona: input.persona,
    targetClass: input.targetClass,
    className: CLASS_LABEL[input.targetClass],
    targetDate: input.targetDate ?? null,
    pace: input.pace ?? null,
    readiness,
    strong,
    weak,
    // Diagnostic-driven path: topics ordered weakest-first so the drawn route
    // reflects real results. The seeded-catalog path replaces this server-side
    // once the learner is in the app (getRevealData against their baseline).
    milestones: milestonesFromDiagnostic(baselines),
    pacing,
    awaitingContent: true,
  };
}
