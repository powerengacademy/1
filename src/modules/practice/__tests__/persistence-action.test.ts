import { describe, it, expect, vi } from 'vitest';
import { makeFakeDb } from './fake-supabase';
import {
  recordPracticeAnswer,
  checkPracticeAnswer,
  recordLessonMastered,
  recordReview,
} from '../persistence';
import { LESSON_PASS_INTAKE_DUE_DAYS, addDaysIso } from '../persistence-db';
import { todayInTimeZone } from '@/lib/dates';

/**
 * The server-action failure contract: the db helpers throw on any postgrest
 * `{ error }`, so the actions' existing try/catch is the LIVE "couldn't save"
 * path — a rejected write must surface as `ok:false` (which the runners' save
 * callout keys off), never a silent `ok:true`.
 */

const h = vi.hoisted(() => ({ client: null as unknown }));

vi.mock('@/lib/env', () => ({ isSupabaseConfigured: true }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => h.client,
  getCachedUser: async () => ({ id: 'u1' }),
}));
vi.mock('@/lib/monitoring/report', () => ({ reportServerError: vi.fn() }));

const QUESTION_ROW = {
  id: 'q1',
  topic_id: 't1',
  course_id: 'c1',
  class_level: '4th',
  stem: 'Which valve?',
  options: ['a', 'b', 'c', 'd'],
  answer_index: 0,
  explanation: 'because.',
  difficulty: 'medium',
  difficulty_value: 0.5,
  tags: [],
  verification_status: 'human_verified',
  verified_by: null,
  verified_at: null,
  author_id: null,
  status: 'published',
  locale: 'en',
  created_at: '2026-07-17T10:00:00.000Z',
  updated_at: '2026-07-17T10:00:00.000Z',
};

const INPUT = {
  questionId: 'q1',
  topicId: 't1',
  selectedIndex: 0,
  isCorrect: false,
  difficultyValue: 0.5,
  isSample: false,
};

describe('practice persistence server actions (failure contract)', () => {
  it('recordPracticeAnswer surfaces a rejected attempts insert as ok:false', async () => {
    const { client } = makeFakeDb({
      single: (table) =>
        table === 'questions' ? { data: QUESTION_ROW, error: null } : { data: null, error: null },
      mutate: (call) =>
        call.table === 'attempts' ? { error: { message: 'insert failed' } } : { error: null },
    });
    h.client = client;
    expect(await recordPracticeAnswer(INPUT)).toEqual({ ok: false });
  });

  it('checkPracticeAnswer returns ok:false (no grade) when persistence fails', async () => {
    const { client } = makeFakeDb({
      single: (table) =>
        table === 'questions' ? { data: QUESTION_ROW, error: null } : { data: null, error: null },
      mutate: () => ({ error: { message: 'RLS denied' } }),
    });
    h.client = client;
    expect(await checkPracticeAnswer(INPUT)).toEqual({
      ok: false,
      correct: false,
      answerIndex: null,
      explanation: null,
    });
  });

  it('checkPracticeAnswer returns ok:false for an unresolvable question (fail-closed)', async () => {
    const { client, calls } = makeFakeDb(); // questions maybeSingle -> no row
    h.client = client;
    const res = await checkPracticeAnswer(INPUT);
    expect(res.ok).toBe(false);
    expect(calls).toHaveLength(0); // no mastery/SRS/XP advanced for a fabricated id
  });

  it('checkPracticeAnswer grades server-side and succeeds when persistence succeeds', async () => {
    const { client } = makeFakeDb({
      single: (table) =>
        table === 'questions' ? { data: QUESTION_ROW, error: null } : { data: null, error: null },
    });
    h.client = client;
    const res = await checkPracticeAnswer(INPUT);
    // Client sent isCorrect:false; the server re-derives from answer_index.
    expect(res.ok).toBe(true);
    expect(res.correct).toBe(true);
    expect(res.answerIndex).toBe(0);
  });
});

describe('wire contracts consumed by the runners', () => {
  it('recordLessonMastered intakes correctQuestionIds at the lesson-pass interval', async () => {
    const { client, calls } = makeFakeDb();
    h.client = client;
    const res = await recordLessonMastered({
      topicId: 't1',
      correctQuestionIds: ['qa', 'qb'],
      isSample: false,
    });
    expect(res).toEqual({ ok: true });
    expect(
      calls.some((c) => c.table === 'mastery' && c.op === 'upsert'), // the floor
    ).toBe(true);
    const intake = calls.find((c) => c.table === 'srs_cards' && c.op === 'upsert');
    expect(intake).toBeDefined();
    const rows = intake!.rows as Record<string, unknown>[];
    expect(rows.map((r) => r.question_id)).toEqual(['qa', 'qb']);
    // Due 5 days out (vs. a miss-intake's tomorrow). The fake profile has no
    // stored timezone, so the action's day reference falls back to UTC.
    const today = todayInTimeZone('UTC');
    expect(rows[0]!.due_date).toBe(addDaysIso(today, LESSON_PASS_INTAKE_DUE_DAYS));
    expect(intake!.options).toMatchObject({ ignoreDuplicates: true });
  });

  it('floors mastery to 100 on a PERFECT gate (aced check no longer capped by early misses)', async () => {
    const { client, calls } = makeFakeDb();
    h.client = client;
    await recordLessonMastered({ topicId: 't1', masteryCorrect: 5, masteryTotal: 5, isSample: false });
    const up = calls.find((c) => c.table === 'mastery' && c.op === 'upsert');
    expect((up!.rows as Record<string, unknown>[])[0]!.score).toBe(100);
  });

  it('floors mastery graded between 80 and 100 on a partial pass (minimum pass ≈ 80)', async () => {
    const { client, calls } = makeFakeDb();
    h.client = client;
    await recordLessonMastered({ topicId: 't1', masteryCorrect: 2, masteryTotal: 3, isSample: false });
    const score = (calls.find((c) => c.table === 'mastery' && c.op === 'upsert')!.rows as Record<
      string,
      unknown
    >[])[0]!.score as number;
    expect(score).toBeGreaterThanOrEqual(80);
    expect(score).toBeLessThan(90);
  });

  it('recordReview sends only { questionId, grade, selectedIndex } and persists server-side', async () => {
    const { client, calls } = makeFakeDb({
      single: (table) =>
        table === 'questions' ? { data: QUESTION_ROW, error: null } : { data: null, error: null },
    });
    h.client = client;
    const res = await recordReview({ questionId: 'q1', grade: 5, selectedIndex: 0, isSample: false });
    expect(res).toEqual({ ok: true });
    const card = calls.find((c) => c.table === 'srs_cards' && c.op === 'upsert');
    expect(card).toBeDefined();
    // No card row existed: scheduled from SM-2 defaults, correct at grade 5.
    expect((card!.rows as Record<string, unknown>[])[0]).toMatchObject({ reps: 1, last_grade: 5 });
  });
});
