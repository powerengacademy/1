/**
 * @module coach/planner
 * Builds today's session: the cards that add the most expected exam-day marks in the
 * learner's minutes, without letting the review load snowball.
 *
 * Priorities, each with a share of the time budget:
 *   1. Traps due (questions they fell for; confident errors first)      ≤ 15%
 *   2. Recalls due (beats whose recall has dropped to the target),
 *      most marks-at-risk first                                         ≤ 60% (learning mode)
 *   3. New beats in book order (Learn + Check), paced back from the exam date
 *   4. Leftover time: more new beats (getting ahead, up to 2× pace), then early recalls
 *   5. One code-book Lookup card when an eligible beat exists
 * Exam mode (final EXAM_MODE_DAYS): no new material unless the book is unfinished,
 * recalls target recall ON EXAM DAY, cold exam-format cards, and a mock every few days.
 *
 * Interleaving: recalls and traps are spread between new-material pairs, so chapters
 * mix, but a Learn card is always followed directly by its own Check.
 */
import { DAY_MS, recallAt, retrievability } from './fsrs';
import { isCold, isDue, unit } from './learner';
import { utcDay, type DayOf } from './ladder';
import type { Beat, Card, Course, Id, LearnerState, Question, SessionPlan, Tier } from './types';

const TIER_RANK: Record<Tier, number> = { core: 0, likely: 1, peripheral: 2 };

export const DESIRED_RETENTION = 0.9;
export const EXAM_MODE_DAYS = 14;
export const MOCK_EVERY_DAYS = 3;
export interface Tuning {
  /** Max share of the budget for traps. */
  trapShare: number;
  /** Max share of the budget for due recalls in learning mode. */
  recallShare: number;
  /** Getting ahead: new beats up to this multiple of the daily pace. */
  aheadFactor: number;
  /** Share of the budget left unplanned for in-session retries after a miss. */
  retryReserve: number;
  /** Teach core beats first when the learner is behind pace (else always book order). */
  tierFirst: boolean;
}
export const DEFAULT_TUNING: Tuning = { trapShare: 0.15, recallShare: 0.5, aheadFactor: 2, retryReserve: 0.1, tierFirst: true };
/**
 * Recall share when the learner is BEHIND pace (simulation, 2026-12-06, 3A2-sized course:
 * at 60 min/day a 0.2-0.3 share beat 0.5 by 3-7 true exam marks; with ample time 0.5 won).
 * Behind = today's paced new material would need more than BEHIND_LOAD of the budget.
 */
export const BEHIND_RECALL_SHARE = 0.25;
const BEHIND_LOAD = 0.5;
/** Reviews per learned beat over a ~100-day course (used only for feasibility estimates). */
const REVIEWS_PER_BEAT = 5;

export interface PlanOptions {
  /** Override today's minutes. */
  minutes?: number;
  /** Epoch ms of the last mock taken (exam mode suggests one every MOCK_EVERY_DAYS). */
  lastMockAt?: number | null;
  tuning?: Partial<Tuning>;
  /** The learner's calendar day (local zone); "due tomorrow" means tomorrow's session. */
  dayOf?: DayOf;
}

export interface Plan extends SessionPlan {
  suggestMock: boolean;
}

interface Index {
  beats: Beat[];
  beatById: Map<Id, Beat>;
  qByBeat: Map<Id, Question[]>;
  qById: Map<Id, Question>;
  sealed: Set<Id>;
}

function index(course: Course, state: LearnerState): Index {
  const beats = [...course.beats].sort((a, b) => a.order - b.order);
  const qByBeat = new Map<Id, Question[]>();
  for (const q of course.questions) {
    const l = qByBeat.get(q.beatId) ?? [];
    l.push(q);
    qByBeat.set(q.beatId, l);
  }
  return {
    beats, beatById: new Map(beats.map((b) => [b.id, b])), qByBeat,
    qById: new Map(course.questions.map((q) => [q.id, q])), sealed: new Set(state.sealed),
  };
}

/**
 * Choose a practice question for a beat: never a sealed (mock) question; prefer one
 * never seen, then the one seen longest ago; deterministic tie-break per day.
 */
