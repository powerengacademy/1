import 'server-only';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';

/**
 * The learner's persisted average mastery (0-100), or null when there's nothing
 * to hydrate (signed out / unconfigured / no rows). Used to start the practice
 * gauge at the student's real mastery instead of resetting it every session.
 */
export async function loadAverageMastery(): Promise<number | null> {
  if (!isSupabaseConfigured) return null;
  const user = await getCachedUser();
  if (!user) return null;
  try {
    const supabase = createClient();
    const { data } = await supabase.from('mastery').select('score').eq('user_id', user.id);
    const rows = (data ?? []) as { score: number }[];
    if (rows.length === 0) return null;
    return Math.round(rows.reduce((s, r) => s + r.score, 0) / rows.length);
  } catch {
    return null;
  }
}

/**
 * The learner's persisted PER-TOPIC mastery as a topicId -> score (0-100) map, so the
 * practice gauge can show the real per-topic value (not a cross-topic running blend)
 * and match what the server stores. Empty when signed out / unconfigured / no rows.
 */
export async function loadMasteryByTopic(): Promise<Record<string, number>> {
  if (!isSupabaseConfigured) return {};
  const user = await getCachedUser();
  if (!user) return {};
  try {
    const supabase = createClient();
    const { data } = await supabase
      .from('mastery')
      .select('topic_id, score')
      .eq('user_id', user.id);
    const rows = (data ?? []) as { topic_id: string; score: number }[];
    const map: Record<string, number> = {};
    for (const r of rows) map[r.topic_id] = Math.round(r.score);
    return map;
  } catch {
    return {};
  }
}
