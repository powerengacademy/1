import { describe, expect, it, vi } from 'vitest';

// questions.ts is a server module: stub the server-only marker and its I/O deps
// so the pure mapping/batching logic (and the unconfigured fallbacks) are
// testable offline. The env mock exposes a LIVE getter so individual tests can
// flip configured/unconfigured.
const env = { configured: false };
vi.mock('server-only', () => ({}));
vi.mock('@/lib/env', () => ({
  get isSupabaseConfigured() {
    return env.configured;
  },
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));

// contentClient is swapped per-test to a fake PostgREST builder.
const contentClientMock = vi.fn();
vi.mock('@/lib/supabase/content', () => ({
  contentClient: () => contentClientMock(),
}));

import type { Database } from '@/lib/supabase/database.types';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES } from '../sample-bank';
import {
  QUESTION_ROW_COLUMNS,
  chunkIds,
  filterServableQuestionIds,
  loadQuestionsByIds,
  loadQuestionsForGrading,
  mapQuestionRow,
} from './questions';

type QuestionRow = Database['public']['Tables']['questions']['Row'];

/** A COMPLETE row (typed against the generated Row, so a schema regen that adds
 *  a column fails compilation here and forces the column-list decision). */
function fullRow(overrides: Partial<QuestionRow> = {}): QuestionRow {
  return {
    id: '00000000-0000-4000-8000-0000000000q1',
    topic_id: '00000000-0000-4000-8000-0000000000t1',
    course_id: '00000000-0000-4000-8000-0000000000c1',
    class_level: '4th',
    stem: 'What does the gauge read?',
    options: ['a', 'b', 'c', 'd'],
    answer_index: 2,
    explanation: 'Because the gauge reads c.',
    difficulty: 'medium',
    difficulty_value: 3,
    tags: ['concept: boiler-pressure ', 'unit:k'],
    verification_status: 'human_verified',
    verified_by: '00000000-0000-4000-8000-0000000000v1',
    verified_at: '2026-01-02T00:00:00.000Z',
    author_id: null,
    status: 'published',
    locale: 'en',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-03T00:00:00.000Z',
    ...overrides,
  };
}

describe('QUESTION_ROW_COLUMNS', () => {
  it('lists exactly the generated Row columns (drift guard for the explicit selects)', () => {
    const listed = QUESTION_ROW_COLUMNS.split(',').map((c) => c.trim()).sort();
    expect(listed).toEqual(Object.keys(fullRow()).sort());
  });
});