export function pickQuestion(ix: Index, state: LearnerState, beatId: Id, at: number, avoid: Set<Id>, filter?: (q: Question) => boolean): Question | null {
  const pool = (ix.qByBeat.get(beatId) ?? []).filter((q) => !ix.sealed.has(q.id) && !avoid.has(q.id) && (!filter || filter(q)));
  if (!pool.length) return null;
  const day = Math.floor(at / DAY_MS);
  return [...pool].sort((a, b) => {
    const ea = state.exposure[a.id]?.lastSeen ?? -1;
    const eb = state.exposure[b.id]?.lastSeen ?? -1;
    return ea !== eb ? ea - eb : unit(`${day}:${a.id}`) - unit(`${day}:${b.id}`);
  })[0] ?? null;
}

export function daysLeft(state: LearnerState, at: number): number | null {
  return state.examAt ? Math.max(0, (state.examAt - at) / DAY_MS) : null;
}

/** New beats per day needed to finish the book before exam mode starts. */
export function pace(remaining: number, left: number | null): number | null {
  if (left === null) return null;
  return Math.ceil(remaining / Math.max(1, left - EXAM_MODE_DAYS));
}

export function planSession(course: Course, state: LearnerState, at: number, opts: PlanOptions = {}): Plan {
  const ix = index(course, state);
  const tune = { ...DEFAULT_TUNING, ...opts.tuning };
  const TRAP_SHARE = tune.trapShare;
  const AHEAD_FACTOR = tune.aheadFactor;
  // Plan only part of the time: misses get a retry inside the session (followUp).
  const budget = (opts.minutes ?? state.dailyMinutes) * 60 * (1 - tune.retryReserve);
  const left = daysLeft(state, at);
  const examMode = left !== null && left <= EXAM_MODE_DAYS;
  const freshCount = course.beats.reduce((n, b) => n + (state.memory[b.id] ? 0 : 1), 0);
  const paceToday = pace(freshCount, left);
  const avgNewSec = course.beats.length
    ? course.beats.reduce((s2, b) => s2 + b.learnSeconds, 0) / course.beats.length + 45
    : 0;
  const behind = paceToday !== null && paceToday * avgNewSec > budget * BEHIND_LOAD;
  const RECALL_SHARE = opts.tuning?.recallShare ?? (behind ? BEHIND_RECALL_SHARE : tune.recallShare);
  const used = new Set<Id>();
  let spent = 0;
  const dayOf = opts.dayOf ?? utcDay;
  const today = dayOf(at);

  // ---- 1. traps
  const trapCards: Card[] = [];
  const traps = state.traps.filter((t) => dayOf(t.dueAt) <= today).sort((a, b) => Number(b.confident) - Number(a.confident) || a.dueAt - b.dueAt);
  for (const t of traps) {
    const q = ix.qById.get(t.questionId);
    if (!q || spent + q.expectedSeconds > budget * TRAP_SHARE) continue;
    // Re-ask the trapped question itself, or a sibling on the same beat if seen today.
    const sameDay = (state.exposure[q.id]?.lastSeen ?? 0) > at - DAY_MS / 2;
    const ask = sameDay ? pickQuestion(ix, state, q.beatId, at, used) ?? q : q;
    used.add(ask.id);
    spent += ask.expectedSeconds;
    trapCards.push({ type: 'trap', beatId: q.beatId, questionId: ask.id, seconds: ask.expectedSeconds, reason: t.confident ? 'confident miss' : 'missed before' });
  }

  // ---- 2. recalls due, most marks at risk first
  const judgeAt = examMode && state.examAt ? state.examAt : at;
  const due = Object.keys(state.memory)
    .map((id) => {
      const b = ix.beatById.get(id);
      const m = state.memory[id];
      if (!b || !m) return null;
      const rNow = recallAt(m, at);
      const rJudge = examMode ? recallAt(m, judgeAt) : rNow;
      // Due on its rung's day; in exam mode also anything that wouldn't hold to exam day.
      const due = isDue(state, id, at, dayOf) || (examMode && rJudge <= DESIRED_RETENTION && dayOf(m.last) < today);
      return due ? { b, rNow, risk: b.weight * (1 - rJudge) } : null;
    })
    .filter((x): x is { b: Beat; rNow: number; risk: number } => !!x)
    .sort((a, b) => b.risk - a.risk);

  const recallCap = examMode ? budget : budget * RECALL_SHARE;
  const recallCards: Card[] = [];
  const takeRecall = (b: Beat, reason: string, cap: number): boolean => {
    const q = pickQuestion(ix, state, b.id, at, used);
    if (!q || spent + q.expectedSeconds > cap) return false;
    used.add(q.id);
    spent += q.expectedSeconds;
    recallCards.push({ type: 'recall', beatId: b.id, questionId: q.id, seconds: q.expectedSeconds, reason });
    return true;
  };
  const deferred: Beat[] = [];
  const recallLimit = spent + recallCap; // recall share is on top of whatever traps used
  for (const d of due) if (!takeRecall(d.b, 'due', recallLimit)) deferred.push(d.b);

  // ---- 3. new beats, paced
  // Book order normally. Behind pace: core beats first (then likely, then peripheral), each in
  // book order, so whatever time runs out on is the least-examined material. Everything is
  // still taught; only the order changes.
  const fresh = ix.beats.filter((b) => !state.memory[b.id]);
  if (behind && tune.tierFirst) {
    fresh.sort((a, b) => TIER_RANK[a.tier ?? 'likely'] - TIER_RANK[b.tier ?? 'likely'] || a.order - b.order);
  }
  const target = pace(fresh.length, left);
  const unfinished = fresh.length > 0;
  const newLimit = examMode
    ? (unfinished ? fresh.length : 0)
    : target ?? Number.POSITIVE_INFINITY;
  const newPairs: Card[][] = [];
  const addNew = (b: Beat): boolean => {
    const q = pickQuestion(ix, state, b.id, at, used);
    const cost = b.learnSeconds + (q?.expectedSeconds ?? 0);
    if (spent + cost > budget) return false;
    spent += cost;
    const pair: Card[] = [{ type: 'learn', beatId: b.id, seconds: b.learnSeconds, reason: 'next in the book' }];
    if (q) {
      used.add(q.id);
      pair.push({ type: 'check', beatId: b.id, questionId: q.id, seconds: q.expectedSeconds, reason: 'check what was just taught' });
    }
    newPairs.push(pair);
    return true;
  };
  let k = 0;
  for (; k < fresh.length && newPairs.length < newLimit; k++) {
    const b = fresh[k];
    if (!b || !addNew(b)) break;
  }

  // ---- 4. leftover: get ahead (learning mode), then recalls that were deferred or are close to due
  if (!examMode) {
    const aheadLimit = target === null ? Number.POSITIVE_INFINITY : target * AHEAD_FACTOR;
    for (; k < fresh.length && newPairs.length < aheadLimit; k++) {
      const b = fresh[k];
      if (!b || !addNew(b)) break;
    }
  }
  for (const b of deferred) if (!takeRecall(b, 'due (overflow)', budget)) break;
  if (examMode) {
    // Exam mode: spend what's left on the weakest beats on exam day, cold where possible.
    const weakest = Object.keys(state.memory)
      .map((id) => ix.beatById.get(id))
      .filter((b): b is Beat => !!b && !recallCards.some((c) => c.beatId === b.id))
      .sort((a, b) => b.weight * (1 - recallAt(state.memory[b.id], judgeAt)) - a.weight * (1 - recallAt(state.memory[a.id], judgeAt)));
    for (const b of weakest) {
      const q = pickQuestion(ix, state, b.id, at, used, (x) => isCold(state, x.id, at));
      if (!q || spent + q.expectedSeconds > budget) continue;
      used.add(q.id);
      spent += q.expectedSeconds;
      recallCards.push({ type: 'exam', beatId: b.id, questionId: q.id, seconds: q.expectedSeconds, reason: 'cold exam practice' });
      if (spent > budget - 30) break;
    }
  }

  // ---- 5. one code-book lookup
  const lookupBeat = Object.keys(state.memory)
    .map((id) => ix.beatById.get(id))
    .find((b) => b && (ix.qByBeat.get(b.id) ?? []).some((q) => q.lookup && !used.has(q.id) && !ix.sealed.has(q.id)));
  let lookupCard: Card | null = null;
  if (lookupBeat) {
    const q = pickQuestion(ix, state, lookupBeat.id, at, used, (x) => !!x.lookup);
    if (q && spent + q.expectedSeconds <= budget * 1.05) {
      used.add(q.id);
      spent += q.expectedSeconds;
      lookupCard = { type: 'lookup', beatId: lookupBeat.id, questionId: q.id, seconds: q.expectedSeconds, reason: 'code-book lookup speed' };
    }
  }

  // ---- order: warm-up recalls, then new pairs with recalls/traps interleaved, lookup near the end
  const mixers = interleave(recallCards, trapCards, ix);
  const cards: Card[] = [];
  const warm = Math.min(3, mixers.length);
  cards.push(...mixers.splice(0, warm));
  const per = newPairs.length ? Math.ceil(mixers.length / newPairs.length) : 0;
  for (const pair of newPairs) {
    cards.push(...pair);
    cards.push(...mixers.splice(0, per));
  }
  cards.push(...mixers);
  if (lookupCard) cards.splice(Math.max(0, cards.length - 1), 0, lookupCard);

  const lastMock = opts.lastMockAt ?? null;
  return {
    cards,
    seconds: spent,
    newBeats: newPairs.length,
    recalls: recallCards.length,
    traps: trapCards.length,
    mode: examMode ? 'exam' : 'learning',
    suggestMock: examMode && (lastMock === null || at - lastMock >= MOCK_EVERY_DAYS * DAY_MS),
  };
}

