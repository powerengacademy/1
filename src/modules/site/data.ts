import 'server-only';
/**
 * @module site/data
 * The public site's numbers, read from the same paper content the learner app runs on, so
 * every count on a marketing page is the real one (chapters, exam shares, lessons, questions).
 */
import { cache } from 'react';
import type { Id } from '@/coach/types';
import { freeLessonIds, sampleMockIds } from '@/modules/coach-app/access';
import type { QuestionText } from '@/modules/coach-app/content';
import { PAPER_LOADERS } from '@/modules/coach-app/data/papers';
import { TEXT_FILES } from '@/modules/coach-app/data/text-files';
import { loadPaper } from '@/modules/coach-app/paper-content';
import { PAPERS, type PaperInfo } from '@/modules/papers';

export interface ChapterStat { id: Id; order: number; title: string; weight: number; questions: number; lessons: number; topics: number; freeLesson: string | null }
export interface PaperStat extends PaperInfo {
  format: 'native' | 'legacy';
  chapters: ChapterStat[];
  questions: number;
  lessons: number;
  topics: number;
}

export const paperStats = cache(async (code: string): Promise<PaperStat | null> => {
  const info = PAPERS.find((p) => p.code === code.toUpperCase());
  if (!info || !PAPER_LOADERS[info.code]) return null;
  const c = await loadPaper(info.code);
  const free = freeLessonIds(c);
  const qByBeat = new Map<Id, number>();
  for (const q of c.course.questions) qByBeat.set(q.beatId, (qByBeat.get(q.beatId) ?? 0) + 1);
  const chapters = [...c.course.chapters].sort((a, b) => a.order - b.order).map((ch) => {
    const beats = c.course.beats.filter((b) => b.chapterId === ch.id);
    const lessons = c.chapterLessons(ch.id);
    return {
      id: ch.id, order: ch.order, title: ch.title, weight: ch.weight,
      questions: beats.reduce((n, b) => n + (qByBeat.get(b.id) ?? 0), 0), lessons: lessons.length, topics: beats.length,
      freeLesson: lessons.find((l) => free.has(l.id))?.title ?? null,
    };
  });
  return {
    ...info, format: c.format, chapters,
    questions: c.course.questions.length, lessons: c.lessons.length, topics: c.course.beats.length,
  };
});

/** Every paper with content, in catalog order. */
export const liveStats = cache(async (): Promise<PaperStat[]> =>
  (await Promise.all(PAPERS.filter((p) => p.status !== 'development').map((p) => paperStats(p.code)))).filter((p): p is PaperStat => !!p));

export interface SampleQuestion { id: Id; paper: string; chapter: string; text: QuestionText }

/** One question from a paper's free sample mock, for "try a question": a short, plain one. */
export const sampleQuestion = cache(async (code = '3A2'): Promise<SampleQuestion | null> => {
  const c = await loadPaper(code);
  const files = TEXT_FILES[code];
  if (!files) return null;
  for (const id of sampleMockIds(c)) {
    const q = c.questionById(id);
    if (!q) continue;
    const ch = c.beatChapter(q.beatId);
    const f = files[ch];
    if (!f) continue;
    const t = ((await f.questions()).default as Record<string, QuestionText>)[id];
    if (!t || t.safetyCritical || t.stem.includes('\n') || t.stem.length > 180 || t.options.some((o) => o.text.length > 110)) continue;
    return { id, paper: code, chapter: c.chapterTitle(ch), text: t };
  }
  return null;
});
