import type { Question } from '@/contracts';

/**
 * @module modules/practice/sampling
 * Bounded question sampling for the serving surfaces (anti-scraping, §13). Pure;
 * safe on server or client. The server may load the full RLS-gated bank to
 * assemble from, but these helpers cap what reaches the client so a single page
 * load can never return the whole question bank.
 */

/** In-place-free Fisher–Yates shuffle. App-side randomness is fine here. */
function shuffle<T>(items: readonly T[]): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

/**
 * A bounded, topic-balanced exam. Spreads `count` questions across topics
 * (round-robin over shuffled per-topic buckets) so the assembled exam is
 * representative AND the client never receives more than `count` items. Returns
 * a shuffled copy of everything when the bank is smaller than `count`.
 */
export function assembleBoundedExam(
  questions: Question[],
  count: number,
  priority?: (q: Question) => number,
): Question[] {
  if (count <= 0) return [];
  if (questions.length <= count) return shuffle(questions);

  // Cold Read: within each objective, the learner's never-seen questions go first
  // (stable sort keeps the random order inside a priority).
  const ordered = shuffle(questions);
  if (priority) {
    const p = new Map(ordered.map((q) => [q.id, priority(q)]));
    ordered.sort((a, b) => p.get(a.id)! - p.get(b.id)!);
  }
  const byTopic = new Map<string, Question[]>();
  for (const q of ordered) {
    const list = byTopic.get(q.topicId) ?? [];
    list.push(q);
    byTopic.set(q.topicId, list);
  }
  const buckets = shuffle([...byTopic.values()]);
  const picked: Question[] = [];
  const usedVariants = new Set<string>();
  let idx = 0;
  while (picked.length < count && buckets.some((b) => b.length > 0)) {
    const bucket = buckets[idx % buckets.length]!;
    const q = bucket.shift();
    // One question per variant family per paper (see learning/exam-assembly).
    const v = q?.tags?.find((t) => t.startsWith('variant:'));
    if (q && !(v && usedVariants.has(v))) {
      if (v) usedVariants.add(v);
      picked.push(q);
    }
    idx++;
  }
  return picked;
}

/**
 * A bounded practice pool — caps what a single page load exposes to `max`,
 * shuffled so reloads vary. Returns the set unchanged when it already fits.
 */
export function boundedPracticePool(questions: Question[], max: number): Question[] {
  if (questions.length <= max) return questions;
  return shuffle(questions).slice(0, max);
}