/** Mix recalls and traps so consecutive cards come from different chapters where possible. */
function interleave(recalls: Card[], traps: Card[], ix: Index): Card[] {
  const pool = [...traps, ...recalls];
  const out: Card[] = [];
  let lastCh: Id | null = null;
  while (pool.length) {
    let i = pool.findIndex((c) => ix.beatById.get(c.beatId)?.chapterId !== lastCh);
    if (i < 0) i = 0;
    const [c] = pool.splice(i, 1);
    if (!c) break;
    out.push(c);
    lastCh = ix.beatById.get(c.beatId)?.chapterId ?? null;
  }
  return out;
}

/**
 * After an answer inside a session: a missed Check (or Recall) gets one retry later
 * in the SAME session, on a different question for the same beat if one exists.
 * Returns the card to insert ~4 cards later, or null.
 */
export function followUp(course: Course, state: LearnerState, card: Card, correct: boolean, at: number, usedToday: Set<Id>): Card | null {
  if (correct || card.type === 'learn' || card.type === 'exam') return null;
  const ix = index(course, state);
  const q = pickQuestion(ix, state, card.beatId, at, usedToday) ?? (card.questionId ? ix.qById.get(card.questionId) ?? null : null);
  if (!q) return null;
  return { type: 'recall', beatId: card.beatId, questionId: q.id, seconds: q.expectedSeconds, reason: 'retry after a miss' };
}

