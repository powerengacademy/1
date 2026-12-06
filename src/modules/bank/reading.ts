import { EXPOSURE_RULES } from '@/modules/practice/exposure';

/**
 * @module modules/bank/reading
 * THE BANK READING: your mark on the real paper today, the ceiling, and
 * how much of the paper has actually been measured. Pure and deterministic.
 *
 * What it estimates: the chance you answer a question you have NOT seen, section
 * by section, weighted like the real paper. Evidence is your answers, Cold Read
 * weighted (docs/ANTI_GAMING_DIRECTION.md): a first sighting (or one faded past
 * FADED_DAYS) counts in full; a RIGHT answer on a question seen recently counts
 * for WARM_CORRECT_WEIGHT; a miss always counts in full.
 *
 * THE MARK IS EARNED, NEVER ASSUMED (founder, 2026-12-05: "84 after one unit
 * would be like 5 on the exam"). A section only contributes what you have shown
 * in it: its rate is discounted by PROVEN_K pseudo-answers worth zero, so a
 * section you haven't touched adds nothing and a thin sample adds a little. The
 * headline `point` is therefore "your mark on the whole paper today".
 *
 * `high` is the ceiling: what the whole paper would score if the rest goes the
 * way your measured sections went (your overall rate, pooled, credited to the
 * sections you haven't proven). The gap between point and high is the work left.
 * `low` = point. Section `rate`s (for targeting sets) stay pooled toward your
 * overall rate, so a tiny sample can't make a section look terrible either.
 *
 * This is the bank's headline number. The paper platform's readiness
 * (modules/learning/readiness.ts, mastery-based) is unchanged.
 */

export const READING_RULES = {
  /** Only answers from this many days before the reading count (knowledge moves). */
  WINDOW_DAYS: 60,
  /** Pseudo-answers pulling a section's RATE toward the learner's overall rate. */
  POOL_K: 4,
  /** Zero-valued pseudo-answers a section's contribution to the MARK must outweigh:
   *  ~30 fresh answers in a section before it counts for most of its rate. */
  PROVEN_K: 10,
  /** Cold-weighted answers needed before we show a number at all. */
  MIN_EVIDENCE: 10,
  /** Cold-weighted answers in a section before it counts as "measured". */
  SECTION_MEASURED: 3,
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
  /** Mark on the whole paper today, 0-100: only what's been shown (null until measured). */
  point: number | null;
  /** = point. */
  low: number | null;
  /** Ceiling: the whole paper if the rest goes like what's been measured. */
  high: number | null;
  /** % right on the answers that count (Cold Read weighted), 0-100. */
  rightRate: number | null;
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
  let ceiling = 0;
  let coverage = 0;
  const estimates: SectionEstimate[] = sections.map((s) => {
    const ns = n.get(s.id) ?? 0;
    const cs = c.get(s.id) ?? 0;
    const pooled = (cs + K * pool) / (ns + K);
    // Earned: what this section has actually shown, zero-discounted by PROVEN_K.
    point += s.weight * (cs / (ns + READING_RULES.PROVEN_K));
    ceiling += s.weight * pooled;
    const measured = ns >= READING_RULES.SECTION_MEASURED;
    if (measured) coverage += s.weight;
    return {
      id: s.id,
      title: s.title,
      weight: s.weight,
      evidence: Math.round(ns * 10) / 10,
      rate: measured ? Math.round(pooled * 100) : null,
      measured,
    };
  });

  if (N < READING_RULES.MIN_EVIDENCE) {
    return {
      measured: false,
      point: null,
      low: null,
      high: null,
      rightRate: null,
      coverage,
      evidence: N,
      sections: estimates,
    };
  }
  const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x * 100)));
  const pt = clamp(point);
  return {
    measured: true,
    point: pt,
    low: pt,
    high: Math.max(pt, clamp(ceiling)),
    rightRate: clamp(C / N),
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
