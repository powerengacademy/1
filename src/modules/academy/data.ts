import 'server-only';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { getProfile } from '@/modules/auth';
import { getPublishedCourseByClass } from '@/modules/catalog';
import type { ClassLevel, EntitlementSet } from '@/contracts';
import { loadEntitlementSet } from '@/modules/payments/data';
import { resolveAccess } from '@/modules/payments/access-resolver';
import { orderEnrolled, orderManaged, type EnrolledClass, type ManagedCourse } from './select';

/**
 * Does the learner's resolved EntitlementSet grant GUIDED-LESSON access to a
 * course? all-access / corporate, or a live covering level_pass enrollment, count.
 *
 * The Practice tier short-circuits {@link resolveAccess} to `true` (it owns the
 * question bank + simulator), but it does NOT grant guided lessons — so for the
 * lesson label we resolve against a `free` view of the set, which strips the
 * practice grant while still honoring any real level_pass enrollment a practice
 * subscriber might also hold. Lessons themselves remain RLS-gated regardless.
 */
function planCoversLessons(set: EntitlementSet, courseId: string): boolean {
  const lessonView: EntitlementSet = set.tier === 'practice' ? { ...set, tier: 'free' } : set;
  return resolveAccess(lessonView, courseId, null).hasAccess;
}

/**
 * @module modules/academy/data (server-only)
 * Composes the learner's enrolled class(es) for "My Academy": their active
 * (target) class plus any class they hold an enrollment in, each with a light
 * progress cue. Reads only, under RLS. The exam-weighted readiness headline lives
 * on the Class Home (Stage 3) — this is the enrolled-classes shell.
 */

export interface MyAcademy {
  classes: EnrolledClass[];
}

export async function getMyAcademy(): Promise<MyAcademy> {
  if (!isSupabaseConfigured) return { classes: [] };
  const user = await getCachedUser();
  if (!user) return { classes: [] };

  const profile = await getProfile();
  const targetClass = profile?.targetClass ?? null;
  const supabase = createClient();

  // Enrolled set: active (target) class ∪ classes the learner holds an enrollment in.
  const classSet = new Set<ClassLevel>();
  if (targetClass) classSet.add(targetClass);

  const { data: enr } = await supabase
    .from('enrollments')
    .select('course_id, active')
    .eq('user_id', user.id);
  const enrolledCourseIds = ((enr ?? []) as { course_id: string; active: boolean }[])
    .filter((e) => e.active)
    .map((e) => e.course_id);
  if (enrolledCourseIds.length > 0) {
    const { data: ec } = await supabase
      .from('courses')
      .select('class_level')
      .in('id', enrolledCourseIds)
      .eq('status', 'published');
    for (const r of (ec ?? []) as { class_level: ClassLevel }[]) classSet.add(r.class_level);
  }

  if (classSet.size === 0) return { classes: [] };

  // One mastery read for the progress cue across all classes.
  const { data: mrows } = await supabase
    .from('mastery')
    .select('topic_id, score')
    .eq('user_id', user.id);
  const masteryByTopic = new Map<string, number>();
  for (const m of (mrows ?? []) as { topic_id: string; score: number }[]) {
    masteryByTopic.set(m.topic_id, m.score);
  }

  const classes: EnrolledClass[] = [];
  for (const cl of classSet) {
    const course = await getPublishedCourseByClass(cl);
    if (!course) continue;
    const { data: tops } = await supabase
      .from('topics')
      .select('id, parent_topic_id')
      .eq('course_id', course.id);
    const objectiveIds = ((tops ?? []) as { id: string; parent_topic_id: string | null }[])
      .filter((t) => t.parent_topic_id !== null)
      .map((t) => t.id);
    const total = objectiveIds.length;
    const sum = objectiveIds.reduce((s, id) => s + (masteryByTopic.get(id) ?? 0), 0);
    const progressPct = total > 0 ? Math.round(sum / total) : 0;
    classes.push({
      classLevel: cl,
      slug: course.slug,
      title: course.title,
      isActive: cl === targetClass,
      progressPct,
      examDate: cl === targetClass ? (profile?.examDate ?? null) : null,
    });
  }

  return { classes: orderEnrolled(classes) };
}

