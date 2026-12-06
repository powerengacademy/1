'use server';

import { revalidatePath } from 'next/cache';
import { PAPER_CODES, PAPER_META, type PaperCode } from '@/contracts';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { reportServerError } from '@/lib/monitoring/report';
import { getPublishedCourseByClass } from '@/modules/catalog';
import { applyPracticePaperSwitch } from './fulfillment';

export interface SwitchPaperResult {
  ok: boolean;
  error?: string;
}

/** A switch is free but deliberate: a few per day covers mistakes without letting one
 *  subscription quietly cover two papers at once by flipping back and forth. */
const SWITCHES_PER_DAY = 3;

/**
 * Move the learner's Question Bank subscription to a different paper, free (was a $49
 * Stripe charge). The subscription itself is untouched; only its server-owned paper
 * scope (subscriptions.course_id/paper_id, which RLS reads) and the learner's focus move.
 * Progress on the old paper is kept and comes back if they switch back.
 */
export async function switchPracticePaper(paperCode: PaperCode): Promise<SwitchPaperResult> {
  if (!(PAPER_CODES as readonly string[]).includes(paperCode)) {
    return { ok: false, error: 'Unknown paper.' };
  }
  const user = await getCachedUser();
  if (!user) return { ok: false, error: 'Please sign in to switch papers.' };

  const supabase = createClient();
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('id, paper_id')
    .eq('user_id', user.id)
    .eq('tier', 'practice')
    .in('status', ['active', 'trialing', 'past_due'])
    .limit(1)
    .maybeSingle();
  if (!sub) return { ok: false, error: 'You need an active Question Bank subscription to switch papers.' };

  const cls = PAPER_META[paperCode]?.classLevel;
  const course = cls ? await getPublishedCourseByClass(cls) : null;
  if (!course) return { ok: false, error: 'That paper is not available yet.' };
  const { data: paperRow } = await supabase
    .from('papers')
    .select('id')
    .eq('course_id', course.id)
    .eq('code', paperCode)
    .maybeSingle();
  const paperId = (paperRow as { id: string } | null)?.id;
  if (!paperId) return { ok: false, error: 'We could not match that paper. Please try again.' };
  if ((sub as { paper_id: string | null }).paper_id === paperId) return { ok: true };

  const limit = await checkRateLimit(`practice-switch:${user.id}`, SWITCHES_PER_DAY, 86_400);
  if (!limit.allowed) {
    return { ok: false, error: 'You have switched papers a few times today. Try again tomorrow.' };
  }

  try {
    await applyPracticePaperSwitch({ userId: user.id, courseId: course.id, paperId });
  } catch (err) {
    reportServerError(err, { boundary: 'payments/switchPracticePaper' });
    return { ok: false, error: 'Could not switch papers right now. Please try again.' };
  }
  revalidatePath('/practice');
  revalidatePath('/learn');
  revalidatePath('/exam');
  revalidatePath('/bank', 'layout');
  return { ok: true };
}
