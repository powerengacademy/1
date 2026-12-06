import type { Question } from '@/contracts';
import { practiceCandidates, type ExposureMap, type Rng } from '@/modules/practice/exposure';
import type { SectionEstimate } from './reading';

/**
 * @module modules/bank/sets
 * Builds the bank's question SETS: fixed, finishable lists (a set has an end,
 * which is what makes a daily habit closable), fresh-first under Cold Read, with
 * due reviews folded in so the review queue never becomes a wall. Pure.
 *
 *  - first:   THE FIRST READING. 30 questions spread across the paper by exam
 *             weight, no feedback until the end, so the first number is real.
 *  - today:   the daily set. Up to REVIEW_PER_SET due reviews + new questions
 *             aimed at unmeasured and weak sections, weighted by exam share.
 *  - section: a drill on one section (its due reviews first).
 *  - mixed:   a paper-weighted set with feedback.
 *  - review:  due reviews only, most overdue first.
 */

export const SET_RULES = {
  FIRST_SIZE: 30,
  TODAY_SIZE: 30,
  SECTION_SIZE: 20,
  MIXED_SIZE: 20,
  REVIEW_SIZE: 25,
  /** Reviews folded into one daily set (so ~25 a day across a set and a half). */
  REVIEW_PER_SET: 12,
  SECTION_REVIEW_CAP: 5,
  /** No single section takes more than this share of a daily set's new questions. */
  MAX_SECTION_SHARE: 0.35,
  /** "Comfortable" rate a daily set aims sections at. */
  COMFORT: 80,
} as const;

export type SetKind = 'first' | 'today' | 'section' | 'mixed' | 'review';

export interface SetSection {
  id: string;
  title: string;
  weight: number;
  questions: Question[];
}

export interface SetItem {
  question: Question;
  sectionId: string;
  sectionTitle: string;
  review: boolean;
}

export interface SetInput {
  sections: SetSection[];
  estimates: SectionEstimate[];
  /** Due question ids, most overdue first. */
  due: string[];
  userId: string | null;
  exposure: ExposureMap;
  nowMs: number;
  rng: Rng;
}

/** Largest-remainder apportionment of `total` across `scores`, honouring per-key caps. */
export function apportion(scores: Map<string, number>, total: number, caps: Map<string, number>): Map<string, number> {
  const out = new Map<string, number>([...scores.keys()].map((k) => [k, 0]));
  let left = total;
  // Iterate so capped sections hand their share to the rest.
  for (let round = 0; round < 6 && left > 0; round++) {
    const open = [...scores.entries()].filter(([k, s]) => s > 0 && (out.get(k) ?? 0) < (caps.get(k) ?? Infinity));
    const sum = open.reduce((a, [, s]) => a + s, 0);
    if (sum <= 0) break;
    const quotas = open.map(([k, s]) => {
      const room = (caps.get(k) ?? Infinity) - (out.get(k) ?? 0);
      const q = Math.min(room, (s / sum) * left);
      return { k, base: Math.floor(q), frac: q - Math.floor(q), room };
    });
    let given = 0;
    for (const q of quotas) {
      out.set(q.k, (out.get(q.k) ?? 0) + q.base);
      given += q.base;
    }
    let rest = Math.min(left - given, quotas.filter((q) => q.room > q.base).length);
    for (const q of [...quotas].sort((a, b) => b.frac - a.frac)) {
      if (rest <= 0) break;
      if ((out.get(q.k) ?? 0) < (caps.get(q.k) ?? Infinity)) {
        out.set(q.k, (out.get(q.k) ?? 0) + 1);
        given += 1;
        rest -= 1;
      }
    }
    left -= given;
    if (given === 0) break;
  }
  return out;
}

/** Spread items so the same section never runs back to back when it can be avoided. */
export function interleave<T extends { sectionId: string }>(items: T[], rng: Rng): T[] {
  const buckets = new Map<string, T[]>();
  for (const it of items) {
    const b = buckets.get(it.sectionId);
    if (b) b.push(it);
    else buckets.set(it.sectionId, [it]);
  }
  const out: T[] = [];
  let last: string | null = null;
  while (out.length < items.length) {
    const open = [...buckets.entries()].filter(([, b]) => b.length > 0);
    // Prefer the fullest bucket that isn't the last one used; random among ties.
    open.sort((a, b) => b[1].length - a[1].length || rng() - 0.5);
    const pick = open.find(([k]) => k !== last) ?? open[0]!;
    out.push(pick[1].shift()!);
    last = pick[0];
  }
  return out;
}