describe('mapQuestionRow', () => {
  it('maps every column to the camelCase domain Question', () => {
    const row = fullRow();
    const q = mapQuestionRow(row);
    expect(q).toMatchObject({
      id: row.id,
      topicId: row.topic_id,
      courseId: row.course_id,
      classLevel: row.class_level,
      stem: row.stem,
      options: ['a', 'b', 'c', 'd'],
      answerIndex: row.answer_index,
      explanation: row.explanation,
      difficulty: row.difficulty,
      difficultyValue: row.difficulty_value,
      tags: row.tags,
      verificationStatus: row.verification_status,
      verifiedBy: row.verified_by,
      verifiedAt: row.verified_at,
      authorId: row.author_id,
      status: row.status,
      locale: row.locale,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  });

  it('parses the concept tag (trimmed) and degrades non-array options/tags', () => {
    expect(mapQuestionRow(fullRow()).conceptTag).toBe('boiler-pressure');
    expect(mapQuestionRow(fullRow({ tags: ['unit:k'] })).conceptTag).toBeNull();
    expect(mapQuestionRow(fullRow({ tags: ['concept:'] })).conceptTag).toBeNull();
    expect(mapQuestionRow(fullRow({ options: 'corrupt' as unknown as string[] })).options).toEqual([]);
    expect(mapQuestionRow(fullRow({ tags: null as unknown as string[] })).tags).toEqual([]);
  });
});

describe('chunkIds', () => {
  it('deduplicates, preserves order, and splits into bounded batches', () => {
    const ids = ['a', 'b', 'a', 'c', 'd', 'b', 'e'];
    expect(chunkIds(ids, 2)).toEqual([
      ['a', 'b'],
      ['c', 'd'],
      ['e'],
    ]);
  });

  it('returns no batches for an empty input', () => {
    expect(chunkIds([])).toEqual([]);
  });

  it('defaults to batches no larger than 100', () => {
    const ids = Array.from({ length: 250 }, (_, i) => `id-${i}`);
    const batches = chunkIds(ids);
    expect(batches.map((b) => b.length)).toEqual([100, 100, 50]);
    expect(batches.flat()).toEqual(ids);
  });
});

describe('unconfigured (demo/dev) fallbacks', () => {
  it('loadQuestionsForGrading serves the SAMPLE subset for the submitted ids', async () => {
    env.configured = false;
    const wanted = [SAMPLE_QUESTIONS[0]!.id, SAMPLE_QUESTIONS[2]!.id];
    const result = await loadQuestionsForGrading(wanted);
    expect(result.isSample).toBe(true);
    expect(result.questions.map((q) => q.id)).toEqual(wanted);
    expect(result.topicTitles).toEqual(SAMPLE_TOPIC_TITLES);
  });

  it('loadQuestionsForGrading yields no questions for unknown ids (still sample-flagged)', async () => {
    env.configured = false;
    const result = await loadQuestionsForGrading(['not-a-sample-id']);
    expect(result.questions).toEqual([]);
    expect(result.isSample).toBe(true);
  });

  it('loadQuestionsByIds and filterServableQuestionIds return empty', async () => {
    env.configured = false;
    expect(await loadQuestionsByIds(['x'])).toEqual([]);
    expect((await filterServableQuestionIds(['x'])).size).toBe(0);
  });
});

/** A minimal thenable PostgREST builder: records the id batches passed to
 *  .in('id', ...) and resolves every query with the given rows. */
interface FakeBuilder {
  select: (columns?: string) => FakeBuilder;
  in: (column: string, values: string[]) => FakeBuilder;
  then: (
    resolve: (v: { data: QuestionRow[] | null; error: { message: string } | null }) => void,
  ) => void;
}

function fakeClient(rowsPerCall: QuestionRow[][], idBatches: string[][]) {
  let call = 0;
  return {
    from: () => {
      const rows = rowsPerCall[Math.min(call, rowsPerCall.length - 1)] ?? [];
      call += 1;
      const builder: FakeBuilder = {
        select: () => builder,
        in: (column, values) => {
          if (column === 'id') idBatches.push(values);
          return builder;
        },
        then: (resolve) => resolve({ data: rows, error: null }),
      };
      return builder;
    },
  };
}

describe('configured by-id loading', () => {
  it('splits a large id set into batches and concatenates the mapped results', async () => {
    env.configured = true;
    const idBatches: string[][] = [];
    const ids = Array.from({ length: 150 }, (_, i) => `id-${i}`);
    const rowA = fullRow({ id: 'id-0' });
    const rowB = fullRow({ id: 'id-120' });
    contentClientMock.mockReturnValue(fakeClient([[rowA], [rowB]], idBatches));

    const questions = await loadQuestionsByIds(ids);
    expect(idBatches.map((b) => b.length)).toEqual([100, 50]);
    expect(questions.map((q) => q.id).sort()).toEqual(['id-0', 'id-120']);
    env.configured = false;
  });

  it('is all-or-nothing: any failed batch degrades to [] (prior single-query semantics)', async () => {
    env.configured = true;
    const failing = {
      from: () => {
        const builder: FakeBuilder = {
          select: () => builder,
          in: () => builder,
          then: (resolve) => resolve({ data: null, error: { message: 'boom' } }),
        };
        return builder;
      },
    };
    contentClientMock.mockReturnValue(failing);
    expect(await loadQuestionsByIds(['a', 'b'])).toEqual([]);
    env.configured = false;
  });
});
