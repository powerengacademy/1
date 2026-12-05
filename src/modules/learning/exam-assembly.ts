import type { Question } from '@/contracts';

/**
 * @module modules/learning/exam-assembly
 * Pure assembly of CHAPTER exams (within one section's objectives) and MOCK exams
 * (a full paper, sampled in proportion to the authentic per-section weightings).
 * No I/O: the caller supplies the question pools; the route strips to
 * PublicQuestion before sending to the client (no answer leak before submit).
 *
 * Deterministic given the injected `rng` (defaults to Math.random) so tests are
 * reproducible and a started attempt can be reproduced from a seed.
 */

export type Rng = () => number;

/** Fisher-Yates shuffle (pure; returns a new array). */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

export interface WeightItem {
  key: string;
  weight: number;
  available: number;
}

/**
 * Allocate `total` slots across items in proportion to weight, capped by each
 * item's availability. Largest-remainder method, then leftover redistributed to
 * items that still have capacity. Never exceeds availability or `total`.
 */
export function allocateByWeight(items: WeightItem[], total: number): Record<string, number> {
  const result: Record<string, number> = {};
  for (const i of items) result[i.key] = 0;
  const capacity = items.reduce((s, i) => s + Math.max(0, i.available), 0);
  const target = Math.min(total, capacity);
  const totalWeight = items.reduce((s, i) => s + Math.max(0, i.weight), 0);
  if (target <= 0 || totalWeight <= 0) return result;

  const rows = items.map((i) => {
    const raw = (Math.max(0, i.weight) / totalWeight) * target;
    const base = Math.min(Math.max(0, i.available), Math.floor(raw));
    return { key: i.key, available: Math.max(0, i.available), base, rem: raw - Math.floor(raw) };
  });

  let assigned = rows.reduce((s, r) => s + r.base, 0);
  let leftover = target - assigned;

  // Distribute leftover by largest fractional remainder, cycling while capacity remains.
  const order = [...rows].sort((a, b) => b.rem - a.rem || (a.key < b.key ? -1 : 1));
  let guard = 0;
  while (leftover > 0 && rows.some((r) => r.base < r.available) && guard < target * rows.length + rows.length) {
    for (const r of order) {
      if (leftover <= 0) break;
      if (r.base < r.available) {
        r.base += 1;
        leftover -= 1;
      }
    }
    guard += 1;
  }

  for (const r of rows) result[r.key] = r.base;
  return result;
}

/**
 * Pick `count` questions from a pool, spread across its objectives (topicId) and
 * difficulty. Round-robins shuffled per-objective buckets so one objective can't
 * dominate, then trims to count.
 *
 * `priority` (lower = preferred, e.g. Cold Read mockPriority) orders each objective's
 * bucket, so the paper takes the learner's never-seen questions first WITHOUT giving
 * up objective coverage. Random within a priority.
 */
export function sampleSpread(
  questions: Question[],
  count: number,
  rng: Rng = Math.random,
  priority?: (q: Question) => number,
  usedVariants: Set<string> = new Set(),
): Question[] {
  if (count <= 0 || questions.length === 0) return [];

  const shuffled = shuffle(questions, rng);
  if (priority) {
    const p = new Map(shuffled.map((q) => [q.id, priority(q)]));
    // Array.prototype.sort is stable, so equal priorities keep their random order.
    shuffled.sort((a, b) => p.get(a.id)! - p.get(b.id)!);
  }
  const buckets = new Map<string, Question[]>();
  for (const q of shuffled) {
    const list = buckets.get(q.topicId);
    if (list) list.push(q);
    else buckets.set(q.topicId, [q]);
  }
  // Order buckets deterministically by id for stability, then round-robin.
  const lists = [...buckets.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, v]) => v);
  const out: Question[] = [];
  let i = 0;
  while (out.length < count) {
    let anyLeft = false;
    for (const list of lists) {
      const q = list[i];
      if (!q) continue;
      anyLeft = true;
      // One question per variant family per paper: two number-variants of the same
      // item on one mock would let the second be answered from the first.
      const v = variantKey(q);
      if (v && usedVariants.has(v)) continue;
      if (v) usedVariants.add(v);
      out.push(q);
      if (out.length >= count) break;
    }
    if (!anyLeft) break;
    i += 1;
  }
  // Small pools: the round-robin can come back short only when variants collided;
  // the caller gets fewer rather than a giveaway pair.
  return out;
}

/** The `variant:*` tag that groups number-variants of one item, if any. */
export function variantKey(q: Pick<Question, 'tags'>): string | null {
  return q.tags?.find((t) => t.startsWith('variant:')) ?? null;
}

/** Assemble a chapter exam from one section's question pool (stays within topic). */
export function assembleChapterExam(
  questions: Question[],
  count: number,
  rng: Rng = Math.random,
  priority?: (q: Question) => number,
): Question[] {
  return sampleSpread(questions, count, rng, priority);
}

export interface MockSectionPool {
  sectionKey: string;
  /** Real exam weight (question count or fraction — only relative size matters). */
  weight: number;
  questions: Question[];
}

export interface MockAssembly {
  questions: Question[];
  /** Per-section allocation actually used (for transparency / coverage notes). */
  allocation: Record<string, number>;
  requested: number;
  assembled: number;
}

/**
 * Assemble a full mock paper: allocate `total` across sections by weight, sample
 * each section's slice spread across its objectives, then shuffle the paper.
 * `priority` (Cold Read) makes each slice prefer questions the learner has never seen,
 * starting with their private mock reserve.
 */
export function assembleMockExam(
  pools: MockSectionPool[],
  total: number,
  rng: Rng = Math.random,
  priority?: (q: Question) => number,
): MockAssembly {
  const allocation = allocateByWeight(
    pools.map((p) => ({ key: p.sectionKey, weight: p.weight, available: p.questions.length })),
    total,
  );
  const picked: Question[] = [];
  const usedVariants = new Set<string>();
  for (const p of pools) {
    picked.push(
      ...sampleSpread(p.questions, allocation[p.sectionKey] ?? 0, rng, priority, usedVariants),
    );
  }
  const questions = shuffle(picked, rng);
  return { questions, allocation, requested: total, assembled: questions.length };
}
