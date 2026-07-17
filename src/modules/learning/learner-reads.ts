import 'server-only';
import { cache } from 'react';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import type { ClassLevel } from '@/contracts';
import type { Database } from '@/lib/supabase/database.types';

type TopicRow = Database['public']['Tables']['topics']['Row'];
type MasteryRow = Database['public']['Tables']['mastery']['Row'];

/**
 * @module modules/learning/learner-reads
 * PER-REQUEST shared reads (React `cache()`) for the tables that BOTH
 * `getDashboardData` and `getLearningOverview` need. /dashboard (and the
 * onboarding reveal) runs both loaders in one Promise.all, and each used to
 * issue its own queries against the same five tables — profiles (already
 * deduped via auth's cached getProfile), courses, topics, mastery, srs_cards,
 * exam_attempts. Routing both loaders through these memoized readers costs ONE
 * query per table per request.
 *
 * Cache-key + isolation notes:
 * - `cache()` memoizes per SERVER REQUEST, keyed by function identity + args.
 *   The store never outlives the request, so nothing here can leak across users
 *   or requests by construction.
 * - The user-scoped readers take `userId` explicitly — the correct cache key —
 *   and every query still runs on the request-bound RLS client (`createClient`),
 *   so RLS re-scopes each read to the signed-in user regardless.
 * - Content-scoped readers (course, topics) key on class/courseId; they read
 *   public catalog rows through the same anon client.
 */

export interface PublishedCourse {
  id: string;
  slug: string;
  classLevel: ClassLevel;
  title: string;
}

/** The published course for a target class (one memoized read per request). */
export const readPublishedCourse = cache(
  async (targetClass: ClassLevel): Promise<PublishedCourse | null> => {
    if (!isSupabaseConfigured) return null;
    // Note: filtering an enum column by a non-literal value widens supabase-js's
    // inferred row type, so the (correct) selected shape is re-asserted.
    const { data } = await createClient()
      .from('courses')
      .select('id, slug, class_level, title')
      .eq('class_level', targetClass)
      .eq('status', 'published')
      .order('sort_order', { ascending: true })
      .limit(1)
      .maybeSingle();
    const row = data as { id: string; slug: string; class_level: ClassLevel; title: string } | null;
    return row
      ? { id: row.id, slug: row.slug, classLevel: row.class_level, title: row.title }
      : null;
  },
);

/** Every topic row of a course, syllabus-ordered (sections + objectives). */
export const readCourseTopics = cache(async (courseId: string): Promise<TopicRow[]> => {
  if (!isSupabaseConfigured) return [];
  const { data } = await createClient()
    .from('topics')
    .select('*')
    .eq('course_id', courseId)
    .order('sort_order', { ascending: true });
  return (data ?? []) as TopicRow[];
});

/** The learner's mastery rows (full rows — the dashboard maps every column). */
export const readMastery = cache(async (userId: string): Promise<MasteryRow[]> => {
  if (!isSupabaseConfigured) return [];
  const { data } = await createClient().from('mastery').select('*').eq('user_id', userId);
  return (data ?? []) as MasteryRow[];
});

export interface SrsScheduleRow {
  question_id: string;
  due_date: string;
}

/** The learner's full SRS schedule (id + due date only — never question rows). */
export const readSrsSchedule = cache(async (userId: string): Promise<SrsScheduleRow[]> => {
  if (!isSupabaseConfigured) return [];
  const { data } = await createClient()
    .from('srs_cards')
    .select('question_id, due_date')
    .eq('user_id', userId);
  return (data ?? []) as SrsScheduleRow[];
});

export interface SubmittedExamRow {
  paper_id: string | null;
  score: number | null;
  duration_seconds: number | null;
  total_questions: number | null;
}

/** The learner's SUBMITTED exam attempts (the union of both loaders' columns). */
export const readSubmittedExams = cache(async (userId: string): Promise<SubmittedExamRow[]> => {
  if (!isSupabaseConfigured) return [];
  const { data } = await createClient()
    .from('exam_attempts')
    .select('paper_id, score, duration_seconds, total_questions')
    .eq('user_id', userId)
    .eq('status', 'submitted');
  return (data ?? []) as SubmittedExamRow[];
});
