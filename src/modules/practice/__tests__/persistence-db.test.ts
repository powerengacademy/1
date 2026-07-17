import { describe, it, expect } from 'vitest';
import {
  applyMasteryDelta,
  bumpStudyDay,
  persistPracticeAnswer,
  syncReviewCardOnPracticeAnswer,
} from '../persistence-db';
import { makeFakeDb, type DbCall } from './fake-supabase';

/**
 * Offline unit coverage of the persistence write-path's failure contract
 * (postgrest never rejects — the db helpers throw on `{ error }`):
 *  - a failed read that FEEDS a write must ABORT, never seed defaults;
 *  - an unresolvable question must never be graded from client fields or
 *    advance mastery/SRS/study-day;
 *  - the SRS due-date guard: early correct recall never advances the schedule.
 */

const NOW = '2026-07-17T10:00:00.000Z';
const TODAY = '2026-07-17';

const QUESTION_ROW = {
  id: 'q1',
  topic_id: 't1',
  course_id: 'c1',
  class_level: '4th',
  stem: 'Which valve?',
  options: ['a', 'b', 'c', 'd'],
  answer_index: 1,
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
  created_at: NOW,
  updated_at: NOW,
};

const CARD_ROW = {
  id: 'card1',
  user_id: 'u1',
  question_id: 'q1',
  ease: 2.5,
  interval_days: 6,
  due_date: TODAY,
  reps: 2,
  lapses: 0,
  last_grade: 4,
  last_reviewed_at: null,
  created_at: NOW,
  updated_at: NOW,
};

const ANSWER_INPUT = {
  questionId: 'q1',
  topicId: 't1',
  selectedIndex: 1,
  isCorrect: false,
  difficultyValue: 0.5,
};

function upserts(calls: DbCall[], table: string): Record<string, unknown>[] {
  return calls
    .filter((c) => c.table === table && c.op === 'upsert')
    .flatMap((c) => c.rows as Record<string, unknown>[]);
}

describe('read-modify-write aborts on a failed read (no clobber)', () => {
  it('applyMasteryDelta: a failed mastery read throws and writes NOTHING (never score-0)', async () => {
    const { client, calls } = makeFakeDb({
      single: (table) =>
        table === 'mastery'
          ? { data: null, error: { message: 'network down' } }
          : { data: null, error: null },
    });
    await expect(applyMasteryDelta(client, 'u1', 't1', true, 0.5, NOW)).rejects.toThrow(/mastery/);
    expect(calls).toHaveLength(0);
  });

  it('bumpStudyDay: a failed study_days read throws and writes NOTHING (never resets counters)', async () => {
    const { client, calls } = makeFakeDb({
      single: (table) =>
        table === 'study_days'
          ? { data: null, error: { message: 'timeout' } }
          : { data: null, error: null },
    });
    await expect(
      bumpStudyDay(client, 'u1', TODAY, { questions: 1, minutes: 1, xp: 10 }),
    ).rejects.toThrow(/study_days/);
    expect(calls).toHaveLength(0);
  });

  it('a rejected write surfaces as a throw (helpers never swallow { error })', async () => {
    const { client } = makeFakeDb({
      mutate: () => ({ error: { message: 'RLS denied' } }),
    });
    await expect(
      bumpStudyDay(client, 'u1', TODAY, { questions: 1, minutes: 1, xp: 10 }),
    ).rejects.toThrow(/study_days/);
  });
});

describe('persistPracticeAnswer fails closed on an unresolvable question', () => {
  it('no row: throws and performs no attempt/mastery/SRS/study-day writes', async () => {
    const { client, calls } = makeFakeDb(); // every maybeSingle -> no row, no error
    await expect(persistPracticeAnswer(client, 'u1', ANSWER_INPUT, NOW, TODAY)).rejects.toThrow(
      /unresolvable/,
    );
    expect(calls).toHaveLength(0);
  });

  it('read error: throws (never grades from client isCorrect) and writes nothing', async () => {
    const { client, calls } = makeFakeDb({
      single: (table) =>
        table === 'questions'
          ? { data: null, error: { message: 'fetch failed' } }
          : { data: null, error: null },
    });
    await expect(
      persistPracticeAnswer(client, 'u1', { ...ANSWER_INPUT, isCorrect: true }, NOW, TODAY),
    ).rejects.toThrow(/questions/);
    expect(calls).toHaveLength(0);
  });

  it('re-derives the grade from the stored answer_index, ignoring client isCorrect', async () => {
    const { client } = makeFakeDb({
      single: (table) =>
        table === 'questions' ? { data: QUESTION_ROW, error: null } : { data: null, error: null },
    });
    // Client claims wrong (isCorrect:false) but selectedIndex matches answer_index.
    const result = await persistPracticeAnswer(client, 'u1', ANSWER_INPUT, NOW, TODAY);
    expect(result.correct).toBe(true);
    expect(result.answerIndex).toBe(1);
  });
});

describe('syncReviewCardOnPracticeAnswer due-date guard', () => {
  function withCard(due: string) {
    return makeFakeDb({
      single: (table) =>
        table === 'srs_cards'
          ? { data: { ...CARD_ROW, due_date: due }, error: null }
          : { data: null, error: null },
    });
  }

  it('correct answer on a NOT-yet-due card leaves reps/interval/due_date unchanged', async () => {
    const { client, calls } = withCard('2026-07-20'); // due in 3 days
    await syncReviewCardOnPracticeAnswer(client, 'u1', 'q1', true, NOW, TODAY);
    const rows = upserts(calls, 'srs_cards');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      reps: 2,
      interval_days: 6,
      due_date: '2026-07-20',
      ease: 2.5,
      lapses: 0,
      last_grade: 4,
      last_reviewed_at: NOW, // at most a recall-timestamp refresh
    });
  });

  it('correct answer on an OVERDUE card applies the full SM-2 advance', async () => {
    const { client, calls } = withCard('2026-07-14'); // 3 days overdue
    await syncReviewCardOnPracticeAnswer(client, 'u1', 'q1', true, NOW, TODAY);
    const rows = upserts(calls, 'srs_cards');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.reps).toBe(3);
    expect(rows[0]!.interval_days as number).toBeGreaterThan(6);
    expect(String(rows[0]!.due_date) > TODAY).toBe(true);
  });

  it('correct answer on a due-TODAY card advances (due_date <= today counts as due)', async () => {
    const { client, calls } = withCard(TODAY);
    await syncReviewCardOnPracticeAnswer(client, 'u1', 'q1', true, NOW, TODAY);
    const rows = upserts(calls, 'srs_cards');
    expect(rows[0]!.reps).toBe(3);
  });

  it('incorrect answer lapses even when the card is not yet due (unchanged path)', async () => {
    const { client, calls } = withCard('2026-07-20');
    await syncReviewCardOnPracticeAnswer(client, 'u1', 'q1', false, NOW, TODAY);
    const rows = upserts(calls, 'srs_cards');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ reps: 0, lapses: 1, last_grade: 1 });
  });

  it('a failed card read aborts instead of intaking a duplicate/reset card', async () => {
    const { client, calls } = makeFakeDb({
      single: (table) =>
        table === 'srs_cards'
          ? { data: null, error: { message: 'boom' } }
          : { data: null, error: null },
    });
    await expect(
      syncReviewCardOnPracticeAnswer(client, 'u1', 'q1', false, NOW, TODAY),
    ).rejects.toThrow(/srs_cards/);
    expect(calls).toHaveLength(0);
  });
});
