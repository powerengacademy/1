import { describe, expect, it } from 'vitest';
import { approxTokens, checksum, chunkExplanation, chunkLessonBody } from '../kb-chunking';

const P = (n: number, seed = 'steam') => Array.from({ length: n }, () => `The ${seed} cycle moves heat.`).join(' ');

describe('checksum', () => {
  it('is stable and content-sensitive', () => {
    expect(checksum('abc')).toBe(checksum('abc'));
    expect(checksum('abc')).not.toBe(checksum('abd'));
    expect(checksum('')).toHaveLength(8);
  });
});

describe('chunkLessonBody', () => {
  it('returns nothing for an empty body', () => {
    expect(chunkLessonBody('Boilers', '   \n  ')).toEqual([]);
  });

  it('titles the intro with the lesson and sections as Lesson — Section', () => {
    const body = `${P(20)}\n\n## Water Tube Designs\n${P(40)}\n\n### Safety Valves\n${P(40)}`;
    const chunks = chunkLessonBody('Boilers', body);
    expect(chunks[0]!.title).toBe('Boilers');
    expect(chunks.map((c) => c.title)).toContain('Boilers — Water Tube Designs');
    expect(chunks.map((c) => c.title)).toContain('Boilers — Safety Valves');
  });

  it('folds tiny sections into their predecessor instead of emitting noise', () => {
    const body = `${P(60)}\n\n## Note\nSee the code.\n\n## Big Section\n${P(60)}`;
    const chunks = chunkLessonBody('Boilers', body);
    expect(chunks.some((c) => c.title === 'Boilers — Note')).toBe(false);
    expect(chunks[0]!.content).toContain('Note: See the code.');
  });

  it('splits an oversized section on paragraphs with part suffixes', () => {
    const paragraphs = Array.from({ length: 12 }, (_, i) => P(40, `sec${i}`)).join('\n\n');
    const chunks = chunkLessonBody('Boilers', `## Long One\n${paragraphs}`);
    const parts = chunks.filter((c) => c.title.startsWith('Boilers — Long One ('));
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) expect(part.tokenCount).toBeLessThanOrEqual(1000);
  });

  it('is deterministic', () => {
    const body = `${P(30)}\n\n## A\n${P(50)}`;
    const a = chunkLessonBody('Boilers', body);
    const b = chunkLessonBody('Boilers', body);
    expect(a).toEqual(b);
  });
});

describe('needsReindex', () => {
  it('skips when checksums match regardless of order', async () => {
    const { needsReindex, chunkLessonBody } = await import('../kb-chunking');
    const drafts = chunkLessonBody('Boilers', `${P(60)}\n\n## A\n${P(60)}`);
    const stored = new Set([...drafts.map((d) => d.checksum)].reverse());
    expect(needsReindex(stored, drafts)).toBe(false);
  });

  it('reindexes on any content change or count drift', async () => {
    const { needsReindex, chunkLessonBody } = await import('../kb-chunking');
    const drafts = chunkLessonBody('Boilers', `${P(60)}\n\n## A\n${P(60)}`);
    expect(needsReindex(new Set(), drafts)).toBe(true);
    expect(needsReindex(new Set(['deadbeef', ...drafts.slice(1).map((d) => d.checksum)]), drafts)).toBe(true);
  });
});

describe('chunkExplanation', () => {
  it('builds a citation-ready chunk from a stem + explanation', () => {
    const draft = chunkExplanation('  What is  saturation temperature?  ', 'It is the boiling point at a given pressure.');
    expect(draft!.title).toBe('What is saturation temperature?');
    expect(draft!.tokenCount).toBe(approxTokens(draft!.content));
  });

  it('returns null for an empty explanation', () => {
    expect(chunkExplanation('Stem', '   ')).toBeNull();
  });
});
