import { EXPOSURE_RULES } from '@/modules/practice/exposure';

/**
 * @module modules/bank/reading
 * THE BANK READING: a predicted mark on the real paper, with an honest range and
 * how much of the paper has actually been measured. Pure and deterministic.
 *
 * What it estimates: the chance you answer a question you have NOT seen, section
 * by section, weighted like the real paper. Evidence is your answers, Cold Read
 * weighted (docs/ANTI_GAMING_DIRECTION.md): a first sighting (or one faded past
 * FADED_DAYS) counts in full; a RIGHT answer on a question seen recently counts
 * for WARM_CORRECT_WEIGHT; a miss always counts in full.
 *
 * Small samples are pulled toward your overall rate (partial pooling, K pseudo-
 * answers), so one lucky answer can't paint a section green, and sections you
 * haven't touched widen the range instead of being assumed 0 or 100.
 *
 * This is the bank's headline number. The paper platform's readiness
 * (modules/learning/readiness.ts, mastery-based) is unchanged.
 */

export const READING_RULES = {
  /** Only answers from this many days before the reading count (knowledge moves). */
  WINDOW_DAYS: 60,
  /** Pseudo-answers pulling a section toward the learner's overall rate. */
  POOL_K: 4,
  /** Cold-weighted answers needed before we show a number at all. */
  MIN_EVIDENCE: 10,
  /** Cold-weighted answers in a section before it counts as "measured". */
  SECTION_MEASURED: 3,
  /** Extra spread for sections with no evidence: they may differ from the rest. */
  UNMEASURED_SPREAD: 0.15,
  /** z for the shown range (90%). */
  Z: 1.645,
} as const;

const DAY_MS = 86_400_000;

export interface ReadingAttempt {
  questionId: string;
  sectionId: string;
  correct: boolean;
  atMs: number;
}

export interface ReadingSectionInput {
  id: string;
  title: string;
  /** Exam weight; normalized internally over the sections passed in. */
  weight: number;
}

export interface SectionEstimate {
  id: string;
  title: string;
  /** Share of the paper, 0-1 (normalized). */
  weight: number;
  /** Cold-weighted answers in the window. */
  evidence: number;
  /** Estimated % right on an unseen question here; null until measured. */
  rate: number | null;
  measured: boolean;
}

export interface BankReading {
  /** False until there is enough evidence to say anything. */
  measured: boolean;
  /** Predicted mark 0-100 (null when not measured). */
  point: number | null;
  low: number | null;
  high: number | null;
  /** Share of the paper's weight that is measured, 0-1. */
  coverage: number;
  evidence: number;
  sections: SectionEstimate[];
}

/** Cold Read weight of each attempt, from the learner's full sighting history. */
export function weightAttempts(attempts: readonly ReadingAttempt[]): (ReadingAttempt & { w: number })[] {
  const sorted = [...attempts].sort((a, b) => a.atMs - b.atMs);
  const lastSeen = new Map<string, number>();
  const out: (ReadingAttempt & { w: number })[] = [];
  for (const a of sorted) {
    const prev = lastSeen.get(a.questionId);
    const cold = prev === undefined || a.atMs - prev >= EXPOSURE_RULES.FADED_DAYS * DAY_MS;
    const w = cold || !a.correct ? 1 : EXPOSURE_RULES.WARM_CORRECT_WEIGHT;
    out.push({ ...a, w });
    lastSeen.set(a.questionId, a.atMs);
  }
  return out;
}

export function computeReading(
  sectionsIn: readonly ReadingSectionInput[],
  attempts: readonly ReadingAttempt[],
  opts: { asOfMs: number },
): BankReading {
  const totalW = sectionsIn.reduce((s, x) => s + Math.max(0, x.weight), 0);
  const sections = sectionsIn.map((s) => ({
    ...s,
    weight: totalW > 0 ? Math.max(0, s.weight) / totalW : 1 / Math.max(1, sectionsIn.length),
  }));
  const ids = new Set(sections.map((s) => s.id));
  const from = opts.asOfMs - READING_RULES.WINDOW_DAYS * DAY_MS;

  // Weight over the FULL history up to asOf (so "seen before" is known), then window.
  const weighted = weightAttempts(attempts.filter((a) => a.atMs <= opts.asOfMs)).filter(
    (a) => a.atMs >= from && ids.has(a.sectionId),
  );
  const n = new Map<string, number>();
  const c = new Map<string, number>();
  for (const a of weighted) {
    n.set(a.sectionId, (n.get(a.sectionId) ?? 0) + a.w);
    if (a.correct) c.set(a.sectionId, (c.get(a.sectionId) ?? 0) + a.w);
  }
  const N = [...n.values()].reduce((s, x) => s + x, 0);
  const C = [...c.values()].reduce((s, x) => s + x, 0);
  const pool = (C + 1) / (N + 2);
  const K = READING_RULES.POOL_K;

  let point = 0;
  let varIndep = 0;
  let unmeasuredW = 0;
  let coverage = 0;
  const estimates: SectionEstimate[] = sections.map((s) => {
    const ns = n.get(s.id) ?? 0;
    const cs = c.get(s.id) ?? 0;
    const p = (cs + K * pool) / (ns + K);
    point += s.weight * p;
    varIndep += s.weight ** 2 * ((p * (1 - p)) / (ns + K + 1));
    const measured = ns >= READING_RULES.SECTION_MEASURED;
    if (measured) coverage += s.weight;
    else unmeasuredW += s.weight;
    return {
      id: s.id,
      title: s.title,
      weight: s.weight,
      evidence: Math.round(ns * 10) / 10,
      rate: measured ? Math.round(p * 100) : null,
      measured,
    };
  });

  if (N < READING_RULES.MIN_EVIDENCE) {
    return { measured: false, point: null, low: null, high: null, coverage, evidence: N, sections: estimates };
  }
  // Unmeasured sections lean on the pooled rate (correlated) and may differ from it.
  const varPool = (pool * (1 - pool)) / (N + 3);
  const sd = Math.sqrt(varIndep + unmeasuredW ** 2 * (varPool + READING_RULES.UNMEASURED_SPREAD ** 2));
  const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x * 100)));
  return {
    measured: true,
    point: clamp(point),
    low: clamp(point - READING_RULES.Z * sd),
    high: clamp(point + READING_RULES.Z * sd),
    coverage,
    evidence: N,
    sections: estimates,
  };
}

/** End-of-day readings for the last `days` days (oldest first), for the recorder. */
export function readingTrace(
  sections: readonly ReadingSectionInput[],
  attempts: readonly ReadingAttempt[],
  todayEndMs: number,
  days = 7,
): { dayOffset: number; point: number | null }[] {
  const out: { dayOffset: number; point: number | null }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const r = computeReading(sections, attempts, { asOfMs: todayEndMs - i * DAY_MS });
    out.push({ dayOffset: -i, point: r.point });
  }
  return out;
}
