/**
 * @module coach-app/content
 * Pilot content for the new learner app: 3A2 Chapter 6 (Valves), two textbook chunks.
 * Built by scripts/build-coach-pilot.py from the _mastery batch output. Every item is a
 * DRAFT that has not been human-verified, and the UI says so.
 */
import type { Course, Id } from '@/coach/types';
import type { PlanOptions } from '@/coach/planner';
import raw from './data/3A2-pilot.json';

export interface Figure { caption: string; src: string }
export interface BeatText { title: string; body: string; figures: Figure[]; intro: string | null; pages: string }
export interface QuestionText {
  stem: string;
  options: { label: string; text: string }[];
  correct: string;
  explanation: string;
  /** Why each wrong option fails, keyed by label. */
  why: Record<string, string>;
  reference: string | null;
  safetyCritical: boolean;
}

interface PilotFile {
  status: string;
  course: Course;
  beats: Record<Id, BeatText>;
  questions: Record<Id, QuestionText>;
}

const pilot = raw as unknown as PilotFile;

export const course: Course = pilot.course;
export const contentStatus = pilot.status;
export const beatText = (id: Id): BeatText | undefined => pilot.beats[id];
export const questionText = (id: Id): QuestionText | undefined => pilot.questions[id];
export const chapterTitle = (id: Id): string => course.chapters.find((c) => c.id === id)?.title ?? '';
export const beatChapter = (beatId: Id): Id => course.beats.find((b) => b.id === beatId)?.chapterId ?? '';
/** Chapters that have content in this build (others show as not started and can't be studied yet). */
export const chaptersWithContent = new Set(course.beats.map((b) => b.chapterId));

/**
 * The pilot holds 17 of the paper's ~2,600 beats, so pacing new beats to the exam date
 * would teach one a day. Let the session fill the learner's minutes instead, as it would
 * with the whole book in it.
 */
export const PILOT_PLAN: PlanOptions = { tuning: { aheadFactor: 40 } };

/**
 * Lessons: a chapter is taught as lessons, one per textbook section (the pages a set of topics
 * comes from), in book order. A lesson opens with its section's introduction and teaches its
 * topics one by one. Titles for the pilot's sections; any other section is named by its pages.
 */
export interface Lesson {
  id: Id;
  chapterId: Id;
  /** 1-based within the chapter. */
  order: number;
  title: string;
  pages: string;
  intro: string | null;
  beatIds: Id[];
}

const LESSON_TITLES: Record<string, string> = {
  '0315-0317': 'Choosing a valve, and the gate valve',
  '0318-0320': 'Globe, ball and plug valves',
};

const pageLabel = (pages: string) => {
  const [a, b] = pages.split('-').map((x) => String(Number(x)));
  return b && b !== a ? `Pages ${a}–${b}` : `Page ${a}`;
};

export const lessons: Lesson[] = (() => {
  const out: Lesson[] = [];
  const sorted = [...course.beats].sort((a, b) => {
    const ca = course.chapters.find((c) => c.id === a.chapterId)?.order ?? 0;
    const cb = course.chapters.find((c) => c.id === b.chapterId)?.order ?? 0;
    return ca - cb || (pilot.beats[a.id]?.pages ?? '').localeCompare(pilot.beats[b.id]?.pages ?? '') || a.order - b.order;
  });
  for (const b of sorted) {
    const pages = pilot.beats[b.id]?.pages ?? '';
    let l = out.find((x) => x.chapterId === b.chapterId && x.pages === pages);
    if (!l) {
      l = {
        id: `${b.chapterId}-${pages}`, chapterId: b.chapterId, order: out.filter((x) => x.chapterId === b.chapterId).length + 1,
        title: LESSON_TITLES[pages] ?? pageLabel(pages), pages, intro: null, beatIds: [],
      };
      out.push(l);
    }
    l.beatIds.push(b.id);
    l.intro ??= pilot.beats[b.id]?.intro ?? null;
  }
  return out;
})();

export const lessonById = (id: Id): Lesson | undefined => lessons.find((l) => l.id === id);
export const lessonOfBeat = (beatId: Id): Lesson | undefined => lessons.find((l) => l.beatIds.includes(beatId));
export const chapterLessons = (chapterId: Id): Lesson[] => lessons.filter((l) => l.chapterId === chapterId);
