import { describe, it, expect } from 'vitest';
import {
  applyMasteryDelta,
  bumpStudyDay,
  intakeLessonPassReviewCards,
  persistPracticeAnswer,
  persistReview,
  syncReviewCardOnPracticeAnswer,
} from '../persistence-db';
import { makeFakeDb, type DbCall, type FakeDbConfig } from './fake-supabase';

/**
 * Offline unit coverage of the persistence write-path's failure contract
 * (postgrest never rejects — the db helpers throw on `{ error }`):
 *  - a failed read that FEEDS a write must ABORT, never seed defaults;
 *  - an unresolvable question must never be graded from client fields or
 *    advance mastery/SRS/study-day;
 *  - the SRS due-date guard: early correct recall never advances the schedule;
 *  - assisted-correct answers never touch mastery/SRS;
 *  - certain-wrong misses intake at the most-urgent (due-today) tier;
 *  - lesson-pass intake seeds first-correct material at the longer interval;
 *  - persistReview is server-authoritative (DB card state + server re-grade).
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

function inserts(calls: DbCall[], table: string): Record<string, unknown>[] {
  return calls
    .filter((c) => c.table === table && c.op === 'insert')
    .flatMap((c) => c.rows as Record<string, unknown>[]);
}

describe('assisted answers (hint/worked-solution seen before answering)', () => {
  const withQuestion = (extra?: FakeDbConfig['single']): FakeDbConfig['single'] =>
    (table, filters) => {
      if (table === 'questions') return { data: QUESTION_ROW, error: null };
      return (extra ?? (() => ({ data: null, error: null })))(table, filters);
    };

  it('assisted-correct: attempt + study-day recorded, mastery and SRS untouched', async () => {
    const { client, calls } = makeFakeDb({
      single: withQuestion((table) =>
        table === 'mastery'
          ? { data: { score: 55, attempts_count: 7 }, error: null }
          : { data: null, error: null },
      ),
    });
    const result = await persistPracticeAnswer(
      client,
      'u1',
      { ...ANSWER_INPUT, assisted: true }, // selectedIndex 1 === answer_index
      NOW,
      TODAY,
    );
    expect(result.correct).toBe(true);
    expect(result.certainWrong).toBe(false);
    expect(result.masteryScore).toBe(55); // current score reported, not advanced
    expect(inserts(calls, 'attempts')).toHaveLength(1);
    expect(upserts(calls, 'mastery')).toHaveLength(0);
    expect(calls.filter((c) => c.table === 'srs_cards')).toHaveLength(0);
    const day = upserts(calls, 'study_days');
    expect(day).toHaveLength(1);
    expect(day[0]).toMatchObject({ questions_answered: 1, xp: 2 }); // participation tier, not 10
  });

  it('assisted-incorrect: treated exactly like a normal miss (mastery delta + intake)', async () => {
    const { client, calls } = makeFakeDb({ single: withQuestion() });
    const result = await persistPracticeAnswer(
      client,
      'u1',
      { ...ANSWER_INPUT, selectedIndex: 0, assisted: true },
      NOW,
      TODAY,
    );
    expect(result.correct).toBe(false);
    expect(upserts(calls, 'mastery')).toHaveLength(1);
    const cards = upserts(calls, 'srs_cards');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ question_id: 'q1', due_date: '2026-07-18', reps: 0 });
  });
});

describe('certain-wrong (confident + wrong) surfaces most urgently', () => {
  const withQuestion = (extra?: FakeDbConfig['single']): FakeDbConfig['single'] =>
    (table, filters) => {
      if (table === 'questions') return { data: QUESTION_ROW, error: null };
      return (extra ?? (() => ({ data: null, error: null })))(table, filters);
    };

  it('fresh intake for a certain-wrong miss is due TODAY (not tomorrow)', async () => {
    const { client, calls } = makeFakeDb({ single: withQuestion() });
    const result = await persistPracticeAnswer(
      client,
      'u1',
      { ...ANSWER_INPUT, selectedIndex: 0, confidence: 'sure' },
      NOW,
      TODAY,
    );
    expect(result.certainWrong).toBe(true);
    const cards = upserts(calls, 'srs_cards');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ due_date: TODAY, reps: 0, interval_days: 0 });
  });

  it('an EXISTING card lapsing on a certain-wrong miss is also due TODAY', async () => {
    const { client, calls } = makeFakeDb({
      single: withQuestion((table) =>
        table === 'srs_cards' ? { data: CARD_ROW, error: null } : { data: null, error: null },
      ),
    });
    await persistPracticeAnswer(
      client,
      'u1',
      { ...ANSWER_INPUT, selectedIndex: 0, confidence: 'sure' },
      NOW,
      TODAY,
    );
    const cards = upserts(calls, 'srs_cards');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ due_date: TODAY, reps: 0, lapses: 1, last_grade: 1 });
  });

  it('an unsure miss keeps the normal due-tomorrow intake and is not flagged', async () => {
    const { client, calls } = makeFakeDb({ single: withQuestion() });
    const result = await persistPracticeAnswer(
      client,
      'u1',
      { ...ANSWER_INPUT, selectedIndex: 0, confidence: 'unsure' },
      NOW,
      TODAY,
    );
    expect(result.certainWrong).toBe(false);
    expect(upserts(calls, 'srs_cards')[0]).toMatchObject({ due_date: '2026-07-18' });
  });

  it('confidence sure + CORRECT is not flagged and advances normally', async () => {
    const { client, calls } = makeFakeDb({ single: withQuestion() });
    const result = await persistPracticeAnswer(
      client,
      'u1',
      { ...ANSWER_INPUT, confidence: 'sure' },
      NOW,
      TODAY,
    );
    expect(result.certainWrong).toBe(false);
    expect(upserts(calls, 'mastery')).toHaveLength(1);
    expect(upserts(calls, 'study_days')[0]).toMatchObject({ xp: 10 });
  });
});

describe('intakeLessonPassReviewCards (first-correct lesson material)', () => {
  it('intakes at the LONGER first interval (due +5, vs a miss due tomorrow) with ignoreDuplicates', async () => {
    const { client, calls } = makeFakeDb();
    await intakeLessonPassReviewCards(client, 'u1', ['qa', 'qb', 'qc'], TODAY, NOW);
    const call = calls.find((c) => c.table === 'srs_cards' && c.op === 'upsert');
    expect(call).toBeDefined();
    const rows = call!.rows as Record<string, unknown>[];
    expect(rows.map((r) => r.question_id)).toEqual(['qa', 'qb', 'qc']);
    for (const row of rows) {
      expect(row).toMatchObject({ due_date: '2026-07-22', reps: 0, interval_days: 0 });
    }
    // Existing cards stay untouched: the DB skips duplicates instead of resetting.
    expect(call!.options).toMatchObject({
      onConflict: 'user_id,question_id',
      ignoreDuplicates: true,
    });
  });

  it('caps a defensively large batch at 50 ids', async () => {
    const { client, calls } = makeFakeDb();
    const ids = Array.from({ length: 60 }, (_, i) => `q${i}`);
    await intakeLessonPassReviewCards(client, 'u1', ids, TODAY, NOW);
    expect((calls[0]!.rows as unknown[])).toHaveLength(50);
  });

  it('an empty id list writes nothing', async () => {
    const { client, calls } = makeFakeDb();
    await intakeLessonPassReviewCards(client, 'u1', [], TODAY, NOW);
    expect(calls).toHaveLength(0);
  });
});

describe('persistReview is server-authoritative', () => {
  /** DB card: established (reps 3, interval 15) — fresher than any client copy. */
  const DB_CARD = { ...CARD_ROW, interval_days: 15, reps: 3, lapses: 0, ease: 2.5 };

  function reviewDb(card: Record<string, unknown> | null) {
    const reads: string[] = [];
    const db = makeFakeDb({
      single: (table) => {
        reads.push(table);
        if (table === 'srs_cards') return { data: card, error: null };
        if (table === 'questions') return { data: QUESTION_ROW, error: null };
        return { data: null, error: null };
      },
    });
    return { ...db, reads };
  }

  it('stale tab: derives the schedule from DB state, not a client snapshot (15 → 38, never from 6)', async () => {
    const { client, calls } = reviewDb(DB_CARD);
    // A stale tab would have sent interval 6 from page load — the wire input
    // simply has no schedule fields; the DB's interval 15 must drive the result.
    const out = await persistReview(
      client,
      'u1',
      { questionId: 'q1', grade: 4, selectedIndex: 1 },
      NOW,
      TODAY,
    );
    expect(out.dueInDays).toBe(38); // round(15 * ease 2.5), NOT round(6 * 2.5) = 15
    const rows = upserts(calls, 'srs_cards');
    expect(rows[0]).toMatchObject({ interval_days: 38, reps: 4, last_grade: 4 });
  });

  it('re-grades server-side: wrong answer + Easy(5) is clamped to a lapse (grade 1)', async () => {
    const { client, calls } = reviewDb(DB_CARD);
    const out = await persistReview(
      client,
      'u1',
      { questionId: 'q1', grade: 5, selectedIndex: 0 }, // answer_index is 1 — wrong
      NOW,
      TODAY,
    );
    expect(out.dueInDays).toBe(1); // lapse: due at the first interval, not weeks out
    const rows = upserts(calls, 'srs_cards');
    expect(rows[0]).toMatchObject({ reps: 0, lapses: 1, last_grade: 1, interval_days: 1 });
    expect(inserts(calls, 'attempts')[0]).toMatchObject({ is_correct: false, selected_index: 0 });
  });

  it('wrong answer + a self-aware Again(2) is honored as sent (still a lapse)', async () => {
    const { client, calls } = reviewDb(DB_CARD);
    await persistReview(client, 'u1', { questionId: 'q1', grade: 2, selectedIndex: 0 }, NOW, TODAY);
    const rows = upserts(calls, 'srs_cards');
    expect(rows[0]).toMatchObject({ reps: 0, lapses: 1, last_grade: 2 });
  });

  it('no selectedIndex: pure recall rating — grade stands, question row never read', async () => {
    const { client, calls, reads } = reviewDb(DB_CARD);
    await persistReview(client, 'u1', { questionId: 'q1', grade: 4 }, NOW, TODAY);
    expect(reads).not.toContain('questions');
    expect(upserts(calls, 'srs_cards')[0]).toMatchObject({ reps: 4, last_grade: 4 });
    expect(inserts(calls, 'attempts')[0]).toMatchObject({ is_correct: true, selected_index: null });
  });

  it('no card row yet: schedules from SM-2 defaults instead of failing', async () => {
    const { client, calls } = reviewDb(null);
    const out = await persistReview(
      client,
      'u1',
      { questionId: 'q1', grade: 4, selectedIndex: 1 },
      NOW,
      TODAY,
    );
    expect(out.dueInDays).toBe(1); // first successful rep
    expect(upserts(calls, 'srs_cards')[0]).toMatchObject({ reps: 1, lapses: 0 });
  });

  it('fails closed: an unresolvable question (with selectedIndex) throws and writes nothing', async () => {
    const { client, calls } = makeFakeDb({
      single: (table) =>
        table === 'srs_cards' ? { data: DB_CARD, error: null } : { data: null, error: null },
    });
    await expect(
      persistReview(client, 'u1', { questionId: 'q1', grade: 4, selectedIndex: 1 }, NOW, TODAY),
    ).rejects.toThrow(/unresolvable/);
    expect(calls).toHaveLength(0);
  });
});
