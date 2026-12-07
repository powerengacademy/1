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
