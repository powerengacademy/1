/**
 * @module coach/learner
 * Learner state transitions. Pure: every function returns a new state.
 */
import { DAY_MS, recallAt } from './fsrs';
import { isConfidentError } from './grade';
import { climb, gapDays, isHesitant, updatePace, utcDay, type DayOf } from './ladder';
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

/** Version of the memory rules below; saved state built by older rules is rebuilt. */
export const ENGINE_VERSION = 2;

/**
 * Record one answer: the topic's rung on the review ladder, exposure, traps, personal pace.
 * `dayOf` gives the learner's calendar day (local zone in the app; UTC by default).
 */
export function applyAttempt(state: LearnerState, q: Question, a: Attempt, dayOf: DayOf = utcDay): LearnerState {
  const exp = state.exposure[q.id];
  const gin = { correct: a.correct, ms: a.ms, expectedSeconds: q.expectedSeconds, seenBefore: !!exp };
  const prev = state.memory[q.beatId];
  const hesitant = !!a.assisted || isHesitant(state.pace, a.ms, q.expectedSeconds);
  const { rung, move } = climb(prev ? { step: prev.step ?? 0, last: prev.last, dueDay: prev.dueDay ?? 0 } : null, a.correct, hesitant, a.at, dayOf);
  const lapses = (prev?.lapses ?? 0) + (move === 'down' ? 1 : 0);
  const memory = {
    ...state.memory,
    [q.beatId]: {
      s: gapDays(rung.step),
      d: Math.min(10, 4 + lapses),
      last: rung.last,
      step: rung.step,
      dueDay: rung.dueDay,
      reps: (prev?.reps ?? 0) + 1,
      lapses,
      introduced: prev?.introduced ?? a.at,
    },
  };
  const exposure = {
    ...state.exposure,
    [q.id]: { seen: (exp?.seen ?? 0) + 1, lastSeen: a.at, lastCorrect: a.correct },
  };
  const pace = a.correct && !a.assisted ? updatePace(state.pace, a.ms, q.expectedSeconds) : state.pace;

  // Traps: a missed question itself comes back tomorrow (confident errors first); a right
  // answer on it clears it. Exam misses don't trap (the exam is a test, and its own review
  // page lists them), but the topic still drops to the bottom rung, so it is back tomorrow.
  let traps = state.traps.filter((t) => t.questionId !== q.id || !a.correct);
  if (!a.correct && a.context !== 'mock') {
    const t: Trap = { questionId: q.id, beatId: q.beatId, dueAt: a.at + DAY_MS, confident: isConfidentError(gin) };
    traps = [...traps.filter((x) => x.questionId !== q.id), t];
  }
  return { ...state, memory, exposure, traps, ...(pace ? { pace } : {}), engine: ENGINE_VERSION };
}

/** Is a topic due for recall on `at`'s calendar day? */
export function isDue(state: LearnerState, beatId: Id, at: number, dayOf: DayOf = utcDay): boolean {
  const m = state.memory[beatId];
  return !!m && dayOf(at) >= (m.dueDay ?? 0);
}

/** Recall probability of a beat at time `at` (0 if never taught). */
export function beatRecall(state: LearnerState, beatId: Id, at: number): number {
  return recallAt(state.memory[beatId], at);
}
