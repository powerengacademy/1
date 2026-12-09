import type { Id } from '@/coach/types';

/**
 * @module coach-app/content
 * The shapes of a paper's course as the learner app reads it. The content itself lives in
 * paper-content.ts (one PaperContent per paper, in a registry) and data/<PAPER>/.
 */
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

/**
 * Lessons: a chapter is taught as lessons, one per textbook section (the pages a set of topics
 * comes from), in book order. A lesson opens with its section's introduction and teaches its
 * topics one by one.
 */
export interface Lesson {
  id: Id;
  chapterId: Id;
  /** 1-based within the chapter. */
  order: number;
  title: string;
  /** PDF pages, "315-317". */
  pages: string;
  beatIds: Id[];
}

/** What a screen needs the text of. */
export interface TextNeed { beats?: Id[]; questions?: Id[]; lessons?: Id[] }
