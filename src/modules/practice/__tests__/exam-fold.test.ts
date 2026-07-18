import { describe, it, expect } from 'vitest';
import {
  MAX_EXAM_DURATION_SECONDS,
  applyExamMasteryFold,
  clampExamDurationSeconds,
  isDuplicateExamAttempt,
  loadStoredExamResult,
  storedExamResult,
  type ExamFoldQuestion,
} from '../exam-fold';
import { updateMastery } from '../adaptive/mastery';
import { DbError } from '@/modules/auth/db';
import { makeFakeDb, type DbCall } from './fake-supabase';

/**
 * Offline unit coverage of the SHARED exam grade-fold (extracted from the three
 * grade routes — audit: copy-pasted mastery fold):
 *  - the EMA accumulates per topic across an exam's questions and each touched
 *    topic is upserted exactly ONCE (per-question parallel writes lost-updated);
 *  - a missing difficulty folds at the contract's mid-scale default 3 — NOT the
 *    old practice-route `?? 0.5` drift (clamped to 1 = easiest);
 *  - misses (wrong OR blank) intake spaced-review cards due tomorrow, without
 *    resetting existing cards; correct answers never touch the queue;
 *  - a failed mastery read ABORTS the fold (throws, zero writes);
 *  - the idempotent-replay helpers (duplicate detection + stored-result rebuild);
 *  - the advisory duration clamp.
 */

const NOW = '2026-07-17T10:00:00.000Z';
const TODAY = '2026-07-17';
const TOMORROW = '2026-07-18';

const Q = (
  id: string,
  topicId: string,
  answerIndex: number,
  difficultyValue?: number,
): ExamFoldQuestion => ({ id, topicId, answerIndex, difficultyValue });

function upserts(calls: DbCall[], table: string): Record<string, unknown>[] {
  return calls
    .filter((c) => c.table === table && c.op === 'upsert')
    .flatMap((c) => c.rows as Record<string, unknown>[]);
}

