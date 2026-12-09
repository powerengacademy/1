/**
 * @module coach-app/model
 * A learner's saved progress for one paper, and the read-outs every screen is built from.
 * Pure functions over the coach engine (src/coach): no React, no I/O.
 */
import { DAY_MS } from '@/coach/fsrs';
import { type DayOf } from '@/coach/ladder';
import { ENGINE_VERSION, applyAttempt, isCold, newLearner } from '@/coach/learner';
import { apportion, buildMock } from '@/coach/mocks';
import { EXAM_MODE_DAYS } from '@/coach/planner';
import type { Attempt, Card, Id, LearnerState, Question } from '@/coach/types';
import type { Lesson } from './content';
import { paperContent } from './paper-content';
import { sampleMockIds } from './access';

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
  kind: 'daily' | 'review' | 'learn' | 'lesson' | 'practice';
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
  /** The free sample mock (coach-app/access): 20 fixed questions, taken once. */
  sample?: boolean;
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

export function newProgress(userId: string, now: number, paperId: string): Progress {
  const { course } = paperContent(paperId);
  return {
    v: 2,
    paperId,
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

/** Whole minutes studied today. */
export function studyMinutes(p: Progress, now: number): number {
  return Math.round(studySeconds(p, dayKey(now)) / 60);
}

export interface ChapterView {
  id: Id;
  order: number;
  title: string;
  hasContent: boolean;
  /** Topics built in the chapter, and how many you've learned (taught and answered). */
  total: number;
  learned: number;
  /** % of its topics learned. */
  pct: number;
  facts: number;
  /** Facts of learned topics with no wrong answer still being baked in. */
  factsLocked: number;
  started: boolean;
  tone: 'none' | 'part' | 'ok';
}

export function chapterViews(p: Progress, _now?: number): ChapterView[] {
  const { course } = paperContent(p.paperId);
  // Exam misses go to Review but never take learned facts out of "locked in" (founder 2026-12-08).
  const open = new Set(baking(p, {}, { exams: false }).map((b) => b.beatId));
  return [...course.chapters].sort((a, b) => a.order - b.order).map((ch) => {
    const beats = course.beats.filter((b) => b.chapterId === ch.id);
    const learnedBeats = beats.filter((b) => p.state.memory[b.id]);
    const learned = learnedBeats.length;
    const total = beats.length;
    const facts = beats.reduce((n, b) => n + b.factIds.length, 0);
    const factsLocked = learnedBeats.filter((b) => !open.has(b.id)).reduce((n, b) => n + b.factIds.length, 0);
    const pct = total ? Math.round((100 * learned) / total) : 0;
    return {
      id: ch.id, order: ch.order, title: ch.title, hasContent: total > 0, total, learned, pct, facts, factsLocked,
      started: learned > 0, tone: learned === 0 ? 'none' : learned === total ? 'ok' : 'part',
    };
  });
}

/** Facts locked in across the book built so far. */
export function lockedIn(views: ChapterView[]): { locked: number; facts: number } {
  return views.reduce((a, c) => ({ locked: a.locked + c.factsLocked, facts: a.facts + c.facts }), { locked: 0, facts: 0 });
}

/* --------------------------------------------------------------- setup */

/** Topics in the whole book: every chapter of the paper is built. */
export function bookTopics(paperId: string): number {
  return paperContent(paperId).course.beats.length;
}

/** Topics a day the whole book needs, from scratch, to be learned before the last two weeks. */
export function startPace(paperId: string, examAt: number, now: number): number {
  const learnDays = daysUntil(examAt, now) - EXAM_MODE_DAYS;
  const topics = bookTopics(paperId);
  return learnDays <= 0 ? topics : Math.ceil(topics / learnDays);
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
  const { course } = paperContent(p.paperId);
  const examAt = p.state.examAt;
  if (!examAt) return null;
  const today = startOfDay(now);
  const qBeat = new Map(course.questions.map((q) => [q.id, q.beatId]));
  const firstSeen = new Map<Id, number>();
  for (const a of p.attempts) {
    if (a.context === 'mock') continue;
    const b = qBeat.get(a.questionId);
    if (b && (firstSeen.get(b) ?? Infinity) > a.at) firstSeen.set(b, a.at);
  }
  const learnedToday = [...firstSeen.values()].filter((t) => t >= today).length;
  const learnedBefore = firstSeen.size - learnedToday;
  const remaining = Math.max(0, bookTopics(p.paperId) - learnedBefore);
  const days = daysUntil(examAt, now);
  const learnDays = days - EXAM_MODE_DAYS;
  const perDay = remaining === 0 ? 0 : learnDays <= 0 ? remaining : Math.ceil(remaining / learnDays);
  const built = course.beats.length;
  const available = course.beats.filter((b) => !p.state.memory[b.id]).length;
  return { perDay, learnedToday, left: Math.max(0, perDay - learnedToday), available, built };
}

/* --------------------------------------------------------------- wrong answers, baked in by spacing */

export interface Miss { questionId: Id; beatId: Id; chapterId: Id; lastSeen: number }
export interface MissScope { chapterId?: Id; beatId?: Id }

/**
 * Only wrong answers are reviewed (founder, 2026-12-07: a wrong answer marks a weak concept;
 * a right one counts as learned). A question answered wrong anywhere (a lesson, practice,
 * Review or an exam) comes back in Review the next day. Each right answer on or after its day
 * moves it on: 3 days, then 7. The third right answer in a row bakes it in, and it leaves
 * Review. Wrong again at any point: back to the next day. A right answer before its day (in
 * practice, say) leaves the schedule as it is. Worked out from the answer log, so every
 * device agrees.
 */
export const BAKE_GAPS = [1, 3, 7] as const;

export interface Bake extends Miss {
  /** Right answers in a row since the last miss (0–2). */
  step: number;
  /** Local midnight of the day it's due back. */
  dueAt: number;
}

/** An answer Review learns from: the learning log (never exam context) and finished exams. */
interface ReviewEvent { questionId: Id; correct: boolean; at: number }

function reviewEvents(p: Progress, exams: boolean): ReviewEvent[] {
  const { correctOf } = paperContent(p.paperId);
  const out: ReviewEvent[] = p.attempts
    .filter((a) => a.context !== 'mock')
    .map((a) => ({ questionId: a.questionId, correct: a.correct, at: a.at }));
  if (exams) {
    for (const e of p.exams) {
      if (!e.finishedAt) continue;
      for (const id of e.questionIds) {
        const label = e.answers[id]?.label;
        if (label) out.push({ questionId: id, correct: label === correctOf(id), at: e.finishedAt });
      }
    }
  }
  return out.sort((x, y) => x.at - y.at);
}

/**
 * `exams: false` leaves out misses made in mocks and chapter exams: they are reviewed like any
 * other, but they never count against course progress (founder 2026-12-08).
 */
export function baking(p: Progress, scope: MissScope = {}, opts: { exams?: boolean } = {}): Bake[] {
  const c = paperContent(p.paperId);
  const course = c.course;
  const beatCh = new Map(course.beats.map((b) => [b.id, b.chapterId]));
  const live = new Map<Id, Bake>();
  for (const a of reviewEvents(p, opts.exams ?? true)) {
    const q = c.questionById(a.questionId);
    if (!q) continue;
    const day = localDay(a.at);
    const cur = live.get(q.id);
    if (!a.correct) {
      live.set(q.id, { questionId: q.id, beatId: q.beatId, chapterId: beatCh.get(q.beatId) ?? '', lastSeen: a.at, step: 0, dueAt: dayStart(day + BAKE_GAPS[0]) });
    } else if (cur && day >= localDay(cur.dueAt)) {
      const step = cur.step + 1;
      if (step >= BAKE_GAPS.length) live.delete(q.id);
      else live.set(q.id, { ...cur, step, lastSeen: a.at, dueAt: dayStart(day + BAKE_GAPS[step]!) });
    }
  }
  return [...live.values()].filter((b) => (!scope.chapterId || b.chapterId === scope.chapterId) && (!scope.beatId || b.beatId === scope.beatId));
}

/** Wrong answers due back today (or overdue). */
export function dueReviews(p: Progress, now: number, scope: MissScope = {}): Bake[] {
  const today = localDay(now);
  return baking(p, scope).filter((b) => localDay(b.dueAt) <= today);
}

export interface ReviewSummary { due: number; waiting: number; nextAt: number | null }

/** Due today; still being baked in but not due yet; and when the next one comes due. */
export function reviewSummary(p: Progress, now: number, scope: MissScope = {}): ReviewSummary {
  const today = localDay(now);
  const all = baking(p, scope);
  const later = all.filter((b) => localDay(b.dueAt) > today);
  return { due: all.length - later.length, waiting: later.length, nextAt: later.length ? Math.min(...later.map((b) => b.dueAt)) : null };
}

/**
 * The order to review in: the oldest first, but never two from the same topic back to back
 * while another topic is waiting, so each answer is recalled, not carried over.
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
    const ready = [...byBeat.entries()].filter(([, l]) => l.length).sort((a, b) => a[1][0]!.lastSeen - b[1][0]!.lastSeen);
    const pick = ready.find(([id]) => id !== last) ?? ready[0]!;
    out.push(pick[1].shift()!.questionId);
    last = pick[0];
  }
  return out;
}

/** Reviews due today, grouped for the narrowing controls: chapters and topics in book order. */
export function reviewTree(p: Progress, now: number): { chapterId: Id; title: string; count: number; topics: { beatId: Id; count: number }[] }[] {
  const { course } = paperContent(p.paperId);
  const list = dueReviews(p, now);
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

export function canStartExam(p: Progress): boolean {
  return !p.exams.some((e) => e.finishedAt === null);
}

/** The free sample mock: the paper's fixed 20 questions (coach-app/access), at the real pace. */
export function newSampleExam(p: Progress, now: number): Exam {
  const c = paperContent(p.paperId);
  const questionIds = sampleMockIds(c);
  const chs = new Set(questionIds.map((id) => c.beatChapter(c.questionById(id)?.beatId ?? '')));
  const number = p.exams.length + 1;
  return {
    id: `s${number}-${now.toString(36)}`, kind: 'mock', sample: true, number,
    chapterIds: c.course.chapters.filter((ch) => chs.has(ch.id)).map((ch) => ch.id), questionIds,
    startedAt: now, endsAt: now + examMinutes(questionIds.length) * 60_000, answers: {}, flagged: [], finishedAt: null, score: null,
  };
}

/** Has the learner used the free sample mock (finished or not)? */
export const tookSample = (p: Progress): boolean => p.exams.some((e) => e.sample);

/** A mock: the 100-question paper, every chapter at its share of the marks. */
export function newExam(p: Progress, userId: string, now: number): Exam {
  const { course } = paperContent(p.paperId);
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
export function paperBlueprint(p: Progress, e: Exam): { chapterId: Id; title: string; share: number; supplied: number }[] {
  const { course } = paperContent(p.paperId);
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


/**
 * Submit an exam: its finish time and score are recorded, and that's all. Its answers stay in
 * the exam: they feed Review (wrong ones) and Grades, never course progress (founder 2026-12-08).
 */
export function finishExam(p: Progress, examId: string, at: number): Progress {
  return { ...p, exams: p.exams.map((e) => (e.id === examId && !e.finishedAt ? { ...e, finishedAt: at, score: examScore(e, paperContent(p.paperId).correctOf) } : e)) };
}

export function examScore(e: Exam, correctOf: (id: Id) => string | undefined): number {
  const right = e.questionIds.filter((id) => e.answers[id]?.label && e.answers[id]!.label === correctOf(id)).length;
  return Math.round((100 * right) / Math.max(1, e.questionIds.length));
}

export interface GradeRow { chapterId: Id; pct: number | null; tries: number }
export interface Grade { pct: number | null; chapters: GradeRow[]; graded: number }

export function bestGrade(p: Progress): Grade {
  const { course } = paperContent(p.paperId);
  const chapters = course.chapters.map((c) => {
    const done = p.exams.filter((e) => e.kind === 'chapter' && e.finishedAt && e.chapterIds[0] === c.id && e.score !== null);
    return { chapterId: c.id, pct: done.length ? Math.max(...done.map((e) => e.score!)) : null, tries: done.length, weight: c.weight };
  });
  const graded = chapters.filter((c) => c.pct !== null);
  const w = graded.reduce((n, c) => n + c.weight, 0);
  const pct = graded.length ? Math.round(graded.reduce((n, c) => n + c.weight * c.pct!, 0) / w) : null;
  return { pct, graded: graded.length, chapters: chapters.map(({ chapterId, pct: x, tries }) => ({ chapterId, pct: x, tries })) };
}

/* --------------------------------------------------------------- lessons */

/** Questions on a topic, least recently seen first (never the exam-reserved ones). */
function topicQuestions(p: Progress, beatId: Id): Question[] {
  const { course } = paperContent(p.paperId);
  const sealed = new Set(p.state.sealed);
  return course.questions
    .filter((q) => q.beatId === beatId && !sealed.has(q.id))
    .sort((a, b) => (p.state.exposure[a.id]?.lastSeen ?? -1) - (p.state.exposure[b.id]?.lastSeen ?? -1) || a.id.localeCompare(b.id));
}

export const REREAD = 'read it again';

export interface LessonView {
  lesson: Lesson;
  total: number;
  learned: number;
  /** The next topic to teach (null once all are learned). */
  nextBeatId: Id | null;
  state: 'new' | 'part' | 'done';
}

export function lessonViews(p: Progress, chapterId: Id): LessonView[] {
  return paperContent(p.paperId).chapterLessons(chapterId).map((lesson) => {
    const learned = lesson.beatIds.filter((id) => p.state.memory[id]).length;
    const nextBeatId = lesson.beatIds.find((id) => !p.state.memory[id]) ?? null;
    return { lesson, total: lesson.beatIds.length, learned, nextBeatId, state: learned === 0 ? 'new' : learned < lesson.beatIds.length ? 'part' : 'done' };
  });
}

/** The lesson to open next in a chapter: the first one not finished (null once all are). */
export function currentLesson(p: Progress, chapterId: Id): LessonView | null {
  return lessonViews(p, chapterId).find((x) => x.state !== 'done') ?? null;
}

/** The next lesson in the whole book: the first unfinished one, in chapter order, among
 *  the lessons the learner's plan opens (all of them by default). */
export function nextLesson(p: Progress, open: (lessonId: Id) => boolean = () => true): LessonView | null {
  const { course } = paperContent(p.paperId);
  for (const ch of [...course.chapters].sort((a, b) => a.order - b.order)) {
    const l = lessonViews(p, ch.id).find((x) => x.state !== 'done' && open(x.lesson.id));
    if (l) return l;
  }
  return null;
}

/**
 * One lesson: each topic not yet learned, in book order, taught in short steps and then
 * checked with a question straight away. That's all. A wrong answer goes to Review.
 * A finished lesson, opened again, goes through every topic again the same way.
 */
export function lessonPlan(p: Progress, lessonId: Id): Card[] {
  const { course, lessonById } = paperContent(p.paperId);
  const l = lessonById(lessonId);
  if (!l) return [];
  const beat = new Map(course.beats.map((b) => [b.id, b]));
  const fresh = l.beatIds.filter((id) => !p.state.memory[id]);
  const again = !fresh.length;
  return (again ? l.beatIds : fresh).flatMap((id) => {
    const b = beat.get(id);
    if (!b) return [];
    const q = topicQuestions(p, id)[0];
    const learn: Card = { type: 'learn', beatId: id, seconds: b.learnSeconds, reason: again ? REREAD : 'next in the book' };
    return q ? [learn, { type: 'check' as const, beatId: id, questionId: q.id, seconds: q.expectedSeconds, reason: 'check what was just taught' }] : [learn];
  });
}

/**
 * Practice, no topic twice in a row. In the course: the questions on the topics you've
 * learned in a chapter. In the exam bank (`all`): every question in the chapter.
 * `open` leaves out questions the learner's plan doesn't include.
 */
export function practiceQuestions(p: Progress, chapterId: Id, opts: { all?: boolean; open?: (questionId: Id) => boolean } = {}): Id[] {
  const { course } = paperContent(p.paperId);
  const sealed = new Set(p.state.sealed);
  const beatCh = new Map(course.beats.map((b) => [b.id, b.chapterId]));
  const list: Miss[] = course.questions
    .filter((q) => beatCh.get(q.beatId) === chapterId && !sealed.has(q.id) && (opts.all || p.state.memory[q.beatId]) && (opts.open?.(q.id) ?? true))
    .map((q) => ({ questionId: q.id, beatId: q.beatId, chapterId, lastSeen: p.state.exposure[q.id]?.lastSeen ?? 0 }));
  return redoOrder(list);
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
  const { course } = paperContent(p.paperId);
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
  const { course } = paperContent(p.paperId);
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
  const { course } = paperContent(p.paperId);
  if (e.kind === 'chapter') return `${course.chapters.find((c) => c.id === e.chapterIds[0])?.title ?? 'Chapter'} chapter exam`;
  if (e.sample) return 'Sample mock';
  const n = p.exams.filter((x) => x.kind !== 'chapter' && !x.sample && x.number <= e.number).length;
  return `Mock exam ${n}`;
}

/** How many of an exam's questions were new to you when it started. */
export function newToYou(p: Progress, e: Exam): number {
  const seen = new Set(p.attempts.filter((a) => a.at < e.startedAt && a.context !== 'mock').map((a) => a.questionId));
  for (const x of p.exams) if (x.id !== e.id && x.startedAt < e.startedAt) for (const id of x.questionIds) if (x.answers[id]?.label) seen.add(id);
  return e.questionIds.filter((id) => !seen.has(id)).length;
}

/* --------------------------------------------------------------- answering & merging */

export const questionById = (paperId: string, id: Id): Question | undefined => paperContent(paperId).questionById(id);

/**
 * Only a lesson teaches a topic. A Review or practice answer on a topic no lesson has taught yet
 * (a missed mock question, say) is logged, so Review still schedules it, but it doesn't count
 * the topic as learned (founder 2026-12-08: exams never move course progress).
 */
const teaches = (state: LearnerState, q: Question, a: Attempt) => !!state.memory[q.beatId] || a.context === 'check';

/** Record one answer: memory, exposure and traps move; the attempt is logged. */
export function recordAnswer(p: Progress, a: Attempt): Progress {
  const q = paperContent(p.paperId).questionById(a.questionId);
  if (!q) return p;
  const cold = isCold(p.state, q.id, a.at);
  const state = teaches(p.state, q, a) ? applyAttempt(p.state, q, a, localDay) : p.state;
  return { ...p, state, attempts: [...p.attempts, { ...a, cold }] };
}

function blank(state: LearnerState): LearnerState {
  const { pace: _pace, ...rest } = state;
  return { ...rest, memory: {}, exposure: {}, traps: [], engine: ENGINE_VERSION };
}

/** Rebuild memory from the attempt log (after a merge). Settings are kept. */
export function rebuild(p: Progress): Progress {
  const c = paperContent(p.paperId);
  let state: LearnerState = blank(p.state);
  const attempts: StoredAttempt[] = [];
  for (const a of [...p.attempts].sort((x, y) => x.at - y.at)) {
    const q = c.questionById(a.questionId);
    // Exam answers live in their exam, never in the learning log (founder 2026-12-08).
    if (!q || a.context === 'mock') continue;
    attempts.push({ ...a, cold: isCold(state, q.id, a.at) });
    if (teaches(state, q, a)) state = applyAttempt(state, q, a, localDay);
  }
  return { ...p, state, attempts };
}

/**
 * Saves built by older memory rules are rebuilt from their answer log (nothing is lost). So are
 * saves from before 2026-12-08 that copied exam answers into the learning log: the rebuild drops
 * them (each exam keeps its own answers), so a mock stops counting as lessons learned.
 */
export function upgrade(p: Progress): Progress {
  return p.state.engine === ENGINE_VERSION && !p.attempts.some((a) => a.context === 'mock') ? p : rebuild(p);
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
