/**
 * @module coach/mocks
 * Intelligent mock exams: weighted like the real paper, built from questions this
 * learner has never seen (their sealed reserve first), so the score is a real test,
 * not a memory test.
 *
 * Assembly:
 *  1. Blueprint: N questions split across chapters by exam weight (largest remainder).
 *  2. Within a chapter, sample beats with probability proportional to their weight
 *     (one question per beat), like the real exam samples the book.
 *  3. Question choice per beat: sealed + never seen → never seen → seen longest ago.
 *     Never a question already used in this learner's earlier mocks while unused ones remain.
 *  4. Deterministic per (learner, mock number) so a mock can be rebuilt for review.
 */
import { unit } from './learner';
import type { Course, Id, LearnerState, Question } from './types';

export const MOCK_LENGTH = 100;
export const MOCK_MINUTES = 180;

export interface MockSpec {
  learnerKey: string;
  /** 1 for the first mock, 2 for the next, ... (seeds the build). */
  number: number;
  length?: number;
  /** Question ids used in this learner's earlier mocks. */
  usedInMocks?: Id[];
  /** Limit to some chapters (a chapter test); default the whole paper. */
  chapterIds?: Id[];
}

export interface Mock {
  questionIds: Id[];
  byChapter: Record<Id, number>;
  minutes: number;
  /** How many questions are cold for this learner (should be all of them). */
  cold: number;
}

/** Split `n` across keys by weight with the largest-remainder method. */
export function apportion(weights: Record<Id, number>, n: number): Record<Id, number> {
  const keys = Object.keys(weights);
  const total = keys.reduce((s, k) => s + (weights[k] ?? 0), 0) || 1;
  const raw = keys.map((k) => ({ k, x: ((weights[k] ?? 0) / total) * n }));
  const out: Record<Id, number> = {};
  let given = 0;
  for (const r of raw) { out[r.k] = Math.floor(r.x); given += Math.floor(r.x); }
  raw.sort((a, b) => (b.x - Math.floor(b.x)) - (a.x - Math.floor(a.x)));
  for (let i = 0; given < n && raw.length; i = (i + 1) % raw.length, given++) {
    const r = raw[i];
    if (r) out[r.k] = (out[r.k] ?? 0) + 1;
  }
  return out;
}

export function buildMock(course: Course, state: LearnerState, spec: MockSpec): Mock {
  const n = spec.length ?? MOCK_LENGTH;
  const chapters = course.chapters.filter((c) => !spec.chapterIds || spec.chapterIds.includes(c.id));
  const blueprint = apportion(Object.fromEntries(chapters.map((c) => [c.id, c.weight])), n);
  const sealed = new Set(state.sealed);
  const usedBefore = new Set(spec.usedInMocks ?? []);
  const seed = `${spec.learnerKey}:mock:${spec.number}`;

  const qByBeat = new Map<Id, Question[]>();
  for (const q of course.questions) {
    const l = qByBeat.get(q.beatId) ?? [];
    l.push(q);
    qByBeat.set(q.beatId, l);
  }
  const rank = (q: Question): number => {
    const seen = !!state.exposure[q.id];
    const tier = sealed.has(q.id) && !seen && !usedBefore.has(q.id) ? 0
      : !seen && !usedBefore.has(q.id) ? 1
        : !usedBefore.has(q.id) ? 2 : 3;
    const age = state.exposure[q.id]?.lastSeen ?? 0;
    return tier * 1e15 + age; // within a tier, seen longest ago first
  };

  const picked: Id[] = [];
  const byChapter: Record<Id, number> = {};
  for (const c of chapters) {
    const want = blueprint[c.id] ?? 0;
    const beats = course.beats.filter((b) => b.chapterId === c.id && (qByBeat.get(b.id)?.length ?? 0) > 0);
    if (!want || !beats.length) continue;
    // Sample beats with probability proportional to exam weight, without replacement
    // (Efraimidis-Spirakis keys, log form ln(u)/w), seeded per mock. A deterministic heaviest-first
    // pick re-tests the same few beats every mock and over-predicts the real exam
    // (simulation, 2026-12-06: +11 marks). The real exam samples the whole chapter.
    const keyed = beats
      .map((b) => ({ b, key: Math.log(unit(`${seed}:${b.id}`)) / Math.max(1e-12, b.weight) })) // log form: no underflow
      .sort((x, y) => y.key - x.key);
    let got = 0;
    const best = (b: (typeof beats)[number]) =>
      [...(qByBeat.get(b.id) ?? [])].sort((x, y) => rank(x) - rank(y) || unit(seed + x.id) - unit(seed + y.id))[0];
    // Pass 1: only beats that still have a question never used in an earlier mock.
    // Pass 2 (small banks only): fill the rest, reusing the least-recent questions.
    const taken = new Set<Id>();
    for (const pass of [1, 2]) {
      for (const { b } of keyed) {
        if (got >= want) break;
        if (taken.has(b.id)) continue;
        const q = best(b);
        if (!q || (pass === 1 && usedBefore.has(q.id))) continue;
        picked.push(q.id);
        taken.add(b.id);
        got++;
      }
    }
    byChapter[c.id] = got;
  }
  // Shuffle the paper deterministically so chapters are mixed, as on the real exam.
  const questionIds = [...picked].sort((a, b) => unit(seed + 'o' + a) - unit(seed + 'o' + b));
  const cold = questionIds.filter((id) => !state.exposure[id]).length;
  return { questionIds, byChapter, minutes: Math.round((MOCK_MINUTES * n) / MOCK_LENGTH), cold };
}
