import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { PAPERS } from '@/modules/papers';

const DATA = join(__dirname, '../data');
const legacy = PAPERS.filter((p) => p.status === 'legacy').map((p) => p.code);

describe.each(legacy)('exported legacy paper %s (scripts/build-legacy-content.ts)', (code) => {
  const dir = join(DATA, code);
  const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));
  const { course } = index;

  it('is exported and marked as the older format', () => {
    expect(existsSync(dir)).toBe(true);
    expect(index.format).toBe('legacy');
    expect(index.paperId).toBe(code);
  });

  it('weights its chapters to 1, by the SOPEEC section shares', () => {
    const sum = course.chapters.reduce((n: number, c: { weight: number }) => n + c.weight, 0);
    expect(sum).toBeCloseTo(1, 6);
  });

  it('gives every topic at least one question, and every lesson 1 to 8 topics', () => {
    const withQ = new Set(course.questions.map((q: { beatId: string }) => q.beatId));
    for (const b of course.beats) expect(withQ.has(b.id)).toBe(true);
    for (const l of index.lessons) {
      expect(l.beatIds.length).toBeGreaterThan(0);
      expect(l.beatIds.length).toBeLessThanOrEqual(8);
    }
  });

  it('has the text of every topic and question, and an answer key that is one of its options', () => {
    const chapterOf = new Map(course.beats.map((b: { id: string; chapterId: string }) => [b.id, b.chapterId]));
    const files = new Map<string, { l: { beats: Record<string, string> }; q: Record<string, { options: { label: string }[]; correct: string }> }>();
    const file = (ch: string) => {
      if (!files.has(ch)) files.set(ch, { l: JSON.parse(readFileSync(join(dir, `${ch}.lessons.json`), 'utf8')), q: JSON.parse(readFileSync(join(dir, `${ch}.questions.json`), 'utf8')) });
      return files.get(ch)!;
    };
    for (const b of course.beats) expect(file(b.chapterId).l.beats[b.id]?.length ?? 0).toBeGreaterThan(50);
    for (const q of course.questions) {
      const t = file(chapterOf.get(q.beatId) as string).q[q.id]!;
      expect(t).toBeTruthy();
      expect(t.options.map((o) => o.label)).toContain(t.correct);
      expect(index.answers[q.id]).toBe(t.correct);
    }
  });
});
