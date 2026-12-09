import { describe, expect, it } from 'vitest';
import { paper3A2 } from './setup-3a2';
import { FREE_ACCESS, FULL_ACCESS, SAMPLE_MOCK_QUESTIONS, beatOpen, freeLessonIds, lessonOpen, questionOpen, sampleMockIds } from '../access';
import { newProgress, newSampleExam, nextLesson, practiceQuestions } from '../model';

const BANK = { course: false, bank: true };

describe('paper access (spec 2026-12-08 §4)', () => {
  const c = paper3A2;
  const free = freeLessonIds(c);
  const firstOf = (chapterId: string) => [...c.chapterLessons(chapterId)].sort((a, b) => a.order - b.order)[0]!;
  const ch = c.course.chapters.find((x) => c.chapterLessons(x.id).length > 1)!;
  const locked = [...c.chapterLessons(ch.id)].sort((a, b) => a.order - b.order)[1]!;

  it('opens the first lesson of every chapter to everyone, and only that', () => {
    for (const x of c.course.chapters) if (c.chapterLessons(x.id).length) expect(free.has(firstOf(x.id).id)).toBe(true);
    expect(lessonOpen(FREE_ACCESS, c, locked.id)).toBe(false);
    expect(lessonOpen(BANK, c, locked.id)).toBe(false);
    expect(lessonOpen(FULL_ACCESS, c, locked.id)).toBe(true);
    expect(beatOpen(FREE_ACCESS, c, firstOf(ch.id).beatIds[0]!)).toBe(true);
    expect(beatOpen(FREE_ACCESS, c, locked.beatIds[0]!)).toBe(false);
  });

  it('builds one fixed 20-question sample mock per paper, open to free accounts', () => {
    const ids = sampleMockIds(c);
    expect(ids).toHaveLength(SAMPLE_MOCK_QUESTIONS);
    expect(new Set(ids).size).toBe(ids.length);
    expect(sampleMockIds(c)).toEqual(ids);
    for (const id of ids) expect(questionOpen(FREE_ACCESS, c, id)).toBe(true);
    const e = newSampleExam(newProgress('u', 0, '3A2'), 1000);
    expect(e.sample).toBe(true);
    expect(e.questionIds).toEqual(ids);
  });

  it('keeps the bank closed to free accounts, beyond free lessons and the sample', () => {
    const lockedQ = c.course.questions.find((q) => locked.beatIds.includes(q.beatId) && !sampleMockIds(c).includes(q.id))!;
    expect(questionOpen(FREE_ACCESS, c, lockedQ.id)).toBe(false);
    expect(questionOpen(BANK, c, lockedQ.id)).toBe(true);
  });

  it('points a free learner at the next open lesson, skipping locked ones', () => {
    const p = newProgress('u', 0, '3A2');
    const open = (id: string) => lessonOpen(FREE_ACCESS, c, id);
    expect(free.has(nextLesson(p, open)!.lesson.id)).toBe(true);
  });

  it('lets exam-bank practice draw on any question in a chapter, learned or not', () => {
    const p = newProgress('u', 0, '3A2');
    expect(practiceQuestions(p, ch.id)).toHaveLength(0);
    expect(practiceQuestions(p, ch.id, { all: true }).length).toBeGreaterThan(0);
    const freeOnly = practiceQuestions(p, ch.id, { all: true, open: (id) => questionOpen(FREE_ACCESS, c, id) });
    for (const id of freeOnly) expect(questionOpen(FREE_ACCESS, c, id)).toBe(true);
  });
});
