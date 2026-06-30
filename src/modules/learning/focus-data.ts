import 'server-only';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { getProfile } from '@/modules/auth';
import type { FocusOptions } from './focus';

/**
 * The papers in the learner's current class (for the focus selector) plus their
 * current focus. Read-only; returns empty when signed out / unconfigured.
 */
export async function getFocusOptions(): Promise<FocusOptions> {
  const user = await getCachedUser();
  if (!user) return { options: [], current: null };

  const profile = await getProfile();
  const current = profile?.targetPaper ?? null;
  const supabase = createClient();

  const { data: course } = await supabase
    .from('courses')
    .select('id')
    .eq('class_level', profile?.targetClass ?? '4th')
    .eq('status', 'published')
    .maybeSingle();
  if (!course) return { options: [], current };

  const { data: papers } = await supabase
    .from('papers')
    .select('id, code, title')
    .eq('course_id', (course as { id: string }).id)
    .order('sort_order');

  const options = ((papers ?? []) as { id: string; code: string; title: string }[]).map((p) => ({
    paperId: p.id,
    code: p.code,
    title: p.title,
  }));
  return { options, current };
}
