/**
 * @module coach-app/model
 * A learner's saved progress for one paper, and the read-outs every screen is built from.
 * Pure functions over the coach engine (src/coach): no React, no I/O.
 */
import { DAY_MS, recallAt } from '@/coach/fsrs';
import { applyAttempt, isCold, newLearner } from '@/coach/learner';
import { buildMock } from '@/coach/mocks';
import { feasibility, planSession, type Plan } from '@/coach/planner';
import { beatStatus, grades as engineGrades, progressByChapter, type AnswerRecord, type BeatStatus, type MockRecord } from '@/coach/progress';
import { reviewQueue, type ReviewItem } from '@/coach/review';
import { PAGES_3A2, syntheticCourse } from '@/coach/sim';
import type { Attempt, Card, Id, LearnerState, Question } from '@/coach/types';
import { PILOT_PLAN, course } from './content';

export const PAPER_ID = '3A2';
/** Pilot exams: 15 questions at the real paper's pace (180 min / 100 questions). */
export const EXAM_LENGTH = 15;
export const EXAM_MINUTES = Math.round((EXAM_LENGTH * 180) / 100);
export const PASS = 65;
const MAX_ATTEMPTS = 20000;
const MAX_SESSIONS = 400;

export type Theme = 'system' | 'light' | 'dark';

export interface SessionLog {
  at: number;
  /** Active seconds spent. */
  seconds: number;
  answered: number;
  right: number;
  learned: number;
  kind: 'daily' | 'review';
}

export interface ExamAnswer {
  label: string | null;
  /** Total ms spent on this question across visits. */
  ms: number;
}

export interface Exam {
  id: string;
  number: number;
  chapterIds: Id[];
  questionIds: Id[];
  startedAt: number;
  /** Deadline in epoch ms. */
  endsAt: number;
  answers: Record<Id, ExamAnswer>;
  flagged: Id[];
  finishedAt: number | null;
  /** Filled on submit. */
  score: number | null;
}

/** One answer, as given. The learner's memory is rebuilt from these, so devices merge exactly. */
export interface StoredAttempt extends Attempt {
  /** First sight (or faded past the cold window) when answered: counts toward grades. */
  cold: boolean;
}

export interface Progress {
  v: 2;
  paperId: string;
  setupAt: number | null;
  /** When exam date / minutes / prefs last changed (the newer copy wins on merge). */
  settingsAt: number;
  /** Set by "Reset my progress": anything older is dropped on every device's next merge. */
  resetAt?: number;
  examBooked: boolean;
  /** Derived from `attempts` (kept for speed); rebuilt on merge. */
  state: LearnerState;
  attempts: StoredAttempt[];
  sessions: SessionLog[];
  exams: Exam[];
  prefs: { theme: Theme; haptics: boolean };
}

export function newProgress(userId: string, now: number): Progress {
  return {
    v: 2,
    paperId: PAPER_ID,
    setupAt: null,
    settingsAt: now,
    examBooked: false,
    state: newLearner(course, userId, now + 120 * DAY_MS, 45),
    attempts: [],
    sessions: [],
    exams: [],
    prefs: { theme: 'system', haptics: true },
  };
}

/** Accept only a well-formed saved document (anything else is treated as no data). */
export function isProgress(x: unknown): x is Progress {
  const p = x as Progress;
  return !!p && p.v === 2 && typeof p.paperId === 'string' && !!p.state && typeof p.state.memory === 'object'
    && Array.isArray(p.attempts) && Array.isArray(p.sessions) && Array.isArray(p.exams) && !!p.prefs;
}

/** Keep the document bounded: old answer and session logs roll off. */
export function trim(p: Progress): Progress {
  return {
    ...p,
    attempts: p.attempts.length > MAX_ATTEMPTS ? p.attempts.slice(-MAX_ATTEMPTS) : p.attempts,
    sessions: p.sessions.length > MAX_SESSIONS ? p.sessions.slice(-MAX_SESSIONS) : p.sessions,
  };
}

/* --------------------------------------------------------------- time */

