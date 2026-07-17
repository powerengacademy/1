import { readFileSync } from 'node:fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bumpStudyDay,
  persistPracticeAnswer,
  persistReview,
} from '../persistence-db';

/**
 * REAL persistence round-trip (CLAUDE.md §5): generate progress as a signed-in
 * student, then "return" in a brand-new session (a fresh login on a separate
 * client) and assert every record reloaded from Supabase — proving progress
 * survives across sessions and devices, not just in memory.
 *
 * Gated behind RUN_DB_TESTS so the default `npm test` stays offline + fast. Run:
 *   RUN_DB_TESTS=1 npx vitest run src/modules/practice/__tests__/persistence.integration.test.ts
 * Requires the e2e user (e2e@powerengacademy.test) to exist (admin-created).
 */

function loadDotEnv(): Record<string, string> {
  try {
    const text = readFileSync('.env.local', 'utf8');
    const out: Record<string, string> = {};
    for (const line of text.split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && m[1] && m[2] !== undefined) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
    return out;
  } catch {
    return {};
  }
}

const fileEnv = loadDotEnv();
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? fileEnv.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? fileEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? fileEnv.SUPABASE_SERVICE_ROLE_KEY;
const EMAIL = process.env.E2E_EMAIL ?? fileEnv.E2E_EMAIL ?? 'e2e@powerengacademy.test';
const PASSWORD = process.env.E2E_PASSWORD ?? fileEnv.E2E_PASSWORD ?? '';

const RUN = process.env.RUN_DB_TESTS === '1' && !!URL && !!ANON && !!SERVICE && !!PASSWORD;

/** Add (possibly negative) `days` to a YYYY-MM-DD date, returning YYYY-MM-DD. */
function shiftDaysIso(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function signedInClient(): Promise<SupabaseClient> {
  const c = createClient(URL!, ANON!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email: EMAIL, password: PASSWORD });
  if (error) throw new Error(`sign-in failed: ${error.message}`);
  return c;
}

describe.skipIf(!RUN)('persistence round-trip (real Supabase)', () => {
  const admin = RUN
    ? createClient(URL!, SERVICE!, { auth: { persistSession: false } })
    : (null as unknown as SupabaseClient);

  const courseId = crypto.randomUUID();
  const topicId = crypto.randomUUID();
  const questionId = crypto.randomUUID();
  let userId = '';
  const today = todayLocal();
  const nowIso = new Date().toISOString();

  beforeAll(async () => {
    const writer = await signedInClient();
    const { data } = await writer.auth.getUser();
    userId = data.user!.id;

    // Seed minimal REAL content (service role bypasses RLS). status 'draft' — we
    // never mark content human-verified (CLAUDE.md §4.4); this is test fixture data.
    await admin.from('courses').insert({
      id: courseId,
      slug: `itest-course-${courseId.slice(0, 8)}`,
      class_level: '3rd',
      title: 'Integration Test Course',
      status: 'draft',
    });
    await admin.from('topics').insert({
      id: topicId,
      course_id: courseId,
      slug: `itest-topic-${topicId.slice(0, 8)}`,
      title: 'Integration Test Topic',
    });
    await admin.from('questions').insert({
      id: questionId,
      topic_id: topicId,
      course_id: courseId,
      class_level: '3rd',
      stem: 'Integration test question?',
      options: ['a', 'b', 'c', 'd'],
      answer_index: 0,
      explanation: 'because.',
      difficulty_value: 3,
      status: 'draft',
    });

    // Generate progress as the signed-in student.
    await persistPracticeAnswer(
      writer,
      userId,
      { questionId, topicId, selectedIndex: 0, isCorrect: true, difficultyValue: 3 },
      nowIso,
      today,
    );
    // Server-authoritative: only { questionId, grade, selectedIndex } crosses the
    // wire; the card's schedule state is loaded from the DB (defaults here — the
    // correct practice answer above never intakes a card).
    await persistReview(writer, userId, { questionId, grade: 5, selectedIndex: 0 }, nowIso, today);
    await bumpStudyDay(writer, userId, today, { questions: 3, minutes: 4, xp: 30 });
  }, 30_000);

  afterAll(async () => {
    if (!RUN || !userId) return;
    // Clean up the test user's generated rows + the seeded content.
    await admin.from('attempts').delete().eq('user_id', userId).eq('question_id', questionId);
    await admin.from('srs_cards').delete().eq('user_id', userId).eq('question_id', questionId);
    await admin.from('mastery').delete().eq('user_id', userId).eq('topic_id', topicId);
    await admin.from('study_days').delete().eq('user_id', userId).eq('day', today);
    await admin.from('questions').delete().eq('id', questionId);
    await admin.from('topics').delete().eq('id', topicId);
    await admin.from('courses').delete().eq('id', courseId);
  }, 30_000);

  it('reloads mastery, attempts, SRS schedule and study progress in a fresh session', async () => {
    // "Return tomorrow": a brand-new client + a fresh login.
    const fresh = await signedInClient();

    const mastery = await fresh.from('mastery').select('*').eq('user_id', userId).eq('topic_id', topicId).single();
    expect(mastery.error).toBeNull();
    expect(mastery.data!.score).toBeGreaterThan(0);
    expect(mastery.data!.attempts_count).toBeGreaterThanOrEqual(1);

    const attempts = await fresh.from('attempts').select('*').eq('user_id', userId).eq('question_id', questionId);
    expect(attempts.error).toBeNull();
    expect(attempts.data!.length).toBeGreaterThanOrEqual(2); // practice + srs

    const card = await fresh.from('srs_cards').select('*').eq('user_id', userId).eq('question_id', questionId).single();
    expect(card.error).toBeNull();
    expect(card.data!.reps).toBeGreaterThanOrEqual(1); // fresh card graded from DB defaults
    expect(card.data!.due_date >= today).toBe(true);

    const sd = await fresh.from('study_days').select('*').eq('user_id', userId).eq('day', today).single();
    expect(sd.error).toBeNull();
    expect(sd.data!.questions_answered).toBeGreaterThanOrEqual(5); // 1 practice + 1 review + 3
    expect(sd.data!.xp).toBeGreaterThan(0);
  }, 30_000);

  it('answering an already-overdue review card correctly in practice reschedules it forward', async () => {
    // Regression: a correct practice/lesson answer used to only touch `mastery`,
    // never an EXISTING srs_cards row — so a card overdue from days ago stayed
    // stuck at its old due_date (still "needs review" on the course map, still
    // decaying effectiveMastery) even after the learner just answered it right.
    const writer = await signedInClient();
    const staleDue = shiftDaysIso(today, -5); // 5 days overdue

    await admin.from('srs_cards').upsert(
      {
        user_id: userId,
        question_id: questionId,
        ease: 2.5,
        interval_days: 1,
        due_date: staleDue,
        reps: 1,
        lapses: 0,
        last_grade: 3,
        last_reviewed_at: shiftDaysIso(today, -6),
      },
      { onConflict: 'user_id,question_id' },
    );

    await persistPracticeAnswer(
      writer,
      userId,
      { questionId, topicId, selectedIndex: 0, isCorrect: true, difficultyValue: 3 },
      nowIso,
      today,
    );

    const card = await admin
      .from('srs_cards')
      .select('*')
      .eq('user_id', userId)
      .eq('question_id', questionId)
      .single();
    expect(card.error).toBeNull();
    expect(card.data!.due_date > staleDue).toBe(true);
    expect(card.data!.due_date >= today).toBe(true);
    expect(card.data!.reps).toBeGreaterThanOrEqual(2);
  }, 30_000);
});
