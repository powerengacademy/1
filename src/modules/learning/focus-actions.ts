'use server';

import { revalidatePath } from 'next/cache';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { getProfile } from '@/modules/auth';
import { reportServerError } from '@/lib/monitoring/report';
import { PRICES_CAD } from '@/contracts';

export interface SetFocusResult {
  ok: boolean;
  error?: string;
}

/**
 * Set or clear the learner's focused paper (Wave 2 #6). Free and non-destructive:
 * every paper's progress (mastery, SRS, attempts) is keyed to its own
 * objectives/questions and is left untouched, so switching focus never affects
 * another paper. Validates the paper is in the learner's own class before storing
 * it, so focus can't point at a foreign paper; content access stays RLS-governed
 * regardless of focus. paperId === null clears focus (= the whole class).
 */
export async function setFocusedPaper(paperId: string | null): Promise<SetFocusResult> {
  const user = await getCachedUser();
  if (!user) return { ok: false, error: 'Please sign in to change your focus.' };
  const supabase = createClient();

  if (paperId) {
    const profile = await getProfile();
    const [{ data: course }, { data: paper }] = await Promise.all([
      supabase
        .from('courses')
        .select('id')
        .eq('class_level', profile?.targetClass ?? '4th')
        .eq('status', 'published')
        .maybeSingle(),
      supabase.from('papers').select('course_id').eq('id', paperId).maybeSingle(),
    ]);
    const courseId = (course as { id: string } | null)?.id;
    const paperCourseId = (paper as { course_id: string } | null)?.course_id;
    if (!courseId || !paperCourseId || paperCourseId !== courseId) {
      return { ok: false, error: 'That paper is not in your current class.' };
    }
    // A PRACTICE subscriber is BOUND to the paper they bought ($49 to switch). Their focus
    // may never point at another paper, or they would see a paywalled shell. (Free + Pass
    // learners can focus freely — access is governed elsewhere.)
    const { data: practiceSub } = await supabase
      .from('subscriptions')
      .select('paper_id')
      .eq('user_id', user.id)
      .eq('tier', 'practice')
      .in('status', ['active', 'trialing', 'past_due'])
      .not('paper_id', 'is', null)
      .maybeSingle();
    const boundPaper = (practiceSub as { paper_id: string } | null)?.paper_id ?? null;
    if (boundPaper && boundPaper !== paperId) {
      return {
        ok: false,
        error: `Your Practice subscription covers one paper. Switch papers ($${PRICES_CAD.PRACTICE_PAPER_SWITCH}) from your account to change it.`,
      };
    }
  }

  const { error } = await supabase.from('profiles').update({ target_paper: paperId }).eq('id', user.id);
  if (error) {
    reportServerError(error, { boundary: 'learning/setFocusedPaper' });
    return { ok: false, error: 'Could not update your focus right now. Please try again.' };
  }

  // Refresh the surfaces that scope to focus.
  revalidatePath('/learn');
  revalidatePath('/dashboard');
  revalidatePath('/account');
  return { ok: true };
}
