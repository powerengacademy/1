import 'server-only';

import { getCachedUser, createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { loadAnyAccess } from '@/modules/payments/access';
import { TUTOR_FAIR_USE } from '@/contracts';
import type { TutorTier } from './cap';

/**
 * Read-only daily-quota loader — seeds the Chief's band meter on first paint
 * (the route's quota SSE event only arrives after the first send). DISPLAY
 * ONLY: api/tutor/route.ts remains the sole enforcement authority; this never
 * records a turn and never throws (any failure → null → the meter renders its
 * ghost "calibrates on your first message" state).
 *
 * Semantics: `used` = turns consumed BEFORE the next send; the route's quota
 * event reports used INCLUDING the in-flight turn — both mean "consumed so
 * far", so remaining = cap - used stays monotonic across the handoff.
 * Mirrors the route's readTier + countUsedToday exactly (same table, statuses,
 * ordering, UTC-midnight window) — the route is the source of truth.
 */
export interface TutorQuota {
  used: number;
  cap: number;
}

export async function loadTutorQuota(): Promise<TutorQuota | null> {
  if (!isSupabaseConfigured) return null;
  const user = await getCachedUser();
  if (!user) return null;

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('subscriptions')
      .select('tier')
      .eq('user_id', user.id)
      .in('status', ['active', 'trialing', 'past_due'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return null;

    let tier = ((data as { tier?: string } | null)?.tier ?? 'free') as TutorTier | 'free';
    if (tier === 'free' && (await loadAnyAccess())) tier = 'level_pass' as TutorTier;

    const cap = (TUTOR_FAIR_USE[tier as TutorTier] ?? TUTOR_FAIR_USE.free).dailyMessages as number;
    if (cap === 0) return null;

    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);
    const { count, error: usageError } = await supabase
      .from('ai_usage')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', todayStart.toISOString());
    if (usageError) return null;

    return { used: count ?? 0, cap };
  } catch {
    return null;
  }
}