function freshFrom(section: SetSection, n: number, input: SetInput, exclude: Set<string>): Question[] {
  if (n <= 0) return [];
  const pool = section.questions.filter((q) => !exclude.has(q.id));
  return practiceCandidates(pool, {
    userId: input.userId,
    exposure: input.exposure,
    nowMs: input.nowMs,
    need: n,
    rng: input.rng,
  }).slice(0, n);
}

function newAcross(input: SetInput, total: number, scoreOf: (s: SetSection) => number, exclude: Set<string>): SetItem[] {
  const scores = new Map(input.sections.map((s) => [s.id, scoreOf(s)]));
  const caps = new Map(
    input.sections.map((s) => [s.id, Math.min(s.questions.length, Math.max(1, Math.ceil(total * SET_RULES.MAX_SECTION_SHARE)))]),
  );
  const plan = apportion(scores, total, caps);
  const items: SetItem[] = [];
  for (const s of input.sections) {
    for (const q of freshFrom(s, plan.get(s.id) ?? 0, input, exclude)) {
      items.push({ question: q, sectionId: s.id, sectionTitle: s.title, review: false });
    }
  }
  return items;
}

function reviewItems(input: SetInput, cap: number, onlySection?: string): SetItem[] {
  const byId = new Map<string, { q: Question; s: SetSection }>();
  for (const s of input.sections) for (const q of s.questions) byId.set(q.id, { q, s });
  const items: SetItem[] = [];
  for (const id of input.due) {
    if (items.length >= cap) break;
    const hit = byId.get(id);
    if (!hit || (onlySection && hit.s.id !== onlySection)) continue;
    items.push({ question: hit.q, sectionId: hit.s.id, sectionTitle: hit.s.title, review: true });
  }
  return items;
}

export function buildSet(
  kind: SetKind,
  input: SetInput,
  opts: { sectionId?: string; size?: number } = {},
): SetItem[] {
  const est = new Map(input.estimates.map((e) => [e.id, e]));
  switch (kind) {
    case 'first':
      return interleave(newAcross(input, SET_RULES.FIRST_SIZE, (s) => s.weight, new Set()), input.rng);
    case 'mixed':
      return interleave(newAcross(input, SET_RULES.MIXED_SIZE, (s) => s.weight, new Set()), input.rng);
    case 'review':
      return reviewItems(input, SET_RULES.REVIEW_SIZE);
    case 'section': {
      const s = input.sections.find((x) => x.id === opts.sectionId);
      if (!s) return [];
      const reviews = reviewItems(input, SET_RULES.SECTION_REVIEW_CAP, s.id);
      const taken = new Set(reviews.map((r) => r.question.id));
      const fresh = freshFrom(s, SET_RULES.SECTION_SIZE - reviews.length, input, taken).map((q) => ({
        question: q,
        sectionId: s.id,
        sectionTitle: s.title,
        review: false,
      }));
      return [...reviews, ...fresh];
    }
    case 'today': {
      // `size` = what's left of today's target (a half-done day finishes, not restarts).
      const size = Math.max(5, Math.min(SET_RULES.TODAY_SIZE, Math.round(opts.size ?? SET_RULES.TODAY_SIZE)));
      // Reviews keep their share of a short set (12 of 30 → about 4 of 9).
      const reviewCap = Math.round((SET_RULES.REVIEW_PER_SET * size) / SET_RULES.TODAY_SIZE);
      const reviews = reviewItems(input, reviewCap);
      const taken = new Set(reviews.map((r) => r.question.id));
      // Aim at what's unmeasured first, then at the distance below "comfortable".
      const score = (s: SetSection) => {
        const e = est.get(s.id);
        if (!e || !e.measured || e.rate === null) return s.weight * 1.0;
        return s.weight * Math.max(0.08, (SET_RULES.COMFORT - e.rate) / 100);
      };
      const fresh = newAcross(input, size - reviews.length, score, taken);
      return interleave([...reviews, ...fresh], input.rng);
    }
  }
}
