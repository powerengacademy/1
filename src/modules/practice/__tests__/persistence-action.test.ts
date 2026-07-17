import { describe, it, expect, vi } from 'vitest';
import { makeFakeDb } from './fake-supabase';
import { recordPracticeAnswer, checkPracticeAnswer } from '../persistence';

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
