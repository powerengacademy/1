import 'server-only';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import type { EntitlementSet } from '@/contracts';
import {
  buildEntitlementSet,
  emptyEntitlementSet,
  type EnrollmentRow,
  type SubscriptionRow,
} from './entitlements';

/**
 * @module modules/payments/data
 * Server-only entitlement reads through the RLS-enforced anon client (a user
 * only ever sees their own subscriptions + enrollments). Handles the empty DB
 * gracefully (no rows -> free tier) so pages render before any content exists.
 */

type DbSubscription = Database['public']['Tables']['subscriptions']['Row'];
type DbEnrollment = Database['public']['Tables']['enrollments']['Row'];

/**
 * Load the current user's EntitlementSet. Returns the empty (free) set when the
 * user is signed out. The caller decides how to gate.
 */
export async function loadEntitlementSet(): Promise<EntitlementSet> {
  const user = await getCachedUser();
  if (!user) return emptyEntitlementSet('00000000-0000-0000-0000-000000000000');
  const supabase = createClient();

  // NOTE: filtered queries currently mis-infer their Row to `never` under
  // @supabase/postgrest-js 2.108 for this generated Database type. We fetch
  // select('*') and re-apply the generated Row types (the runtime payload IS the
  // full row) — type-safe, no `any`, and we narrow to our domain shapes below.
  const [subsRes, enrollRes] = await Promise.all([
    supabase.from('subscriptions').select('*').eq('user_id', user.id),
    supabase.from('enrollments').select('*').eq('user_id', user.id),
  ]);

  const subRows = (subsRes.data ?? []) as DbSubscription[];
  const enrollRows = (enrollRes.data ?? []) as DbEnrollment[];

  const subscriptions: SubscriptionRow[] = subRows.map((s) => ({
    tier: s.tier,
    status: s.status,
    current_period_end: s.current_period_end,
    // course_id/paper_id added in 0029 (the per-paper practice scope); not yet in the
    // generated Row type, so read defensively from the runtime payload.
    course_id: (s as { course_id?: string | null }).course_id ?? null,
    paper_id: (s as { paper_id?: string | null }).paper_id ?? null,
  }));
  const enrollments: EnrollmentRow[] = enrollRows.map((e) => ({
    course_id: e.course_id,
    paper_id: e.paper_id,
    source: e.source,
    active: e.active,
    expires_at: e.expires_at,
    pass_guarantee_until: e.pass_guarantee_until,
  }));

  return buildEntitlementSet({ userId: user.id, subscriptions, enrollments });
}