/**
 * The learner's enrolled course(s) for the account "My Courses" management view.
 * Like {@link getMyAcademy}, but resolves each class to its concrete course id and
 * marks which classes are backed by a real `enrollments` row (so the UI knows
 * what can be DROPPED). A class held only through an all-access plan, or only via
 * the target_class profile field, is shown but flagged not-droppable — there is no
 * enrollment row to remove and we never touch plan-level access here.
 *
 * Reads only, under RLS. This composes data for the UI; it does NOT decide access
 * (that stays in payments/access-resolver). Dropping an enrollment never grants
 * access — it only removes the learner's own row.
 */
export async function getMyCourses(): Promise<{ courses: ManagedCourse[] }> {
  if (!isSupabaseConfigured) return { courses: [] };
  const user = await getCachedUser();
  if (!user) return { courses: [] };

  const [profile, entitlements] = await Promise.all([getProfile(), loadEntitlementSet()]);
  const targetClass = profile?.targetClass ?? null;
  const supabase = createClient();

  // Which classes does the learner have a real enrollment row for? (course_id ->
  // active). We only treat ACTIVE rows as "enrolled", matching getMyAcademy.
  const { data: enr } = await supabase
    .from('enrollments')
    .select('course_id, active')
    .eq('user_id', user.id);
  const enrolledCourseIds = new Set(
    ((enr ?? []) as { course_id: string; active: boolean }[])
      .filter((e) => e.active)
      .map((e) => e.course_id),
  );

  // The class set: the active (target) class ∪ any class with an enrollment row.
  const classSet = new Set<ClassLevel>();
  if (targetClass) classSet.add(targetClass);
  if (enrolledCourseIds.size > 0) {
    const { data: ec } = await supabase
      .from('courses')
      .select('id, class_level')
      .in('id', [...enrolledCourseIds])
      .eq('status', 'published');
    for (const r of (ec ?? []) as { id: string; class_level: ClassLevel }[]) {
      classSet.add(r.class_level);
    }
  }

  if (classSet.size === 0) return { courses: [] };

  // One mastery read for the progress cue across all classes.
  const { data: mrows } = await supabase
    .from('mastery')
    .select('topic_id, score')
    .eq('user_id', user.id);
  const masteryByTopic = new Map<string, number>();
  for (const m of (mrows ?? []) as { topic_id: string; score: number }[]) {
    masteryByTopic.set(m.topic_id, m.score);
  }

  const courses: ManagedCourse[] = [];
  for (const cl of classSet) {
    const course = await getPublishedCourseByClass(cl);
    if (!course) continue;
    const { data: tops } = await supabase
      .from('topics')
      .select('id, parent_topic_id')
      .eq('course_id', course.id);
    const objectiveIds = ((tops ?? []) as { id: string; parent_topic_id: string | null }[])
      .filter((t) => t.parent_topic_id !== null)
      .map((t) => t.id);
    const total = objectiveIds.length;
    const sum = objectiveIds.reduce((s, id) => s + (masteryByTopic.get(id) ?? 0), 0);
    const progressPct = total > 0 ? Math.round(sum / total) : 0;
    const hasEnrollmentRow = enrolledCourseIds.has(course.id);
    // Label from the REAL entitlements, not the absence of an enrollment row: a
    // free / practice learner holds the class as their target_class but does NOT
    // have guided-lesson access, so it must not read "Included in your plan".
    const lessonAccess = planCoversLessons(entitlements, course.id);
    const source: ManagedCourse['source'] = hasEnrollmentRow
      ? 'enrollment'
      : lessonAccess
        ? 'plan'
        : 'none';
    courses.push({
      classLevel: cl,
      slug: course.slug,
      title: course.title,
      isActive: cl === targetClass,
      progressPct,
      examDate: cl === targetClass ? (profile?.examDate ?? null) : null,
      courseId: course.id,
      hasEnrollmentRow,
      lessonAccess,
      source,
    });
  }

  return { courses: orderManaged(courses) };
}
