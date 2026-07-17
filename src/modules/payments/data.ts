import 'server-only';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import type { EntitlementSet } from '@/contracts';
import { DbError, selectRowsStrict } from '@/modules/auth/db';
import { reportServerError } from '@/lib/monitoring/report';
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
 *
 * FAILURE CONTRACT (audit: entitlement unknown-state): "the query FAILED" is
 * NOT "no rows". The reads are strict (modules/auth/db throws DbError), and
 * loadEntitlementState surfaces a failure as a distinct 'unknown' state — so a
 * transient blip can never resolve a paying learner to the free tier. Any
 * consumer that DENIES access (402 / paywall) must gate through
 * loadEntitlementState or the *Gate helpers in ./access and treat 'unknown' as
 * "retry" (503), never "free". The tolerant loadEntitlementSet wrapper
 * (unknown -> free, reported) remains ONLY for display surfaces (nav chrome,
 * plan badges) — mirroring the tolerant-vs-strict read split in modules/auth/db.
 */

type DbSubscription = Database['public']['Tables']['subscriptions']['Row'];
type DbEnrollment = Database['public']['Tables']['enrollments']['Row'];

const SIGNED_OUT_USER_ID = '00000000-0000-0000-0000-000000000000';

export type EntitlementState =
  | { status: 'ok'; set: EntitlementSet }
  /** The entitlement rows could not be READ (infrastructure failure) — the
   *  user's real tier is unknowable right now. Not the same as free. */
  | { status: 'unknown'; userId: string };

/**
 * Load the current user's entitlements, distinguishing "genuinely none" (ok +
 * free set) from "could not read" ('unknown', already reported). Signed-out is
 * a genuine free set. The caller decides how to gate.
 */
export async function loadEntitlementState(): Promise<EntitlementState> {
  const user = await getCachedUser();
  if (!user) return { status: 'ok', set: emptyEntitlementSet(SIGNED_OUT_USER_ID) };
  const supabase = createClient();

  // Whole-row strict reads: modules/auth/db isolates the postgrest-js 2.108
  // filtered-query `never` mis-inference (we re-apply the generated Row types;
  // the runtime payload IS the full row) and THROWS DbError on failure instead
  // of letting it masquerade as an empty result.
  let subRows: DbSubscription[];
  let enrollRows: DbEnrollment[];
  try {
    [subRows, enrollRows] = await Promise.all([
      selectRowsStrict(supabase, 'subscriptions', { eq: { column: 'user_id', value: user.id } }),
      selectRowsStrict(supabase, 'enrollments', { eq: { column: 'user_id', value: user.id } }),
    ]);
  } catch (e) {
    if (e instanceof DbError) {
      reportServerError(e, { boundary: 'payments/data', stage: 'entitlement-read' });
      return { status: 'unknown', userId: user.id };
    }
    throw e;
  }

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

  return {
    status: 'ok',
    set: buildEntitlementSet({ userId: user.id, subscriptions, enrollments }),
  };
}

/**
 * Load the current user's EntitlementSet. Returns the empty (free) set when the
 * user is signed out. TOLERANT: an 'unknown' state (read failure, already
 * reported by loadEntitlementState) degrades to the free set so display
 * surfaces still render — a consumer that DENIES access must use
 * loadEntitlementState (or the *Gate helpers in ./access) instead.
 */
export async function loadEntitlementSet(): Promise<EntitlementSet> {
  const state = await loadEntitlementState();
  return state.status === 'ok' ? state.set : emptyEntitlementSet(state.userId);
}
