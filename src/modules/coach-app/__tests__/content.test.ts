import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { paper3A2 } from './setup-3a2';

const { beatText, correctOf, course, lessons, questionText } = paper3A2;
const DATA = join(__dirname, '../data/3A2');
const index = JSON.parse(readFileSync(join(DATA, 'index.json'), 'utf8'));

describe('built content (3A2)', () => {
  it('is marked as drafts', () => {
    expect(index.status).toBe('draft-unverified');
  });

  it('has the text of every topic and question in its chapter file, and an answer key for each question', () => {
    for (const ch of new Set(course.beats.map((b) => b.chapterId))) {
      const l = JSON.parse(readFileSync(join(DATA, `${ch}.lessons.json`), 'utf8'));
      const q = JSON.parse(readFileSync(join(DATA, `${ch}.questions.json`), 'utf8'));
      for (const b of course.beats.filter((x) => x.chapterId === ch)) expect(typeof l.beats[b.id]).toBe('string');
      for (const x of course.questions.filter((y) => course.beats.find((b) => b.id === y.beatId)?.chapterId === ch)) {
        expect(q[x.id]).toBeTruthy();
        expect(q[x.id].options.map((o: { label: string }) => o.label)).toContain(correctOf(x.id));
      }
    }
  });

  it('every question belongs to a topic, every topic to a lesson', () => {
    const beats = new Set(course.beats.map((b) => b.id));
    expect(course.questions.every((q) => beats.has(q.beatId))).toBe(true);
    const inLessons = new Set(lessons.flatMap((l) => l.beatIds));
    expect(course.beats.every((b) => inLessons.has(b.id))).toBe(true);
  });

  it('gives titles and figures without loading text; bodies and questions only once loaded', () => {
    const b = course.beats[0]!;
    expect(beatText(b.id)?.title).toBeTruthy();
    expect(beatText(b.id)?.body).toBe('');
    expect(questionText(course.questions[0]!.id)).toBeUndefined();
  });
});