describe('applyExamMasteryFold', () => {
  it('accumulates the EMA per topic and upserts each touched topic exactly once', async () => {
    const { client, calls } = makeFakeDb({
      list: (table) =>
        table === 'mastery'
          ? { data: [{ topic_id: 't1', score: 50, attempts_count: 10 }], error: null }
          : { data: [], error: null },
    });
    // t1: q1 correct, q2 wrong (chained EMA from the existing row); t2: q3 BLANK —
    // blanks are ZERO evidence and never fold (live incident: an abandoned 2/15
    // sitting with 13 blanks demoted four objectives), so t2 must not be written.
    const questions = [Q('q1', 't1', 1, 3), Q('q2', 't1', 2, 3), Q('q3', 't2', 0, 4)];
    const answers = [
      { questionId: 'q1', selectedIndex: 1 },
      { questionId: 'q2', selectedIndex: 0 },
      { questionId: 'q3', selectedIndex: null },
    ];

    const scores = await applyExamMasteryFold(client, 'u1', questions, answers, NOW, TODAY);

    const t1a = updateMastery({ current: 50, correct: true, difficultyValue: 3, attemptsCount: 10 });
    const t1b = updateMastery({
      current: t1a.score,
      correct: false,
      difficultyValue: 3,
      attemptsCount: t1a.attemptsCount,
    });

    const masteryCalls = calls.filter((c) => c.table === 'mastery' && c.op === 'upsert');
    expect(masteryCalls).toHaveLength(1); // ONE upsert for the whole exam
    const rows = upserts(calls, 'mastery');
    expect(rows).toHaveLength(1); // t2 was all-blank: no row written, nothing touched
    expect(rows.find((r) => r.topic_id === 't1')).toMatchObject({
      user_id: 'u1',
      score: t1b.score,
      attempts_count: 12,
      last_practiced_at: NOW,
    });
    // The returned score map still reports t2's (unchanged, seeded) score for
    // the chapter route's masteryByObjective display.
    expect(scores).toEqual({ t1: t1b.score, t2: 0 });
  });

  it('intakes ONLY the ANSWERED misses for review, due tomorrow — blanks never intake', async () => {
    const { client, calls } = makeFakeDb();
    const questions = [Q('q1', 't1', 1, 3), Q('q2', 't1', 2, 3), Q('q3', 't2', 0, 3)];
    const answers = [
      { questionId: 'q1', selectedIndex: 1 }, // correct
      { questionId: 'q2', selectedIndex: 3 }, // wrong -> intakes
      { questionId: 'q3', selectedIndex: null }, // blank -> no evidence, no intake
    ];
    await applyExamMasteryFold(client, 'u1', questions, answers, NOW, TODAY);

    const cards = upserts(calls, 'srs_cards');
    expect(cards.map((c) => c.question_id)).toEqual(['q2']);
    for (const card of cards) expect(card.due_date).toBe(TOMORROW);
    for (const c of calls.filter((x) => x.table === 'srs_cards')) {
      expect(c.options).toMatchObject({ ignoreDuplicates: true }); // never reset a card with progress
    }
  });

  it('an abandoned sitting (mostly blanks) leaves untouched topics exactly as they were', async () => {
    // The live incident shape: 15 questions across four topics, 2 answered, 13 blank.
    const { client, calls } = makeFakeDb({
      list: (table) =>
        table === 'mastery'
          ? { data: [{ topic_id: 't-floored', score: 80, attempts_count: 16 }], error: null }
          : { data: [], error: null },
    });
    const questions = [
      Q('a1', 't-floored', 0, 3),
      Q('a2', 't-floored', 0, 3),
      Q('b1', 't-other', 0, 3),
    ];
    const answers = [
      { questionId: 'a1', selectedIndex: null },
      { questionId: 'a2', selectedIndex: null },
      { questionId: 'b1', selectedIndex: 0 }, // the only answered question (correct)
    ];
    const scores = await applyExamMasteryFold(client, 'u1', questions, answers, NOW, TODAY);

    const rows = upserts(calls, 'mastery');
    // Only the topic with an ANSWERED question writes; the floored topic keeps
    // its 80 (and its last_practiced_at) untouched by the walk-away.
    expect(rows.map((r) => r.topic_id)).toEqual(['t-other']);
    expect(scores['t-floored']).toBe(80);
    expect(upserts(calls, 'srs_cards')).toHaveLength(0); // the one answer was correct
  });

  it('folds a MISSING difficulty at mid-scale 3 — not the old `?? 0.5` drift', async () => {
    const { client, calls } = makeFakeDb();
    await applyExamMasteryFold(
      client,
      'u1',
      [Q('q1', 't1', 1 /* no difficultyValue */)],
      [{ questionId: 'q1', selectedIndex: 1 }],
      NOW,
      TODAY,
    );
    const expected = updateMastery({ current: 0, correct: true, difficultyValue: 3, attemptsCount: 0 });
    const oldBug = updateMastery({ current: 0, correct: true, difficultyValue: 0.5, attemptsCount: 0 });
    const rows = upserts(calls, 'mastery');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.score).toBe(expected.score);
    expect(rows[0]!.score).not.toBe(oldBug.score); // the drift under-credited correct answers
  });

  it('a failed mastery read ABORTS the fold: throws, writes nothing', async () => {
    const { client, calls } = makeFakeDb({
      list: (table) =>
        table === 'mastery'
          ? { data: null, error: { message: 'network down' } }
          : { data: [], error: null },
    });
    await expect(
      applyExamMasteryFold(
        client,
        'u1',
        [Q('q1', 't1', 1, 3)],
        [{ questionId: 'q1', selectedIndex: 0 }],
        NOW,
        TODAY,
      ),
    ).rejects.toThrow(DbError);
    expect(calls).toHaveLength(0);
  });

  it('an empty question set is a no-op', async () => {
    const { client, calls } = makeFakeDb();
    expect(await applyExamMasteryFold(client, 'u1', [], [], NOW, TODAY)).toEqual({});
    expect(calls).toHaveLength(0);
  });
});

