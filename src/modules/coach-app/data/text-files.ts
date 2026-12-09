import 'server-only';
/** The chapter text files of each paper, read only by /api/coach/text (signed-in learners). */
import { CHAPTER_FILES as P3A2 } from './3A2/chapters';

export type ChapterFiles = Record<string, { lessons: () => Promise<{ default: unknown }>; questions: () => Promise<{ default: unknown }> }>;

export const TEXT_FILES: Record<string, ChapterFiles> = {
  '3A2': P3A2,
};