export interface Feasibility {
  fits: boolean;
  remainingBeats: number;
  newBeatsPerDay: number | null;
  /** Estimated minutes/day to finish the book before exam mode and keep it reviewed. */
  neededMinutes: number | null;
}

/** Honest check: can the book be finished by the exam at the learner's minutes per day? */
export function feasibility(course: Course, state: LearnerState, at: number): Feasibility {
  const fresh = course.beats.filter((b) => !state.memory[b.id]);
  const left = daysLeft(state, at);
  const perDay = pace(fresh.length, left);
  if (left === null || perDay === null) return { fits: true, remainingBeats: fresh.length, newBeatsPerDay: null, neededMinutes: null };
  const avgQ = course.questions.reduce((s, q) => s + q.expectedSeconds, 0) / Math.max(1, course.questions.length);
  const avgLearn = course.beats.reduce((s, b) => s + b.learnSeconds, 0) / Math.max(1, course.beats.length);
  const learnDays = Math.max(1, left - EXAM_MODE_DAYS);
  const newSec = fresh.length * (avgLearn + avgQ);
  const reviewSec = course.beats.length * REVIEWS_PER_BEAT * avgQ * Math.min(1, learnDays / 100);
  const neededMinutes = Math.ceil((newSec + reviewSec) / learnDays / 60);
  return { fits: neededMinutes <= state.dailyMinutes, remainingBeats: fresh.length, newBeatsPerDay: perDay, neededMinutes };
}

/** Recall a beat would have on `when` if not reviewed again (for "durable on exam day"). */
export function recallOn(state: LearnerState, beatId: Id, when: number): number {
  const m = state.memory[beatId];
  return m ? retrievability((when - m.last) / DAY_MS, m.s) : 0;
}
