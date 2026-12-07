/**
 * @module coach-app/model
 * A learner's saved progress for one paper, and the read-outs every screen is built from.
 * Pure functions over the coach engine (src/coach): no React, no I/O.
 */
import { DAY_MS, recallAt, retrievability } from '@/coach/fsrs';
import { gapDays, type DayOf } from '@/coach/ladder';
import { ENGINE_VERSION, applyAttempt, isCold, isDue, newLearner } from '@/coach/learner';
import { apportion, buildMock } from '@/coach/mocks';
import { EXAM_MODE_DAYS, feasibility, planSession, type Plan } from '@/coach/planner';
import { beatStatus, pCorrect, grades as engineGrades, progressByChapter, type AnswerRecord, type BeatStatus, type MockRecord } from '@/coach/progress';
import { reviewQueue, type ReviewItem } from '@/coach/review';
import { PAGES_3A2, syntheticCourse } from '@/coach/sim';
import type { Attempt, Card, Course, Id, LearnerState, Question } from '@/coach/types';
import { PILOT_PLAN, chapterLessons, course, lessonById, type Lesson } from './content';

export const PAPER_ID = '3A2';
/**
 * The real 3A2 paper: 100 questions in 180 minutes, drawn across the chapters by the marks
 * each carries. A mock is exactly that paper (founder, 2026-12-07). Chapters not built yet
 * can't supply questions, so until they are, a mock is the built chapters' share of the 100,
 * at the same pace.
 */
export const PAPER_QUESTIONS = 100;
export const PAPER_MINUTES = 180;
export const examMinutes = (questions: number) => Math.max(1, Math.round((questions * PAPER_MINUTES) / PAPER_QUESTIONS));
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
  kind: 'daily' | 'review' | 'learn' | 'lesson';
}

export interface ExamAnswer {
  label: string | null;
  /** Total ms spent on this question across visits. */
  ms: number;
}

