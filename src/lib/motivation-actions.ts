'use server';

import { createClient, getCachedUser } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';

/** Set first_lesson_begun = true on the user's profile (idempotent). */
export async function markFirstLessonBegun(): Promise<void> {
  if (!isSupabaseConfigured) return;
  const user = await getCachedUser();
  if (!user) return;
  try {
    const supabase = createClient();
    await supabase
      .from('profiles')
      .update({ first_lesson_begun: true })
      .eq('id', user.id);
  } catch { /* non-critical */ }
}

/** Record a shown motivator moment (read-append-update, low-stakes). */
export async function recordMotivatorMomentShown(momentType: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  const user = await getCachedUser();
  if (!user) return;
  try {
    const supabase = createClient();
    const { data } = await supabase
      .from('profiles')
      .select('motivator_moments_shown')
      .eq('id', user.id)
      .maybeSingle();
    const current: string[] = Array.isArray(data?.motivator_moments_shown)
      ? (data.motivator_moments_shown as string[])
      : [];
    if (!current.includes(momentType)) {
      await supabase
        .from('profiles')
        .update({ motivator_moments_shown: [...current, momentType] })
        .eq('id', user.id);
    }
  } catch { /* non-critical */ }
}

/** Stamp last_seen_at = now() — called from ReturnGreeting on mount. */
export async function updateLastSeen(): Promise<void> {
  if (!isSupabaseConfigured) return;
  const user = await getCachedUser();
  if (!user) return;
  try {
    const supabase = createClient();
    await supabase
      .from('profiles')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('id', user.id);
  } catch { /* non-critical */ }
}