export function dayKey(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function startOfDay(at: number): number {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
export function daysUntil(at: number, now: number): number {
  return Math.round((startOfDay(at) - startOfDay(now)) / DAY_MS);
}
export const fmtDay = (at: number) => new Date(at).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });
export const fmtLong = (at: number) => new Date(at).toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' });
export const fmtDate = (at: number) => new Date(at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
export function greeting(now: number): string {
  const h = new Date(now).getHours();
  return h < 5 ? 'Late shift' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
export function minutesLabel(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() : `${m} min`;
}

/* --------------------------------------------------------------- today */

export function todayPlan(p: Progress, now: number): Plan {
  return planSession(course, p.state, now, PILOT_PLAN);
}

export function studiedToday(p: Progress, now: number): SessionLog[] {
  const k = dayKey(now);
  return p.sessions.filter((s) => dayKey(s.at) === k);
}

/** Why today's session is what it is, in one plain sentence. */
export function planReason(plan: Plan): string {
  const parts: string[] = [];
  if (plan.traps) parts.push(`${plan.traps} question${plan.traps > 1 ? 's' : ''} you missed come back first`);
  if (plan.recalls) parts.push(`${plan.recalls} topic${plan.recalls > 1 ? 's are' : ' is'} due for recall before ${plan.recalls > 1 ? 'they fade' : 'it fades'}`);
  if (plan.newBeats) parts.push(`${plan.newBeats} new topic${plan.newBeats > 1 ? 's' : ''} in book order`);
  if (!parts.length) return 'A short top-up on topics that are close to fading.';
  const s = parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, then ${parts.at(-1)}` : parts[0]!;
  return `${s[0]!.toUpperCase()}${s.slice(1)}.`;
}

export interface ChapterView {
  id: Id;
  order: number;
  title: string;
  hasContent: boolean;
  beats: Record<BeatStatus, number>;
  total: number;
  facts: number;
  factsDurable: number;
  /** % of facts durable for exam day. */
  pct: number;
  traps: number;
  started: boolean;
  tone: 'none' | 'part' | 'ok' | 'warn';
}

export function chapterViews(p: Progress, now: number): ChapterView[] {
  const traps = new Map<Id, number>();
  const beatCh = new Map(course.beats.map((b) => [b.id, b.chapterId]));
  for (const t of p.state.traps) {
    const ch = beatCh.get(t.beatId);
    if (ch) traps.set(ch, (traps.get(ch) ?? 0) + 1);
  }
  const withContent = new Set(course.beats.map((b) => b.chapterId));
  return progressByChapter(course, p.state, now).map((c) => {
    const ch = course.chapters.find((x) => x.id === c.chapterId)!;
    const total = c.beats.new + c.beats.learning + c.beats.shaky + c.beats.durable;
    const started = total > 0 && c.beats.new < total;
    const pct = c.facts ? Math.round((100 * c.factsDurable) / c.facts) : 0;
    const nTraps = traps.get(c.chapterId) ?? 0;
    const tone: ChapterView['tone'] = !started ? 'none' : pct >= 90 && nTraps === 0 ? 'ok' : nTraps > 0 || c.beats.shaky > 0 ? 'warn' : 'part';
    return {
      id: c.chapterId, order: ch.order, title: c.title, hasContent: withContent.has(c.chapterId),
      beats: c.beats, total, facts: c.facts, factsDurable: c.factsDurable, pct, traps: nTraps, started, tone,
    };
  });
}

export function lockedIn(views: ChapterView[]): { durable: number; facts: number } {
  return views.reduce((a, c) => ({ durable: a.durable + c.factsDurable, facts: a.facts + c.facts }), { durable: 0, facts: 0 });
}

/** Minutes studied on each of the last 7 days (oldest first). */
export function lastWeek(p: Progress, now: number): { at: number; key: string; minutes: number }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const at = startOfDay(now) - (6 - i) * DAY_MS;
    const key = dayKey(at);
    const seconds = p.sessions.filter((s) => dayKey(s.at) === key).reduce((n, s) => n + s.seconds, 0);
    return { at, key, minutes: Math.round(seconds / 60) };
  });
}

/* --------------------------------------------------------------- setup */

let fullPaper: ReturnType<typeof syntheticCourse> | null = null;
/**
 * The honest workload check runs on a model of the WHOLE 3A2 book (page counts per
 * chapter), not on the pilot, because the plan a learner commits to is for the paper.
 */
export function wholeBookNeed(examAt: number, minutes: number, now: number) {
  fullPaper ??= syntheticCourse({ pages: PAGES_3A2, seed: 7 });
  const learner = { ...newLearner(fullPaper, 'estimate', examAt, minutes), sealed: [] };
  const f = feasibility(fullPaper, learner, now);
  return { fits: f.fits, neededMinutes: f.neededMinutes ?? minutes, topics: fullPaper.beats.length };
}

/* --------------------------------------------------------------- session context */

export interface CardContext {
  eyebrow: string;
  /** e.g. "learned 4 days ago" / "you missed it on Tue". */
  detail: string | null;
}

export function cardContext(p: Progress, card: Card, now: number): CardContext {
  const mem = p.state.memory[card.beatId];
  const ago = (t: number) => {
    const d = daysUntil(now, t);
    return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
  };
  switch (card.type) {
    case 'learn': return { eyebrow: 'New topic', detail: null };
    case 'check': return { eyebrow: 'Check', detail: 'on what you just read' };
    case 'trap': {
      const e = card.questionId ? p.state.exposure[card.questionId] : undefined;
      return { eyebrow: 'Clear a miss', detail: e ? `you missed this ${ago(e.lastSeen)}` : null };
    }
    case 'lookup': return { eyebrow: 'Code book', detail: 'find it the way you will in the exam' };
    case 'exam': return { eyebrow: 'Exam practice', detail: 'a question you have not seen in a while' };
    default: return { eyebrow: 'Recall', detail: mem ? `last seen ${ago(mem.last)}` : null };
  }
}

/** Plan for tomorrow morning (what the learner should expect). */
export function tomorrowPlan(p: Progress, now: number): Plan {
  return planSession(course, p.state, startOfDay(now) + DAY_MS + 7 * 3600_000, PILOT_PLAN);
}

/* --------------------------------------------------------------- review */

export function missedQuestionIds(p: Progress): Id[] {
  const sealed = new Set(p.state.sealed);
  return Object.entries(p.state.exposure).filter(([id, e]) => !e.lastCorrect && !sealed.has(id)).map(([id]) => id);
}

export function fadingBeats(p: Progress, now: number): Id[] {
  return Object.entries(p.state.memory).filter(([, m]) => recallAt(m, now) < 0.85).map(([id]) => id);
}

export function reviewItems(p: Progress, scope: { chapterId?: Id; beatId?: Id; questionIds?: Id[] }, now: number): ReviewItem[] {
  if (scope.questionIds) {
    const qs = new Map(course.questions.map((q) => [q.id, q]));
    return scope.questionIds.flatMap((id) => {
      const q = qs.get(id);
      return q ? [{ questionId: id, beatId: q.beatId, why: 'missed' as const }] : [];
    });
  }
  if (scope.beatId) {
    const sealed = new Set(p.state.sealed);
    return course.questions
      .filter((q) => q.beatId === scope.beatId && !sealed.has(q.id))
      .map((q) => ({ questionId: q.id, beatId: q.beatId, why: (p.state.exposure[q.id]?.lastCorrect === false ? 'missed' : 'practice') as ReviewItem['why'] }));
  }
  return reviewQueue(course, p.state, { chapterId: scope.chapterId }, now, 20);
}

export function beatStatusOf(p: Progress, beatId: Id, now: number): BeatStatus {
  return beatStatus(p.state, beatId, now);
}

/** When a beat is next due (recall drops to 90%), as epoch ms; null if never learned. */
export function beatDueAt(p: Progress, beatId: Id): number | null {
  const m = p.state.memory[beatId];
  return m ? m.last + m.s * DAY_MS : null;
}

/* --------------------------------------------------------------- exams */

export function canStartExam(p: Progress): boolean {
  return !p.exams.some((e) => e.finishedAt === null);
}

export function newExam(p: Progress, userId: string, now: number): Exam {
  const number = p.exams.length + 1;
  const used = p.exams.flatMap((e) => e.questionIds);
  const chapterIds = [...new Set(course.beats.map((b) => b.chapterId))];
  const mock = buildMock(course, p.state, { learnerKey: userId, number, length: EXAM_LENGTH, usedInMocks: used, chapterIds });
  return {
    id: `e${number}-${now.toString(36)}`, number, chapterIds, questionIds: mock.questionIds,
    startedAt: now, endsAt: now + EXAM_MINUTES * 60_000, answers: {}, flagged: [], finishedAt: null, score: null,
  };
}

export function examScore(e: Exam, correctOf: (id: Id) => string | undefined): number {
  const right = e.questionIds.filter((id) => e.answers[id]?.label && e.answers[id]!.label === correctOf(id)).length;
  return Math.round((100 * right) / Math.max(1, e.questionIds.length));
}

export function examRecords(p: Progress, correctOf: (id: Id) => string | undefined): MockRecord[] {
  return p.exams.filter((e) => e.finishedAt).map((e) => ({
    id: e.id,
    at: e.finishedAt!,
    answers: e.questionIds.map((id) => ({ questionId: id, correct: e.answers[id]?.label === correctOf(id), cold: true, at: e.finishedAt! })),
  }));
}

export function practiceRecords(p: Progress): AnswerRecord[] {
  return p.attempts.filter((a) => a.context !== 'mock').map((a) => ({ questionId: a.questionId, correct: a.correct, cold: a.cold, at: a.at }));
}

export function grades(p: Progress, correctOf: (id: Id) => string | undefined, now: number) {
  return engineGrades(course, practiceRecords(p), examRecords(p, correctOf), now);
}

/* --------------------------------------------------------------- retention (Grades chart) */

/**
 * A point is RETAINED when the engine expects you'd still recall it (90%, FSRS's target)
 * a week after the reading, without seeing it again. "Right now" would read 100% the moment
 * you answer, so a single cram could fake the line; a week out needs a real memory: a spaced
 * recall, or a quick, sure answer the first time you saw it.
 */
export const RETAINED_R = 0.9;
export const RETAINED_AHEAD_DAYS = 7;
/**
 * Share of the exam-weighted points you need retained to SCORE the pass mark, given the
 * engine's exam model (you still slip 5% on what you know; you guess 1 in 4 on what you don't):
 * 0.95r + 0.25(1 - r) = 0.65  →  r ≈ 57%. These are the "core ideas" a pass rests on.
 */
export const CORE_SHARE = (PASS / 100 - 0.25) / (0.95 - 0.25);
/** Founder rule (2026-12-07): the pass line sits at 1.5× the core ideas, for a safety margin. */
export const PASS_LINE_FACTOR = 1.5;
export const PASS_LINE_SHARE = Math.min(1, CORE_SHARE * PASS_LINE_FACTOR);

export interface RetentionPoint { at: number; points: number }
export interface Retention {
  /** Every point (fact) in the chapters built so far. */
  total: number;
  /** Points to retain for the pass line. */
  line: number;
  /** Points needed just to score the pass mark (the line is 1.5× this). */
  core: number;
  /** End-of-day readings from the first answer to now (the last one is now). */
  series: RetentionPoint[];
  now: number;
}

const totalWeight = course.beats.reduce((s, b) => s + b.weight, 0) || 1;
const TOTAL_POINTS = course.beats.reduce((s, b) => s + b.factIds.length, 0);

/** Exam-weighted points retained at `at`: each topic counts by how much of the paper it carries. */
function retainedPoints(state: LearnerState, at: number): number {
  let w = 0;
  const ahead = at + RETAINED_AHEAD_DAYS * DAY_MS;
  for (const b of course.beats) if (recallAt(state.memory[b.id], ahead) >= RETAINED_R) w += b.weight;
  return (w / totalWeight) * TOTAL_POINTS;
}

/** Replays the answer log once and reads retention at the end of every day. */
export function retention(p: Progress, now: number): Retention {
  const total = TOTAL_POINTS;
  const out: Retention = { total, line: Math.ceil(PASS_LINE_SHARE * total), core: Math.ceil(CORE_SHARE * total), series: [], now };
  const attempts = [...p.attempts].filter((a) => a.at <= now).sort((a, b) => a.at - b.at);
  if (!attempts.length) return out;
  let state: LearnerState = { ...p.state, memory: {}, exposure: {}, traps: [] };
  let i = 0;
  // Local midnights (DST-safe: a day is 23 to 25 hours), reading each day at its end, today at now.
  const nextMidnight = (t: number) => startOfDay(t + DAY_MS + 3 * 3600_000);
  for (let day = startOfDay(attempts[0]!.at); day <= now; day = nextMidnight(day)) {
    const end = Math.min(now, nextMidnight(day) - 1);
    while (i < attempts.length && attempts[i]!.at <= end) {
      const q = qIndex.get(attempts[i]!.questionId);
      if (q) state = applyAttempt(state, q, attempts[i]!);
      i++;
    }
    out.series.push({ at: end, points: Math.round(retainedPoints(state, end) * 10) / 10 });
  }
  return out;
}

/** How many of an exam's questions were new to you when it started. */
export function newToYou(p: Progress, e: Exam): number {
  const seen = new Set(p.attempts.filter((a) => a.at < e.startedAt && a.context !== 'mock').map((a) => a.questionId));
  for (const x of p.exams) if (x.id !== e.id && x.startedAt < e.startedAt) for (const id of x.questionIds) if (x.answers[id]?.label) seen.add(id);
  return e.questionIds.filter((id) => !seen.has(id)).length;
}

/* --------------------------------------------------------------- answering & merging */

const qIndex = new Map(course.questions.map((q) => [q.id, q]));
export const questionById = (id: Id): Question | undefined => qIndex.get(id);

/** Record one answer: memory, exposure and traps move; the attempt is logged. */
export function recordAnswer(p: Progress, a: Attempt): Progress {
  const q = qIndex.get(a.questionId);
  if (!q) return p;
  const cold = isCold(p.state, q.id, a.at);
  return { ...p, state: applyAttempt(p.state, q, a), attempts: [...p.attempts, { ...a, cold }] };
}

/** Rebuild memory from the attempt log (after a merge). Settings are kept. */
export function rebuild(p: Progress): Progress {
  let state: LearnerState = { ...p.state, memory: {}, exposure: {}, traps: [] };
  const attempts: StoredAttempt[] = [];
  for (const a of [...p.attempts].sort((x, y) => x.at - y.at)) {
    const q = qIndex.get(a.questionId);
    if (!q) continue;
    attempts.push({ ...a, cold: isCold(state, q.id, a.at) });
    state = applyAttempt(state, q, a);
  }
  return { ...p, state, attempts };
}

/**
 * Two copies of the same learner's progress (this device, and a newer one saved from
 * another device): union every answer, session and exam, take the newer settings, and
 * replay the answers so memory is exactly what it would be had it all happened on one device.
 */
export function merge(local: Progress, server: Progress): Progress {
  const resetAt = Math.max(local.resetAt ?? 0, server.resetAt ?? 0);
  const key = (a: Attempt) => `${a.questionId}@${a.at}`;
  const attempts = new Map<string, StoredAttempt>();
  for (const a of [...server.attempts, ...local.attempts]) if (a.at >= resetAt) attempts.set(key(a), a);
  const sessions = new Map<number, SessionLog>();
  for (const s of [...server.sessions, ...local.sessions]) if (s.at >= resetAt) sessions.set(s.at, s);
  const exams = new Map<string, Exam>();
  for (const e of [...server.exams, ...local.exams].filter((x) => x.startedAt >= resetAt)) {
    const prev = exams.get(e.id);
    const answered = (x: Exam) => Object.values(x.answers).filter((v) => v.label).length;
    if (!prev || (e.finishedAt && !prev.finishedAt) || (!prev.finishedAt && answered(e) > answered(prev))) exams.set(e.id, e);
  }
  const newer = local.settingsAt >= server.settingsAt ? local : server;
  const setupAts = [local.setupAt, server.setupAt].filter((x): x is number => x !== null && x >= resetAt);
  const merged: Progress = {
    ...newer,
    ...(resetAt ? { resetAt } : {}),
    setupAt: setupAts.length ? Math.min(...setupAts) : null,
    state: {
      ...newer.state,
      sealed: server.state.sealed,
      sessionDays: [...new Set([...server.state.sessionDays, ...local.state.sessionDays])]
        .filter((d) => !resetAt || d >= dayKey(resetAt)).sort(),
    },
    attempts: [...attempts.values()],
    sessions: [...sessions.values()].sort((a, b) => a.at - b.at),
    exams: [...exams.values()].sort((a, b) => a.number - b.number || a.startedAt - b.startedAt),
  };
  return rebuild(merged);
}
