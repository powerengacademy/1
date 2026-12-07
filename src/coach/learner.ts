/**
 * @module coach/learner
 * Learner state transitions. Pure: every function returns a new state.
 */
import { DAY_MS, recallAt, review } from './fsrs';
import { inferGrade, isConfidentError } from './grade';
import type { Attempt, Course, Id, LearnerState, Question, Trap } from './types';

/** Share of each beat's questions reserved for this learner's mocks. */
export const SEALED_SHARE = 0.2;
/** A question re-seen after this many days counts as cold again. */
export const COLD_AFTER_DAYS = 30;

/** Deterministic 32-bit hash (FNV-1a) — sealing must be stable per learner. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Uniform number in (0, 1) from a string key. FNV-1a alone is NOT uniform on near-identical
 * keys ("seed:ch3-b41", "seed:ch3-b42"): it biased weighted mock sampling toward heavy beats
 * (simulation, 2026-12-06). The murmur3 finaliser mixes the bits properly.
 */
export function unit(key: string): number {
  let h = hash(key);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h >>> 0) + 0.5) / 4294967296;
}

/**
 * Pick this learner's sealed mock reserve: ~SEALED_SHARE of each beat's questions
 * (never the beat's only question, so practice always has something to ask).
 * Different learners get different reserves, so the whole bank stays in use.
 */
export function sealReserve(course: Course, learnerKey: string): Id[] {
  const byBeat = new Map<Id, Question[]>();
  for (const q of course.questions) {
    const list = byBeat.get(q.beatId) ?? [];
    list.push(q);
    byBeat.set(q.beatId, list);
  }
  const sealed: Id[] = [];
  for (const qs of byBeat.values()) {
    if (qs.length < 2) continue;
    const n = Math.max(1, Math.round(qs.length * SEALED_SHARE));
    const ranked = [...qs].sort((a, b) => unit(learnerKey + a.id) - unit(learnerKey + b.id));
    sealed.push(...ranked.slice(0, Math.min(n, qs.length - 1)).map((q) => q.id));
  }
  return sealed;
}

export function newLearner(course: Course, learnerKey: string, examAt: number | null, dailyMinutes: number): LearnerState {
  return {
    paperId: course.paperId,
    examAt,
    dailyMinutes,
    memory: {},
    exposure: {},
    traps: [],
    sealed: sealReserve(course, learnerKey),
    sessionDays: [],
  };
}

/** Is an answer to this question a cold read (first sight, or faded past COLD_AFTER_DAYS)? */
export function isCold(state: LearnerState, questionId: Id, at: number): boolean {
  const e = state.exposure[questionId];
  return !e || at - e.lastSeen > COLD_AFTER_DAYS * DAY_MS;
}

/** Record one answer: memory (FSRS, implicit grade), exposure, traps. */
export function applyAttempt(state: LearnerState, q: Question, a: Attempt): LearnerState {
  const exp = state.exposure[q.id];
  const seenBefore = !!exp;
  const gin = { correct: a.correct, ms: a.ms, expectedSeconds: q.expectedSeconds, seenBefore };
  const g = inferGrade(gin);
  const prev = state.memory[q.beatId];
  const mem = review(prev ? { s: prev.s, d: prev.d, last: prev.last } : null, g, a.at);
  const memory = {
    ...state.memory,
    [q.beatId]: {
      ...mem,
      reps: (prev?.reps ?? 0) + 1,
      lapses: (prev?.lapses ?? 0) + (g === 1 && prev ? 1 : 0),
      introduced: prev?.introduced ?? a.at,
    },
  };
  const exposure = {
    ...state.exposure,
    [q.id]: { seen: (exp?.seen ?? 0) + 1, lastSeen: a.at, lastCorrect: a.correct },
  };

  // Traps: a miss comes back (sooner if it was a confident error); a right answer on a
  // trapped question clears it.
  let traps = state.traps.filter((t) => t.questionId !== q.id || !a.correct);
  if (!a.correct && a.context !== 'mock') {
    const confident = isConfidentError(gin);
    const dueAt = a.at + (confident ? 1 : 2) * DAY_MS;
    const t: Trap = { questionId: q.id, beatId: q.beatId, dueAt, confident };
    traps = [...traps.filter((x) => x.questionId !== q.id), t];
  }
  return { ...state, memory, exposure, traps };
}

/** Recall probability of a beat at time `at` (0 if never taught). */
export function beatRecall(state: LearnerState, beatId: Id, at: number): number {
  return recallAt(state.memory[beatId], at);
}
