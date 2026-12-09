/**
 * What a learner may open in one paper (spec 2026-12-08 §4). Pure and shared: the server
 * resolves `PaperAccess` from the learner's plan and enforces it on the text it serves;
 * the app uses the same rules to show what is locked and what buying adds.
 *
 * | Plan                        | Course                          | Exam bank                     |
 * |-----------------------------|---------------------------------|-------------------------------|
 * | Free account                | First lesson of each chapter    | One 20-question sample mock   |
 * | Exam Bank (their paper)     | Locked preview                  | Full                          |
 * | Paper Pass / Class Pass     | Full                            | Full                          |
 * | All-Access, corporate       | Full                            | Full                          |
 */
import { newLearner } from '@/coach/learner';
import { buildMock } from '@/coach/mocks';
import type { Id } from '@/coach/types';
import type { PaperContent } from './paper-content';

export interface PaperAccess {
  /** The guided course: every lesson. */
  course: boolean;
  /** The exam bank: mocks, chapter practice and every question. */
  bank: boolean;
}

export const FULL_ACCESS: PaperAccess = { course: true, bank: true };
export const FREE_ACCESS: PaperAccess = { course: false, bank: false };

/** Questions in the free sample mock. */
export const SAMPLE_MOCK_QUESTIONS = 20;

const freeLessons = new WeakMap<PaperContent, Set<Id>>();
const freeBeats = new WeakMap<PaperContent, Set<Id>>();
const samples = new WeakMap<PaperContent, Id[]>();

/** The first lesson of each chapter: open to everyone. */
export function freeLessonIds(c: PaperContent): Set<Id> {
  let s = freeLessons.get(c);
  if (!s) {
    s = new Set(c.course.chapters.map((ch) => [...c.chapterLessons(ch.id)].sort((a, b) => a.order - b.order)[0]?.id).filter((id): id is Id => !!id));
    freeLessons.set(c, s);
  }
  return s;
}

function freeBeatIds(c: PaperContent): Set<Id> {
  let s = freeBeats.get(c);
  if (!s) {
    const lessons = freeLessonIds(c);
    s = new Set(c.lessons.filter((l) => lessons.has(l.id)).flatMap((l) => l.beatIds));
    freeBeats.set(c, s);
  }
  return s;
}

/**
 * The sample mock: the same 20 questions for everyone on a paper, spread over the chapters
 * by exam weight like a real paper.
 */
export function sampleMockIds(c: PaperContent): Id[] {
  let ids = samples.get(c);
  if (!ids) {
    const blank = newLearner(c.course, 'sample', 0, 45);
    ids = buildMock(c.course, blank, { learnerKey: `sample:${c.paperId}`, number: 1, length: SAMPLE_MOCK_QUESTIONS }).questionIds;
    samples.set(c, ids);
  }
  return ids;
}

export function lessonOpen(a: PaperAccess, c: PaperContent, lessonId: Id): boolean {
  return a.course || freeLessonIds(c).has(lessonId);
}

export function beatOpen(a: PaperAccess, c: PaperContent, beatId: Id): boolean {
  return a.course || freeBeatIds(c).has(beatId);
}

/** The bank holds every question; without it, a free lesson's questions and the sample mock. */
export function questionOpen(a: PaperAccess, c: PaperContent, questionId: Id): boolean {
  if (a.course || a.bank) return true;
  const q = c.questionById(questionId);
  return !!q && (freeBeatIds(c).has(q.beatId) || sampleMockIds(c).includes(questionId));
}