describe('isDuplicateExamAttempt', () => {
  it('matches ONLY the exam_attempts primary-key conflict', () => {
    expect(
      isDuplicateExamAttempt(
        new DbError('insert exam_attempts', { message: 'duplicate key', code: '23505' }),
      ),
    ).toBe(true);
    // Wrong code, wrong table/op, or a non-DbError never counts as a duplicate.
    expect(
      isDuplicateExamAttempt(
        new DbError('insert exam_attempts', { message: 'RLS denied', code: '42501' }),
      ),
    ).toBe(false);
    expect(
      isDuplicateExamAttempt(new DbError('upsert mastery', { message: 'dup', code: '23505' })),
    ).toBe(false);
    expect(isDuplicateExamAttempt(new Error('23505'))).toBe(false);
  });
});

const ATTEMPT_ROW = {
  id: 'a1',
  user_id: 'u1',
  course_id: 'c1',
  paper_id: null,
  status: 'submitted',
  total_questions: 10,
  correct_count: 7,
  score: 0.7,
  pass_mark: 0.65,
  passed: true,
  duration_seconds: 1200,
  answers: [],
  breakdown: [{ topicId: 't1', title: 'Boilers', total: 10, correct: 7, score: 0.7 }],
  started_at: NOW,
  submitted_at: NOW,
  created_at: NOW,
};

describe('stored-result replay (idempotent duplicate submits)', () => {
  it('rebuilds the graded ExamResult from a stored row', () => {
    expect(storedExamResult(ATTEMPT_ROW as never)).toEqual({
      examAttemptId: 'a1',
      total: 10,
      correct: 7,
      score: 0.7,
      passMark: 0.65,
      passed: true,
      durationSeconds: 1200,
      breakdown: ATTEMPT_ROW.breakdown,
    });
  });

  it('degrades null score/passed/duration and a non-array breakdown safely', () => {
    const row = { ...ATTEMPT_ROW, score: null, passed: null, duration_seconds: null, breakdown: {} };
    expect(storedExamResult(row as never)).toMatchObject({
      score: 0,
      passed: false,
      durationSeconds: 0,
      breakdown: [],
    });
  });

  it('loadStoredExamResult scopes to (id, user_id) and returns null when absent', async () => {
    const seen: Record<string, unknown>[] = [];
    const { client } = makeFakeDb({
      single: (table, filters) => {
        seen.push({ table, ...filters });
        return { data: ATTEMPT_ROW, error: null };
      },
    });
    const result = await loadStoredExamResult(client, 'u1', 'a1');
    expect(result?.examAttemptId).toBe('a1');
    expect(seen[0]).toMatchObject({ table: 'exam_attempts', id: 'a1', user_id: 'u1' });

    const none = makeFakeDb(); // maybeSingle -> no row
    expect(await loadStoredExamResult(none.client, 'u1', 'a1')).toBeNull();
  });

  it('loadStoredExamResult throws on a failed read (route falls back to the fresh result)', async () => {
    const { client } = makeFakeDb({
      single: () => ({ data: null, error: { message: 'timeout' } }),
    });
    await expect(loadStoredExamResult(client, 'u1', 'a1')).rejects.toThrow(DbError);
  });
});

describe('clampExamDurationSeconds (client duration is advisory)', () => {
  it('passes a sane duration through and floors fractions', () => {
    expect(clampExamDurationSeconds(1200, 3600)).toBe(1200);
    expect(clampExamDurationSeconds(1200.9, 3600)).toBe(1200);
  });
  it('clamps to the route-known limit and to zero', () => {
    expect(clampExamDurationSeconds(5000, 3600)).toBe(3600);
    expect(clampExamDurationSeconds(-5, 3600)).toBe(0);
  });
  it('caps at the generous global maximum when the limit is unknown or absurd', () => {
    expect(clampExamDurationSeconds(10 ** 9)).toBe(MAX_EXAM_DURATION_SECONDS);
    expect(clampExamDurationSeconds(10 ** 9, 10 ** 9)).toBe(MAX_EXAM_DURATION_SECONDS);
    expect(clampExamDurationSeconds(Number.NaN, 3600)).toBe(0);
  });
});