export interface Exam {
  id: string;
  /** A mock is the whole paper; a chapter exam closes a chapter (absent on older saves = mock). */
  kind?: 'mock' | 'chapter';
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
    state: { ...newLearner(course, userId, now + 120 * DAY_MS, 45), engine: ENGINE_VERSION },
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
/** The learner's calendar day number (local zone): the review ladder counts these. */
export const localDay: DayOf = (t) => {
  const d = new Date(t);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
};
/** Local midnight that starts a calendar day number. */
export function dayStart(day: number): number {
  const u = new Date(day * DAY_MS);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()).getTime();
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

const PLAN = { ...PILOT_PLAN, dayOf: localDay };

/** The smallest session offered once the day's target is met ("keep going"). */
const MIN_SESSION_MINUTES = 10;

/** Today's session: sized to what's left of the day's target (all of it before any study). */
export function todayPlan(p: Progress, now: number): Plan {
  const left = p.state.dailyMinutes - studyMinutes(p, now);
  return planSession(course, p.state, now, { ...PLAN, minutes: Math.max(MIN_SESSION_MINUTES, left) });
}

export function studiedToday(p: Progress, now: number): SessionLog[] {
  const k = dayKey(now);
  return p.sessions.filter((s) => dayKey(s.at) === k);
}

/**
 * Seconds a session log may claim: generous per answer and per lesson. New logs count active
 * time only (active-time.ts); this keeps older logs, which counted a screen left open, honest.
 */
function logSeconds(s: SessionLog): number {
  return Math.min(s.seconds, 60 + s.answered * 240 + s.learned * 900);
}

/** Seconds actually spent on questions and lessons on one local day: sessions, practice, exams. */
export function studySeconds(p: Progress, key: string): number {
  const sessions = p.sessions.filter((s) => dayKey(s.at) === key).reduce((n, s) => n + logSeconds(s), 0);
  const exams = p.exams
    .filter((e) => dayKey(e.startedAt) === key)
    .reduce((n, e) => n + Math.min(e.endsAt - e.startedAt, Object.values(e.answers).reduce((m, a) => m + a.ms, 0)) / 1000, 0);
  return Math.round(sessions + exams);
}

/** Days in a row with some study, ending today (or yesterday, if today hasn't started yet). */
export function streakDays(p: Progress, now: number): number {
  let n = 0;
  let at = startOfDay(now);
  if (!studySeconds(p, dayKey(at))) at = startOfDay(at - 12 * 3600_000);
  while (n < 3650 && studySeconds(p, dayKey(at)) > 0) {
    n++;
    at = startOfDay(at - 12 * 3600_000);
  }
  return n;
}

/** Whole minutes studied today. */
export function studyMinutes(p: Progress, now: number): number {
  return Math.round(studySeconds(p, dayKey(now)) / 60);
}

/** Why today's session is what it is, in one plain sentence. */
export function planReason(plan: Plan, opts: { lastBuilt?: boolean } = {}): string {
  const parts: string[] = [];
  if (plan.traps) parts.push(`${plan.traps} question${plan.traps > 1 ? 's' : ''} you missed come back first`);
  if (plan.recalls) parts.push(`${plan.recalls} topic${plan.recalls > 1 ? 's are' : ' is'} due for recall before ${plan.recalls > 1 ? 'they fade' : 'it fades'}`);
  if (plan.newBeats) {
    parts.push(opts.lastBuilt
      ? `the ${plan.newBeats === 1 ? 'last new topic' : `${plan.newBeats} new topics`} built so far, in book order. The rest unlock as chapters are released`
      : `${plan.newBeats} new topic${plan.newBeats > 1 ? 's' : ''} in book order`);
  }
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
    return { at, key, minutes: Math.floor(studySeconds(p, key) / 60) };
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

/** Topics in the whole 3A2 book (the model of it the workload check uses). */
export function bookTopics(): number {
  fullPaper ??= syntheticCourse({ pages: PAGES_3A2, seed: 7 });
  return fullPaper.beats.length;
}

export interface TopicPace {
  /** New topics a day the whole book needs to be learned before the last two weeks (exam practice). */
  perDay: number;
  learnedToday: number;
  /** Still to learn today to stay on track. */
  left: number;
  /** Topics built so far that haven't been started (what a session can teach right now). */
  available: number;
  built: number;
}

/**
 * "Learn N new topics today to stay on track": the whole book's remaining topics, as they
 * stood this morning, spread over the days before exam practice begins (the last 14 days are
 * for practice and recall, so nothing new). Fixed for the day, so it counts down as you learn.
 */
export function topicPace(p: Progress, now: number): TopicPace | null {
  const examAt = p.state.examAt;
  if (!examAt) return null;
  const today = startOfDay(now);
  const qBeat = new Map(course.questions.map((q) => [q.id, q.beatId]));
  const firstSeen = new Map<Id, number>();
  for (const a of p.attempts) {
    const b = qBeat.get(a.questionId);
    if (b && (firstSeen.get(b) ?? Infinity) > a.at) firstSeen.set(b, a.at);
  }
  const learnedToday = [...firstSeen.values()].filter((t) => t >= today).length;
  const learnedBefore = firstSeen.size - learnedToday;
  const remaining = Math.max(0, bookTopics() - learnedBefore);
  const days = daysUntil(examAt, now);
  const learnDays = days - EXAM_MODE_DAYS;
  const perDay = remaining === 0 ? 0 : learnDays <= 0 ? remaining : Math.ceil(remaining / learnDays);
  const built = course.beats.length;
  const available = course.beats.filter((b) => !p.state.memory[b.id]).length;
  return { perDay, learnedToday, left: Math.max(0, perDay - learnedToday), available, built };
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
    case 'learn': return card.reason === REREAD ? { eyebrow: 'Read it again', detail: null } : { eyebrow: 'New topic', detail: null };
    case 'check': return { eyebrow: 'Check', detail: 'on what you just read' };
    case 'trap': {
      const e = card.questionId ? p.state.exposure[card.questionId] : undefined;
      return { eyebrow: card.reason === WARMUP ? 'Warm-up · redo a miss' : 'Redo a miss', detail: e ? `you missed this ${ago(e.lastSeen)}` : null };
    }
    case 'lookup': return { eyebrow: 'Code book', detail: 'find it the way you will in the exam' };
    case 'exam': return { eyebrow: 'Exam practice', detail: 'a question you have not seen in a while' };
    default:
      if (card.reason === WARMUP) return { eyebrow: 'Warm-up', detail: mem ? `recall a topic from ${ago(mem.last)}` : null };
      if (card.reason === MIXED_IN) return { eyebrow: 'Mixed in', detail: 'a topic from a few minutes ago, now that other material has come between' };
      return { eyebrow: 'Recall', detail: mem ? `last seen ${ago(mem.last)}` : null };
  }
}

/** Plan for tomorrow morning (what the learner should expect). */
export function tomorrowPlan(p: Progress, now: number): Plan {
  return planSession(course, p.state, startOfDay(now) + DAY_MS + 7 * 3600_000, PLAN);
}

/* --------------------------------------------------------------- misses */

export interface Miss { questionId: Id; beatId: Id; chapterId: Id; lastSeen: number }
export interface MissScope { chapterId?: Id; beatId?: Id }

/**
 * Every question whose last answer was wrong, from sessions and mock exams alike. Get it
 * right (anywhere) and it leaves the list; miss it again and it stays.
 */
export function misses(p: Progress, scope: MissScope = {}): Miss[] {
  const qs = new Map(course.questions.map((q) => [q.id, q]));
  const beatCh = new Map(course.beats.map((b) => [b.id, b.chapterId]));
  const out: Miss[] = [];
  for (const [id, e] of Object.entries(p.state.exposure)) {
    const q = qs.get(id);
    if (!q || e.lastCorrect) continue;
    const chapterId = beatCh.get(q.beatId) ?? '';
    if (scope.chapterId && chapterId !== scope.chapterId) continue;
    if (scope.beatId && q.beatId !== scope.beatId) continue;
    out.push({ questionId: id, beatId: q.beatId, chapterId, lastSeen: e.lastSeen });
  }
  return out;
}

export function missedQuestionIds(p: Progress): Id[] {
  return misses(p).map((m) => m.questionId);
}

/**
 * The order to redo misses in: the oldest miss first (it has had longest to fade), but never
 * two from the same topic back to back while another topic is waiting, so each answer is
 * recalled, not carried over from the question before.
 */
export function redoOrder(list: Miss[]): Id[] {
  const byBeat = new Map<Id, Miss[]>();
  for (const m of [...list].sort((a, b) => a.lastSeen - b.lastSeen)) {
    const l = byBeat.get(m.beatId) ?? [];
    l.push(m);
    byBeat.set(m.beatId, l);
  }
  const out: Id[] = [];
  let last: Id | null = null;
  while (out.length < list.length) {
    // The topic whose next miss is oldest, other than the one just asked (unless it's all that's left).
    const ready = [...byBeat.entries()].filter(([, l]) => l.length).sort((a, b) => a[1][0]!.lastSeen - b[1][0]!.lastSeen);
    const pick = ready.find(([id]) => id !== last) ?? ready[0]!;
    out.push(pick[1].shift()!.questionId);
    last = pick[0];
  }
  return out;
}

/** Misses grouped for the narrowing controls: chapters in book order, topics in book order. */
export function missTree(p: Progress): { chapterId: Id; title: string; count: number; topics: { beatId: Id; count: number }[] }[] {
  const list = misses(p);
  return course.chapters
    .map((c) => {
      const inCh = list.filter((m) => m.chapterId === c.id);
      const topics = course.beats
        .filter((b) => b.chapterId === c.id)
        .sort((a, b) => a.order - b.order)
        .map((b) => ({ beatId: b.id, count: inCh.filter((m) => m.beatId === b.id).length }))
        .filter((t) => t.count > 0);
      return { chapterId: c.id, title: c.title, count: inCh.length, topics };
    })
    .filter((c) => c.count > 0);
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

/**
 * The start of the day a topic is next due, or null if never learned. Its rung sets the day;
 * in the last two weeks before the exam, anything that wouldn't hold to exam day is due then.
 */
export function beatDueAt(p: Progress, beatId: Id): number | null {
  const m = p.state.memory[beatId];
  if (!m) return null;
  let due = m.dueDay;
  const examAt = p.state.examAt;
  if (examAt) {
    const examMode = localDay(examAt - EXAM_MODE_DAYS * DAY_MS);
    if (examMode < due && recallAt(m, examAt) <= 0.9) due = Math.max(localDay(m.last) + 1, examMode);
  }
  return dayStart(due);
}

/** Rung of a topic on the review ladder (null if never learned). */
export function beatStep(p: Progress, beatId: Id): number | null {
  return p.state.memory[beatId]?.step ?? null;
}

/* --------------------------------------------------------------- exams */

export function canStartExam(p: Progress): boolean {
  return !p.exams.some((e) => e.finishedAt === null);
}

/** A mock: the 100-question paper, every chapter at its share of the marks. */
export function newExam(p: Progress, userId: string, now: number): Exam {
  const number = p.exams.length + 1;
  const used = p.exams.flatMap((e) => e.questionIds);
  const mock = buildMock(course, p.state, { learnerKey: userId, number, length: PAPER_QUESTIONS, usedInMocks: used });
  const chapterIds = Object.entries(mock.byChapter).filter(([, n]) => n > 0).map(([id]) => id);
  return {
    id: `e${number}-${now.toString(36)}`, kind: 'mock', number, chapterIds, questionIds: mock.questionIds,
    startedAt: now, endsAt: now + examMinutes(mock.questionIds.length) * 60_000, answers: {}, flagged: [], finishedAt: null, score: null,
  };
}

/** How the 100 questions fall across the chapters, and how many each built chapter supplies. */
export function paperBlueprint(e: Exam): { chapterId: Id; title: string; share: number; supplied: number }[] {
  const qBeat = new Map(course.questions.map((q) => [q.id, q.beatId]));
  const beatCh = new Map(course.beats.map((b) => [b.id, b.chapterId]));
  const supplied = new Map<Id, number>();
  for (const id of e.questionIds) {
    const ch = beatCh.get(qBeat.get(id) ?? '');
    if (ch) supplied.set(ch, (supplied.get(ch) ?? 0) + 1);
  }
  const shares = apportion(Object.fromEntries(course.chapters.map((c) => [c.id, c.weight])), PAPER_QUESTIONS);
  return course.chapters.map((c) => ({ chapterId: c.id, title: c.title, share: shares[c.id] ?? 0, supplied: supplied.get(c.id) ?? 0 }));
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
 * RETENTION: of the exam-weighted points in the chapters built so far, how many you'd still
 * recall a week from now if you stopped studying today. "Right now" would read 100% the moment
 * you answer, so a single cram could fake it; a week out needs memories that have been spaced.
 *
 * Each topic's recall follows the forgetting curve for its rung on the review ladder, stretched
 * or shrunk by the learner's own memory: every spaced recall (an answer on a later day than the
 * topic's last one) is a test of the curve, and the stretch factor `k` that best explains the
 * learner's right and wrong answers is fitted to them (with a pull toward 1 while there's little
 * evidence). Someone who forgets faster than the standard curve sees a lower score, honestly.
 */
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
/** Spaced recalls needed before the engine says anything about the learner's own memory. */
export const CALIBRATION_MIN = 8;

export interface RetentionPoint { at: number; points: number }
export interface Calibration {
  /** Memory stretch factor: 1 = the standard curve; 2 = memories last twice as long. */
  k: number;
  /** Spaced recalls it was fitted on. */
  n: number;
  /** Share of those answered right. */
  observed: number;
  /** Share the standard curve expected right. */
  expected: number;
}
export interface Retention {
  /** Every point (fact) in the chapters built so far. */
  total: number;
  /** Points to retain for the pass line. */
  line: number;
  /** Points needed just to score the pass mark (the line is 1.5× this). */
  core: number;
  /** Retained points now (the last reading), and as a % of total. */
  points: number;
  pct: number;
  /** End-of-day readings from the first answer to now (the last one is now). */
  series: RetentionPoint[];
  calibration: Calibration;
  now: number;
}

const totalWeight = course.beats.reduce((s, b) => s + b.weight, 0) || 1;
const TOTAL_POINTS = course.beats.reduce((s, b) => s + b.factIds.length, 0);

/** Expected recall of one topic a week after `at`, on the learner's calibrated curve. */
function heldAhead(state: LearnerState, beatId: Id, at: number, k: number): number {
  const m = state.memory[beatId];
  if (!m) return 0;
  return retrievability((at + RETAINED_AHEAD_DAYS * DAY_MS - m.last) / DAY_MS, m.s * k);
}

/** Exam-weighted points retained at `at`: each topic counts by how much of the paper it carries. */
function retainedPoints(state: LearnerState, at: number, k: number, beats = course.beats): number {
  let w = 0;
  let all = 0;
  for (const b of beats) {
    w += b.weight * heldAhead(state, b.id, at, k);
    all += b.weight;
  }
  return all ? (w / all) * beats.reduce((s, b) => s + b.factIds.length, 0) : 0;
}

interface Probe { days: number; s: number; correct: boolean }

const K_GRID = Array.from({ length: 49 }, (_, i) => Math.exp(Math.log(0.25) + (i * Math.log(16)) / 48));

/** The stretch factor that best explains the learner's spaced recalls (MAP, log-normal prior). */
export function fitCalibration(probes: Probe[]): Calibration {
  const n = probes.length;
  const p = (x: Probe, k: number) => pCorrect(retrievability(x.days, x.s * k));
  const observed = n ? probes.filter((x) => x.correct).length / n : 0;
  const expected = n ? probes.reduce((s, x) => s + p(x, 1), 0) / n : 0;
  if (n < CALIBRATION_MIN) return { k: 1, n, observed, expected };
  let best = 1;
  let bestLl = -Infinity;
  for (const k of K_GRID) {
    let ll = -(Math.log(k) ** 2) / (2 * 0.6 ** 2);
    for (const x of probes) {
      const q = Math.min(0.999, Math.max(0.001, p(x, k)));
      ll += Math.log(x.correct ? q : 1 - q);
    }
    if (ll > bestLl) { bestLl = ll; best = k; }
  }
  return { k: best, n, observed, expected };
}

/** A blank memory, for replaying the answer log. */
function blank(state: LearnerState): LearnerState {
  const { pace: _pace, ...rest } = state;
  return { ...rest, memory: {}, exposure: {}, traps: [], engine: ENGINE_VERSION };
}

/** Replays the answer log once: calibrates, then reads retention at the end of every day. */
export function retention(p: Progress, now: number): Retention {
  const total = TOTAL_POINTS;
  const attempts = [...p.attempts].filter((a) => a.at <= now).sort((a, b) => a.at - b.at);
  const probes: Probe[] = [];
  const states: { at: number; state: LearnerState }[] = [];
  let state = blank(p.state);
  let i = 0;
  // Local midnights (DST-safe: a day is 23 to 25 hours), reading each day at its end, today at now.
  const nextMidnight = (t: number) => startOfDay(t + DAY_MS + 3 * 3600_000);
  if (attempts.length) {
    for (let day = startOfDay(attempts[0]!.at); day <= now; day = nextMidnight(day)) {
      const end = Math.min(now, nextMidnight(day) - 1);
      while (i < attempts.length && attempts[i]!.at <= end) {
        const a = attempts[i]!;
        const q = qIndex.get(a.questionId);
        if (q) {
          const m = state.memory[q.beatId];
          if (m && !a.assisted && localDay(a.at) > localDay(m.last)) probes.push({ days: (a.at - m.last) / DAY_MS, s: m.s, correct: a.correct });
          state = applyAttempt(state, q, a, localDay);
        }
        i++;
      }
      states.push({ at: end, state });
    }
  }
  const calibration = fitCalibration(probes);
  const series = states.map((x) => ({ at: x.at, points: Math.round(retainedPoints(x.state, x.at, calibration.k) * 10) / 10 }));
  const points = series.at(-1)?.points ?? 0;
  return {
    total, line: Math.ceil(PASS_LINE_SHARE * total), core: Math.ceil(CORE_SHARE * total),
    points, pct: Math.round((100 * points) / Math.max(1, total)), series, calibration, now,
  };
}

/** Retention % for one chapter, on the same calibrated curve. */
export function chapterRetention(p: Progress, chapterId: Id, now: number, k: number): number | null {
  const beats = course.beats.filter((b) => b.chapterId === chapterId);
  if (!beats.length) return null;
  const total = beats.reduce((s, b) => s + b.factIds.length, 0);
  return Math.round((100 * retainedPoints(p.state, now, k, beats)) / Math.max(1, total));
}

/* --------------------------------------------------------------- grade */

/**
 * GRADE (founder, 2026-12-07): the average of your best score on each chapter exam, weighted
 * by the marks each chapter carries. Chapters without a chapter exam yet don't count; with
 * none at all there's no grade.
 */
export interface GradeRow { chapterId: Id; pct: number | null; tries: number }
export interface Grade { pct: number | null; chapters: GradeRow[]; graded: number }

export function bestGrade(p: Progress): Grade {
  const chapters = course.chapters.map((c) => {
    const done = p.exams.filter((e) => e.kind === 'chapter' && e.finishedAt && e.chapterIds[0] === c.id && e.score !== null);
    return { chapterId: c.id, pct: done.length ? Math.max(...done.map((e) => e.score!)) : null, tries: done.length, weight: c.weight };
  });
  const graded = chapters.filter((c) => c.pct !== null);
  const w = graded.reduce((n, c) => n + c.weight, 0);
  const pct = graded.length ? Math.round(graded.reduce((n, c) => n + c.weight * c.pct!, 0) / w) : null;
  return { pct, graded: graded.length, chapters: chapters.map(({ chapterId, pct: x, tries }) => ({ chapterId, pct: x, tries })) };
}

/* --------------------------------------------------------------- guided learning */

/** Practice questions for a topic, least recently seen first (never the exam-reserved ones). */
function topicQuestions(p: Progress, beatId: Id): Question[] {
  const sealed = new Set(p.state.sealed);
  return course.questions
    .filter((q) => q.beatId === beatId && !sealed.has(q.id))
    .sort((a, b) => (p.state.exposure[a.id]?.lastSeen ?? -1) - (p.state.exposure[b.id]?.lastSeen ?? -1) || a.id.localeCompare(b.id));
}

export const REREAD = 'read it again';

/**
 * A guided session on one topic or one chapter: teach, recall, space.
 *  - New topic: the lesson, then a check on it.
 *  - Learned topic: recall first (retrieval before re-reading strengthens memory more), then
 *    the lesson again, then a different question on it.
 *  - Chapter: what's due in it (misses first), then its next topics in book order, lesson then
 *    check; if nothing is due or new, the weakest learned topics, recalled early.
 */
export function learnPlan(p: Progress, scope: { chapterId?: Id; beatId?: Id }, now: number): Card[] {
  const card = (type: Card['type'], q: Question, reason: string): Card => ({ type, beatId: q.beatId, questionId: q.id, seconds: q.expectedSeconds, reason });
  if (scope.beatId) {
    const b = course.beats.find((x) => x.id === scope.beatId);
    if (!b) return [];
    const qs = topicQuestions(p, b.id);
    const learn: Card = { type: 'learn', beatId: b.id, seconds: b.learnSeconds, reason: 'next in the book' };
    if (!p.state.memory[b.id]) return qs[0] ? [learn, card('check', qs[0], 'check what was just taught')] : [learn];
    const out: Card[] = [];
    if (qs[0]) out.push(card('recall', qs[0], 'recall before re-reading'));
    out.push({ ...learn, reason: REREAD });
    if (qs[1]) out.push(card('recall', qs[1], 'recall after re-reading'));
    return out;
  }
  if (!scope.chapterId) return [];
  const beats = course.beats.filter((b) => b.chapterId === scope.chapterId);
  if (!beats.length) return [];
  const ids = new Set(beats.map((b) => b.id));
  const sub: Course = { ...course, beats, questions: course.questions.filter((q) => ids.has(q.beatId)) };
  const minutes = Math.min(25, p.state.dailyMinutes);
  const plan = planSession(sub, { ...p.state, examAt: null }, now, { ...PLAN, minutes });
  if (plan.cards.length) return plan.cards;
  // Everything learned and nothing due: recall the weakest early (it can only catch a slip).
  return beats
    .filter((b) => p.state.memory[b.id])
    .sort((a, b) => (p.state.memory[a.id]!.step - p.state.memory[b.id]!.step) || recallAt(p.state.memory[a.id], now) - recallAt(p.state.memory[b.id], now))
    .slice(0, 6)
    .flatMap((b) => {
      const q = topicQuestions(p, b.id)[0];
      return q ? [card('recall', q, 'strengthen the weakest')] : [];
    });
}

/** What a chapter's guided session would hold right now (for its button). */
export function chapterNext(p: Progress, chapterId: Id, now: number): { due: number; nextTitleId: Id | null; started: boolean } {
  const beats = course.beats.filter((b) => b.chapterId === chapterId).sort((a, b) => a.order - b.order);
  const ids = new Set(beats.map((b) => b.id));
  const today = localDay(now);
  const due = beats.filter((b) => isDue(p.state, b.id, now, localDay)).length
    + p.state.traps.filter((t) => ids.has(t.beatId) && localDay(t.dueAt) <= today).length;
  return { due, nextTitleId: beats.find((b) => !p.state.memory[b.id])?.id ?? null, started: beats.some((b) => p.state.memory[b.id]) };
}

/* --------------------------------------------------------------- lessons */

/** Card reasons a lesson uses (cardContext labels them). */
export const WARMUP = 'warm-up';
export const MIXED_IN = 'mixed in';
export const AGAIN = 'go through again';

export interface LessonView {
  lesson: Lesson;
  total: number;
  learned: number;
  /** Topics in it due for recall today (misses included). */
  due: number;
  /** The next topic to teach (null once all are learned). */
  nextBeatId: Id | null;
  state: 'new' | 'part' | 'done';
}

export function lessonViews(p: Progress, chapterId: Id, now: number): LessonView[] {
  const today = localDay(now);
  const trapped = new Set(p.state.traps.filter((t) => localDay(t.dueAt) <= today).map((t) => t.beatId));
  return chapterLessons(chapterId).map((lesson) => {
    const learned = lesson.beatIds.filter((id) => p.state.memory[id]).length;
    const due = lesson.beatIds.filter((id) => p.state.memory[id] && (trapped.has(id) || isDue(p.state, id, now, localDay))).length;
    const nextBeatId = lesson.beatIds.find((id) => !p.state.memory[id]) ?? null;
    return { lesson, total: lesson.beatIds.length, learned, due, nextBeatId, state: learned === 0 ? 'new' : learned < lesson.beatIds.length ? 'part' : 'done' };
  });
}

/** The lesson to open next in a chapter: the first one not finished, else the first. */
export function currentLesson(p: Progress, chapterId: Id, now: number): LessonView | null {
  const v = lessonViews(p, chapterId, now);
  return v.find((x) => x.state !== 'done') ?? v[0] ?? null;
}

/**
 * One lesson, taught the way memory works:
 *  1. Warm-up: anything in this lesson due for recall (misses first); on a resume with nothing
 *     due, the last topic you learned here, so the new material lands on something active.
 *  2. Each new topic in book order: taught in short steps, then checked straight away.
 *  3. Every third new topic, one taught two topics back comes back mixed in, so it's recalled
 *     after other material has pushed it out of short-term memory.
 *  4. A finished lesson, gone through again: recall each topic, weakest first.
 * A miss also gets a retry later in the lesson (the session adds it).
 */
export function lessonPlan(p: Progress, lessonId: Id, now: number): Card[] {
  const l = lessonById(lessonId);
  if (!l) return [];
  const beat = new Map(course.beats.map((b) => [b.id, b]));
  const card = (type: Card['type'], q: Question, reason: string): Card => ({ type, beatId: q.beatId, questionId: q.id, seconds: q.expectedSeconds, reason });
  const today = localDay(now);
  const trapped = new Set(p.state.traps.filter((t) => localDay(t.dueAt) <= today).map((t) => t.beatId));
  const out: Card[] = [];
  const used = new Set<Id>();
  const ask = (id: Id) => topicQuestions(p, id).find((q) => !used.has(q.id)) ?? topicQuestions(p, id)[0];

  const learned = l.beatIds.filter((id) => p.state.memory[id]);
  const fresh = l.beatIds.filter((id) => !p.state.memory[id]);
  const due = learned.filter((id) => trapped.has(id) || isDue(p.state, id, now, localDay))
    .sort((a, b) => Number(trapped.has(b)) - Number(trapped.has(a))).slice(0, 3);
  const warm = due.length ? due : fresh.length && learned.length
    ? [learned.reduce((x, y) => ((p.state.memory[y]!.last > p.state.memory[x]!.last) ? y : x))] : [];
  for (const id of warm) {
    const q = ask(id);
    if (q) { used.add(q.id); out.push(card(trapped.has(id) ? 'trap' : 'recall', q, WARMUP)); }
  }

  const taught: Id[] = [];
  for (const id of fresh) {
    const b = beat.get(id);
    if (!b) continue;
    out.push({ type: 'learn', beatId: id, seconds: b.learnSeconds, reason: 'next in the book' });
    const q = ask(id);
    if (q) { used.add(q.id); out.push(card('check', q, 'check what was just taught')); }
    taught.push(id);
    if (taught.length % 3 === 0) {
      const back = taught[taught.length - 3]!;
      const rq = topicQuestions(p, back).find((x) => !used.has(x.id)) ?? topicQuestions(p, back)[0];
      if (rq) { used.add(rq.id); out.push(card('recall', rq, MIXED_IN)); }
    }
  }

  if (!fresh.length && !due.length) {
    const weakest = [...learned].sort((a, b) => (p.state.memory[a]!.step - p.state.memory[b]!.step) || recallAt(p.state.memory[a], now) - recallAt(p.state.memory[b], now));
    for (const id of weakest) {
      const q = ask(id);
      if (q) { used.add(q.id); out.push(card('recall', q, AGAIN)); }
    }
  }
  return out;
}

/* --------------------------------------------------------------- chapter exam */

/** A chapter exam asks one question per topic (the topics drawn by their weight if there are many). */
export const CHAPTER_EXAM_MAX = 30;

export interface ChapterExamInfo {
  /** Every topic in the chapter has been learned. */
  ready: boolean;
  learned: number;
  total: number;
  questions: number;
  minutes: number;
  best: number | null;
  tries: number;
  /** An exam (of either kind) in progress: finish it first. */
  active: Exam | null;
}

export function chapterExamInfo(p: Progress, chapterId: Id): ChapterExamInfo {
  const beats = course.beats.filter((b) => b.chapterId === chapterId);
  const withQs = new Set(course.questions.map((q) => q.beatId));
  const questions = Math.min(CHAPTER_EXAM_MAX, beats.filter((b) => withQs.has(b.id)).length);
  const learned = beats.filter((b) => p.state.memory[b.id]).length;
  const done = p.exams.filter((e) => e.kind === 'chapter' && e.finishedAt && e.chapterIds[0] === chapterId && e.score !== null);
  return {
    ready: beats.length > 0 && learned === beats.length, learned, total: beats.length, questions, minutes: examMinutes(questions),
    best: done.length ? Math.max(...done.map((e) => e.score!)) : null, tries: done.length,
    active: p.exams.find((e) => e.finishedAt === null) ?? null,
  };
}

export function newChapterExam(p: Progress, userId: string, chapterId: Id, now: number): Exam {
  const number = p.exams.length + 1;
  const used = p.exams.flatMap((e) => e.questionIds);
  const { questions } = chapterExamInfo(p, chapterId);
  const mock = buildMock(course, p.state, { learnerKey: userId, number, length: questions, usedInMocks: used, chapterIds: [chapterId] });
  return {
    id: `c${number}-${now.toString(36)}`, kind: 'chapter', number, chapterIds: [chapterId], questionIds: mock.questionIds,
    startedAt: now, endsAt: now + examMinutes(mock.questionIds.length) * 60_000, answers: {}, flagged: [], finishedAt: null, score: null,
  };
}

/** "Valves chapter exam" / "Mock exam 2" (mocks numbered among mocks). */
export function examName(p: Progress, e: Exam): string {
  if (e.kind === 'chapter') return `${course.chapters.find((c) => c.id === e.chapterIds[0])?.title ?? 'Chapter'} chapter exam`;
  const n = p.exams.filter((x) => x.kind !== 'chapter' && x.number <= e.number).length;
  return `Mock exam ${n}`;
}

/** Days until a rung's gap, for copy. */
export const stepGap = gapDays;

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
  return { ...p, state: applyAttempt(p.state, q, a, localDay), attempts: [...p.attempts, { ...a, cold }] };
}

/** Rebuild memory from the attempt log (after a merge). Settings are kept. */
export function rebuild(p: Progress): Progress {
  let state: LearnerState = blank(p.state);
  const attempts: StoredAttempt[] = [];
  for (const a of [...p.attempts].sort((x, y) => x.at - y.at)) {
    const q = qIndex.get(a.questionId);
    if (!q) continue;
    attempts.push({ ...a, cold: isCold(state, q.id, a.at) });
    state = applyAttempt(state, q, a, localDay);
  }
  return { ...p, state, attempts };
}

/** Saves built by older memory rules are rebuilt from their answer log (nothing is lost). */
export function upgrade(p: Progress): Progress {
  return p.state.engine === ENGINE_VERSION ? p : rebuild(p);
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
