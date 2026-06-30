/**
 * @module modules/payments/entitlements
 * Builds the canonical EntitlementSet from raw DB rows. PURE mapping (snake_case
 * row -> camelCase domain, CLAUDE.md "Data access" boundary) so it is testable
 * without a database. The data-fetching wrapper lives in data.ts.
 */
import type { EntitlementSet, Entitlement } from '@/contracts';
import type { SubscriptionStatus, SubscriptionTier } from '@/contracts';

/** Minimal shape of an enrollments row needed to build an Entitlement. */
export interface EnrollmentRow {
  course_id: string;
  /** null = whole-class grant; set = a Paper Pass scoped to that paper. */
  paper_id: string | null;
  source: Entitlement['source'];
  active: boolean;
  expires_at: string | null;
  pass_guarantee_until: string | null;
}

/** Minimal shape of a subscriptions row needed to derive tier + all-access. */
export interface SubscriptionRow {
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  current_period_end: string | null;
  /** The course + paper a PRACTICE subscription is scoped to (0029). Null on legacy or
   *  non-practice rows. */
  course_id?: string | null;
  paper_id?: string | null;
}

/** Subscription statuses that count as "currently entitling" the user. */
const ENTITLING_STATUSES: ReadonlySet<SubscriptionStatus> = new Set<SubscriptionStatus>([
  'trialing',
  'active',
  'past_due', // grace period — keep access until Stripe cancels.
]);

/** Whether a subscription row currently grants its tier. */
export function subscriptionIsEntitling(sub: SubscriptionRow): boolean {
  return ENTITLING_STATUSES.has(sub.status);
}

/**
 * Picks the effective tier from a user's subscription rows. A user may have rows
 * from past plans; the effective tier is the highest-ranked currently-entitling
 * one, defaulting to 'free'.
 */
const TIER_RANK: Record<SubscriptionTier, number> = {
  free: 0,
  practice: 1,
  level_pass: 2,
  all_access: 3,
  corporate: 4,
};

export function effectiveTier(subs: readonly SubscriptionRow[]): SubscriptionTier {
  let best: SubscriptionTier = 'free';
  for (const sub of subs) {
    if (subscriptionIsEntitling(sub) && TIER_RANK[sub.tier] > TIER_RANK[best]) {
      best = sub.tier;
    }
  }
  return best;
}

export interface BuildEntitlementSetInput {
  userId: string;
  subscriptions: readonly SubscriptionRow[];
  enrollments: readonly EnrollmentRow[];
}

/** Assemble the EntitlementSet the AccessResolver consumes. */
export function buildEntitlementSet(input: BuildEntitlementSetInput): EntitlementSet {
  const tier = effectiveTier(input.subscriptions);
  const allAccess = tier === 'all_access' || tier === 'corporate';
  const entitlements: Entitlement[] = input.enrollments.map((e) => ({
    courseId: e.course_id,
    paperId: e.paper_id,
    source: e.source,
    active: e.active,
    expiresAt: e.expires_at,
    passGuaranteeUntil: e.pass_guarantee_until,
  }));
  // The paper a live PRACTICE subscription is bound to (server-owned, 0029). Legacy rows
  // without a course_id resolve to null (whole-course fallback in the resolver).
  const practiceSub = input.subscriptions.find(
    (s) => s.tier === 'practice' && subscriptionIsEntitling(s) && s.course_id,
  );
  const practiceScope =
    tier === 'practice' && practiceSub?.course_id
      ? { courseId: practiceSub.course_id, paperId: practiceSub.paper_id ?? null }
      : null;
  return { userId: input.userId, tier, allAccess, entitlements, practiceScope };
}

/** The zero-entitlement set for a signed-out or brand-new user. */
export function emptyEntitlementSet(userId: string): EntitlementSet {
  return { userId, tier: 'free', allAccess: false, entitlements: [], practiceScope: null };
}
