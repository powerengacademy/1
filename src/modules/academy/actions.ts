'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';

/**
 * @module modules/academy/actions
 * Server actions for the account "My Courses" management view. The only mutation
 * here is DROP: it removes the learner's OWN enrollment row(s) for a course, under
 * RLS (user_id = auth.uid()). This is the inverse of an enrollment grant; it never
 * grants access and never touches entitlement enforcement, subscriptions, or
 * plan-level (all-access) access. A learner whose access comes from an all-access
 * plan has no per-course enrollment row to drop here.
 */

export type DropResult = { ok: false; error: string } | { ok: true; message: string };

const dropSchema = z.object({ courseId: z.string().uuid() });

/**
 * DROP a course: delete the signed-in user's enrollment row(s) for `courseId`.
 * RLS scopes the delete to the user's own rows, so a malicious courseId can only
 * ever affect that user's own enrollments. Confirmation is enforced in the UI
 * before this is called. Revalidates the account + academy surfaces.
 */
export async function dropCourse(courseId: string): Promise<DropResult> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: "Enrollment management isn't available right now." };
  }

  const parsed = dropSchema.safeParse({ courseId });
  if (!parsed.success) {
    return { ok: false, error: 'That course could not be identified.' };
  }

  const user = await getCachedUser();
  if (!user) {
    return { ok: false, error: 'Your session has expired. Please sign in again.' };
  }

  const supabase = createClient();
  // Delete the user's OWN enrollment row(s) for this course. The .eq('user_id')
  // is redundant with RLS but makes the intent explicit and defends in depth.
  // .select() returns the deleted rows: RLS rejections surface as ZERO rows
  // with NO error (how this stayed silently broken until the DELETE policy
  // landed), so an empty result must report failure, never 'Course dropped.'
  const { data, error } = await supabase
    .from('enrollments')
    .delete()
    .eq('user_id', user.id)
    .eq('course_id', parsed.data.courseId)
    .select('id');

  if (error) {
    return { ok: false, error: error.message };
  }
  if (!data?.length) {
    return { ok: false, error: 'Nothing was dropped — this course has no enrollment to remove.' };
  }

  revalidatePath('/account');
  revalidatePath('/academy');
  return { ok: true, message: 'Course dropped.' };
}
