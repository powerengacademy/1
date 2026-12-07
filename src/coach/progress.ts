/**
 * @module coach/progress
 * What the learner sees about where they stand (founder decision 2026-12-06: no
 * headline readiness number). Three read models:
 *   - progressByChapter: the PROGRESS TRACKER (the book filling in, per chapter)
 *   - grades:            the GRADES page (mock results + cold accuracy per chapter)
 *   - projectMark:       INTERNAL ONLY: expected exam mark, used to plan and to sanity-
 *                        check mocks. Never shown as a headline.
 */
import { DAY_MS } from './fsrs';
import { beatRecall } from './learner';
import type { Course, Id, LearnerState } from './types';

/** Chance of a right answer by guessing on a 4-option question. */
export const GUESS = 0.25;
/** Chance of slipping on a question about something you do know. */
export const SLIP = 0.05;
/**
 * A beat is DURABLE ("locked in") once it has climbed to the one-week rung of the review
 * ladder (right after a 1-day gap, then after a 3-day gap: recall a week out is expected to
 * be 90%), and only while its recalls are kept up: overdue by more than a day, it isn't.
 */
export const DURABLE_STEP = 2;
export const DURABLE_R = 0.9;

export type BeatStatus = 'new' | 'learning' | 'shaky' | 'durable';

export function beatStatus(state: LearnerState, beatId: Id, at: number): BeatStatus {
  const m = state.memory[beatId];
  if (!m) return 'new';
  const trapped = state.traps.some((t) => t.beatId === beatId);
  const overdue = at > m.last + (m.s + 1) * DAY_MS;
  if (!trapped && (m.step ?? 0) >= DURABLE_STEP && !overdue) return 'durable';
  const shaky = trapped || (m.lapses > 0 && (m.step ?? 0) === 0) || (m.lapses > 0 && beatRecall(state, beatId, at) < 0.8);
  return shaky ? 'shaky' : 'learning';
}

export interface ChapterProgress {
  chapterId: Id;
  title: string;
  weight: number;
  beats: Record<BeatStatus, number>;
  facts: number;
  factsDurable: number;
}

export function progressByChapter(course: Course, state: LearnerState, at: number): ChapterProgress[] {
  const out = new Map<Id, ChapterProgress>();
  for (const c of [...course.chapters].sort((a, b) => a.order - b.order)) {
    out.set(c.id, {
      chapterId: c.id, title: c.title, weight: c.weight,
      beats: { new: 0, learning: 0, shaky: 0, durable: 0 }, facts: 0, factsDurable: 0,
    });
  }
  for (const b of course.beats) {
    const p = out.get(b.chapterId);
    if (!p) continue;
    const st = beatStatus(state, b.id, at);
    p.beats[st]++;
    p.facts += b.factIds.length;
    if (st === 'durable') p.factsDurable += b.factIds.length;
  }
  return [...out.values()];
}

/** Expected probability of a right answer on an exam question about this beat. */
export function pCorrect(recall: number): number {
  return recall * (1 - SLIP) + (1 - recall) * GUESS;
}

/** INTERNAL: expected exam mark (0-100) if the exam were at `when`, by chapter too. */
export function projectMark(course: Course, state: LearnerState, when: number): { mark: number; byChapter: Record<Id, number> } {
  const byChapter: Record<Id, number> = {};
  const chW: Record<Id, number> = {};
  let mark = 0;
  for (const b of course.beats) {
    const p = pCorrect(beatRecall(state, b.id, when));
    mark += b.weight * p;
    byChapter[b.chapterId] = (byChapter[b.chapterId] ?? 0) + b.weight * p;
    chW[b.chapterId] = (chW[b.chapterId] ?? 0) + b.weight;
  }
  for (const k of Object.keys(byChapter)) byChapter[k] = (100 * (byChapter[k] ?? 0)) / (chW[k] || 1);
  return { mark: 100 * mark, byChapter };
}

// ---------------------------------------------------------------- grades

export interface AnswerRecord {
  questionId: Id;
  correct: boolean;
  /** First sight, or faded past the cold window, at the time it was answered. */
  cold: boolean;
  at: number;
}

export interface MockRecord {
  id: Id;
  at: number;
  answers: AnswerRecord[];
}

export interface ChapterGrade {
  chapterId: Id;
  title: string;
  weight: number;
  /** Latest mock score in this chapter (0-100), null if no mock touched it. */
  lastMock: number | null;
  /** Cold-read accuracy in practice over the window (0-100), null below MIN_COLD answers. */
  coldAccuracy: number | null;
  coldAnswers: number;
}

export interface Grades {
  mocks: { id: Id; at: number; score: number; passed: boolean }[];
  chapters: ChapterGrade[];
}

export const PASS_MARK = 65;
const MIN_COLD = 5;
const GRADE_WINDOW_DAYS = 60;

export function grades(course: Course, practice: AnswerRecord[], mocks: MockRecord[], at: number): Grades {
  const qChapter = new Map<Id, Id>();
  const beatChapter = new Map(course.beats.map((b) => [b.id, b.chapterId]));
  for (const q of course.questions) qChapter.set(q.id, beatChapter.get(q.beatId) ?? '');
  const sorted = [...mocks].sort((a, b) => a.at - b.at);
  const mockRows = sorted.map((m) => {
    const score = m.answers.length ? (100 * m.answers.filter((x) => x.correct).length) / m.answers.length : 0;
    return { id: m.id, at: m.at, score, passed: score >= PASS_MARK };
  });
  const last = sorted.at(-1);
  const chapters = [...course.chapters].sort((a, b) => a.order - b.order).map((c) => {
    const inMock = last?.answers.filter((x) => qChapter.get(x.questionId) === c.id) ?? [];
    const cold = practice.filter((x) => x.cold && qChapter.get(x.questionId) === c.id && at - x.at <= GRADE_WINDOW_DAYS * DAY_MS);
    return {
      chapterId: c.id, title: c.title, weight: c.weight,
      lastMock: inMock.length ? (100 * inMock.filter((x) => x.correct).length) / inMock.length : null,
      coldAccuracy: cold.length >= MIN_COLD ? (100 * cold.filter((x) => x.correct).length) / cold.length : null,
      coldAnswers: cold.length,
    };
  });
  return { mocks: mockRows, chapters };
}

/**
 * Calibrate the internal projection against mocks: the model's memory estimates can
 * run optimistic or pessimistic for a learner, and sealed mocks are the ground truth.
 * Offset = mean residual (mock − projection at that time) over the last 3 mocks,
 * shrunk toward 0 with one pseudo-mock so a single lucky mock can't swing it.
 */
export function calibrate(raw: number, history: { projected: number; actual: number }[]): number {
  const recent = history.slice(-3);
  if (!recent.length) return raw;
  const offset = recent.reduce((s, h) => s + (h.actual - h.projected), 0) / (recent.length + 1);
  return Math.max(0, Math.min(100, raw + offset));
}
