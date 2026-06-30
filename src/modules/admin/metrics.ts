import 'server-only';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import type { AnalyticsEvent } from '@/lib/analytics/events';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import {
  PRICES_CAD,
  type ClassLevel,
  type SubscriptionStatus,
  type SubscriptionTier,
} from '@/contracts';
import {
  CLASS_PASS_LEVELS,
  classPassPrice,
  paperPassPrice,
  type ClassPassLevel,
} from '@/modules/payments/pricing';

/**
 * @module modules/admin/metrics
 * Founder dashboard aggregates. Reads ALL learners' owned-data via the
 * service-role admin client (ai_usage has no admin-read RLS policy, so this is
 * required) — the ONLY caller is the /admin route, which hard-gates on
 * role === 'admin' before invoking this. Honest by construction: the north-star
 * pass rate is null ("—") until there is VERIFIED data, never a number we have
 * not earned.
 *
 * Degrades PER METRIC: every query is settled independently (Promise.allSettled),
 * so one failed read zeros only its own tile and flips `errored` — the page shows
 * a "some metrics failed" notice rather than presenting partial zeros as truth.
 */

type Admin = SupabaseClient<Database>;

/** One measurement window for every "last 30 days" figure (consistency). */
const WINDOW_DAYS = 30;
/** Max ai_usage rows summed for the token/cost sample (ordered, so stable). */
const TOKEN_ROW_CAP = 10_000;
/** Max analytics rows scanned per funnel stage when counting distinct learners. */
const FUNNEL_ROW_CAP = 50_000;
/** Max self-reported outcomes listed for one-tap verification. */
const AWAITING_CAP = 50;

/**
 * Subscription statuses that count as a live, paying subscriber — mirrors
 * modules/payments/entitlements.ts ENTITLING_STATUSES (active + grace period).
 */
const ENTITLING_STATUSES = ['trialing', 'active', 'past_due'] as const satisfies readonly SubscriptionStatus[];

/**
 * Published monthly list price (CAD) per RECURRING subscription tier, for MRR.
 * Only `practice` has a fixed monthly list price (PRICES_CAD.PRACTICE_MONTHLY);
 * corporate is seat-based / custom and all_access is not currently sold, so they
 * are counted as subscribers but contribute no list MRR and flip `mrrPartial`.
 */
const MRR_MONTHLY_CAD_BY_TIER: Partial<Record<SubscriptionTier, number>> = {
  practice: PRICES_CAD.PRACTICE_MONTHLY,
};

/**
 * Fallback US$/token used ONLY when ai_usage.cost_usd is null. The app records
 * tokens (not cost) on every turn, so this is the usual path; these are a
 * conservative blended Claude rate and the Anthropic dashboard remains the
 * source of truth — the tile is surfaced as an estimate.
 */
const AI_USD_PER_INPUT_TOKEN = 3 / 1_000_000; // ~US$3 / Mtok input
const AI_USD_PER_OUTPUT_TOKEN = 15 / 1_000_000; // ~US$15 / Mtok output

export interface FunnelStep {
  event: AnalyticsEvent;
  label: string;
  /** Distinct learners (by user_id, else anon_id) who reached this stage. */
  count: number;
}

export interface SubscriberTierCount {
  tier: SubscriptionTier;
  count: number;
}

/** A self-reported exam outcome awaiting founder verification. */
export interface AwaitingVerification {
  id: string;
  classLevel: ClassLevel;
  passed: boolean;
  score: number | null;
  examDate: string | null;
  createdAt: string;
}

export interface FounderMetrics {
  /** False when the service role is unconfigured (keyless dev) — UI shows a setup note. */
  configured: boolean;
  /** True when at least one aggregate read failed and its tile fell back to 0. */
  errored: boolean;
  generatedAt: string;
  learners: { total: number; onboarded: number };
  /** Pre-auth acquisition funnel, in order. Counts are DISTINCT learners per stage. */
  acquisition: FunnelStep[];
  /** True when a funnel stage hit the row cap, so its distinct count is a floor. */
  acquisitionCapped: boolean;
  revenue: { checkoutStarted: number; checkoutSucceeded: number };
  /** Real money: recurring MRR, one-time passes, new paid, and AI spend. */
  money: {
    activeSubscribers: number;
    mrrCad: number;
    /** True when a live tier (corporate/all_access) has no list price in MRR. */
    mrrPartial: boolean;
    subscribersByTier: SubscriberTierCount[];
    activePasses: number;
    newPaid30d: number;
    /** List-price revenue of new one-time passes in the window (estimate). */
    passRevenue30dCad: number;
    /** AI spend in the window — cost_usd when present, else tokens x rate. */
    aiCostUsd30d: number;
    /** True when the AI cost/token sample was capped (figure is a floor). */
    aiCostCapped: boolean;
  };
  northStar: {
    selfReported: number;
    verified: number;
    verifiedPassed: number;
    /** null = "—" (no verified outcomes yet). Honesty moat. */
    passRatePct: number | null;
  };
  /** Content safety pipeline — questions by verification_status, lessons by status. */
  content: {
    questions: { draft: number; aiDrafted: number; humanVerified: number; rejected: number };
    /** lessons have no verification_status column — only content_status. */
    lessons: { published: number; draft: number };
    awaiting: AwaitingVerification[];
  };
  tutor: { turns: number; inputTokens: number; outputTokens: number; tokensCapped: boolean };
  engagement: { lessonsCompleted: number; masteryPassed: number; examsSubmitted: number };
}

const ACQUISITION_STEPS: ReadonlyArray<{ event: AnalyticsEvent; label: string }> = [
  { event: 'funnel_started', label: 'Entered funnel' },
  { event: 'funnel_paper_selected', label: 'Picked a paper' },
  { event: 'funnel_diagnostic_completed', label: 'Finished diagnostic' },
  { event: 'funnel_price_viewed', label: 'Reached pricing' },
  { event: 'funnel_account_created', label: 'Created account' },
];

/** Await a count query, throwing on a DB-level error so allSettled marks it failed. */
async function num(query: PromiseLike<unknown>): Promise<number> {
  const r = (await query) as { count: number | null; error: unknown };
  if (r.error) throw r.error;
  return r.count ?? 0;
}

/** Await a row query, throwing on a DB-level error so allSettled marks it failed. */
async function rows<T>(query: PromiseLike<unknown>): Promise<T[]> {
  const r = (await query) as { data: T[] | null; error: unknown };
  if (r.error) throw r.error;
  return r.data ?? [];
}

/** Total events of a kind (raw event count — used where an event count is correct). */
async function countEvent(admin: Admin, event: AnalyticsEvent): Promise<number> {
  return num(admin.from('analytics_events').select('*', { count: 'exact', head: true }).eq('event', event));
}

/**
 * Distinct learners who reached a funnel stage — dedup by user_id, else anon_id,
 * so repeated events for one person can't push a stage's "conversion" over 100%.
 * Scans up to FUNNEL_ROW_CAP rows; `capped` flags when the count is a floor.
 */
async function distinctActors(
  admin: Admin,
  event: AnalyticsEvent,
): Promise<{ count: number; capped: boolean }> {
  const r = (await admin
    .from('analytics_events')
    .select('user_id, anon_id')
    .eq('event', event)
    .limit(FUNNEL_ROW_CAP)) as {
    data: Array<{ user_id: string | null; anon_id: string | null }> | null;
    error: unknown;
  };
  if (r.error) throw r.error;
  const data = r.data ?? [];
  const ids = new Set<string>();
  for (const row of data) {
    const key = row.user_id ?? row.anon_id;
    if (key) ids.add(key);
  }
  return { count: ids.size, capped: data.length >= FUNNEL_ROW_CAP };
}

/** List-price (CAD) a one-time enrollment represents, via the pricing map. */
function enrollmentPriceCad(paperId: string | null, classLevel: ClassLevel): number {
  // A Paper Pass (paper scoped) vs a whole Class Pass (paper_id null).
  if (paperId) return paperPassPrice(classLevel) ?? 0;
  return (CLASS_PASS_LEVELS as readonly string[]).includes(classLevel)
    ? classPassPrice(classLevel as ClassPassLevel)
    : 0;
}

function emptyMetrics(generatedAt: string, configured: boolean): FounderMetrics {
  return {
    configured,
    errored: false,
    generatedAt,
    learners: { total: 0, onboarded: 0 },
    acquisition: ACQUISITION_STEPS.map((s) => ({ ...s, count: 0 })),
    acquisitionCapped: false,
    revenue: { checkoutStarted: 0, checkoutSucceeded: 0 },
    money: {
      activeSubscribers: 0,
      mrrCad: 0,
      mrrPartial: false,
      subscribersByTier: [],
      activePasses: 0,
      newPaid30d: 0,
      passRevenue30dCad: 0,
      aiCostUsd30d: 0,
      aiCostCapped: false,
    },
    northStar: { selfReported: 0, verified: 0, verifiedPassed: 0, passRatePct: null },
    content: {
      questions: { draft: 0, aiDrafted: 0, humanVerified: 0, rejected: 0 },
      lessons: { published: 0, draft: 0 },
      awaiting: [],
    },
    tutor: { turns: 0, inputTokens: 0, outputTokens: 0, tokensCapped: false },
    engagement: { lessonsCompleted: 0, masteryPassed: 0, examsSubmitted: 0 },
  };
}

type TutorUsageRow = { input_tokens: number; output_tokens: number; cost_usd: number | null };
type SubTierRow = { tier: SubscriptionTier };
type EnrollRevRow = { course_id: string; paper_id: string | null };
type CourseClassRow = { id: string; class_level: ClassLevel };
type AwaitingRow = {
  id: string;
  class_level: ClassLevel;
  passed: boolean;
  score: number | null;
  exam_date: string | null;
  created_at: string;
};

/** Compute the founder dashboard metrics. Never throws — degrades per metric. */
export async function getFounderMetrics(): Promise<FounderMetrics> {
  const generatedAt = new Date().toISOString();
  if (!isAdminConfigured()) return emptyMetrics(generatedAt, false);

  const admin = createAdminClient();
  const since30d = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString();

  let errored = false;
  const take = <T,>(r: PromiseSettledResult<T>, fallback: T): T => {
    if (r.status === 'fulfilled') return r.value;
    errored = true;
    return fallback;
  };

  // Three concurrent batches; every query is settled independently. Arrays are
  // passed inline so Promise.allSettled keeps precise per-index (tuple) types.
  const [core, money, content] = await Promise.all([
    Promise.allSettled([
      num(admin.from('profiles').select('*', { count: 'exact', head: true })),
      num(admin.from('profiles').select('*', { count: 'exact', head: true }).not('onboarded_at', 'is', null)),
      Promise.all(ACQUISITION_STEPS.map((s) => distinctActors(admin, s.event))),
      countEvent(admin, 'checkout_started'),
      countEvent(admin, 'checkout_succeeded'),
      num(admin.from('pass_reports').select('*', { count: 'exact', head: true })),
      num(admin.from('pass_reports').select('*', { count: 'exact', head: true }).eq('verified', true)),
      num(
        admin
          .from('pass_reports')
          .select('*', { count: 'exact', head: true })
          .eq('verified', true)
          .eq('passed', true),
      ),
      num(admin.from('ai_usage').select('*', { count: 'exact', head: true }).gte('created_at', since30d)),
      rows<TutorUsageRow>(
        admin
          .from('ai_usage')
          .select('input_tokens, output_tokens, cost_usd')
          .gte('created_at', since30d)
          // Deterministic sample when capped: newest-first so the figure is stable.
          .order('created_at', { ascending: false })
          .limit(TOKEN_ROW_CAP),
      ),
      countEvent(admin, 'lesson_completed'),
      countEvent(admin, 'mastery_passed'),
      countEvent(admin, 'exam_submitted'),
    ]),
    Promise.allSettled([
      rows<SubTierRow>(admin.from('subscriptions').select('tier').in('status', ENTITLING_STATUSES)),
      num(
        admin
          .from('enrollments')
          .select('*', { count: 'exact', head: true })
          .eq('active', true)
          .eq('source', 'level_pass'),
      ),
      rows<EnrollRevRow>(
        admin
          .from('enrollments')
          .select('course_id, paper_id')
          .eq('source', 'level_pass')
          .gte('created_at', since30d),
      ),
      rows<CourseClassRow>(admin.from('courses').select('id, class_level')),
      num(
        admin
          .from('subscriptions')
          .select('*', { count: 'exact', head: true })
          .in('status', ENTITLING_STATUSES)
          .gte('created_at', since30d),
      ),
    ]),
    Promise.allSettled([
      num(admin.from('questions').select('*', { count: 'exact', head: true }).eq('verification_status', 'draft')),
      num(admin.from('questions').select('*', { count: 'exact', head: true }).eq('verification_status', 'ai_drafted')),
      num(
        admin
          .from('questions')
          .select('*', { count: 'exact', head: true })
          .eq('verification_status', 'human_verified'),
      ),
      num(admin.from('questions').select('*', { count: 'exact', head: true }).eq('verification_status', 'rejected')),
      num(admin.from('lessons').select('*', { count: 'exact', head: true }).eq('status', 'published')),
      num(admin.from('lessons').select('*', { count: 'exact', head: true }).eq('status', 'draft')),
      rows<AwaitingRow>(
        admin
          .from('pass_reports')
          .select('id, class_level, passed, score, exam_date, created_at')
          .eq('verified', false)
          .order('created_at', { ascending: false })
          .limit(AWAITING_CAP),
      ),
    ]),
  ]);

  // ---- core ----
  const [
    rLearnersTotal,
    rLearnersOnboarded,
    rAcquisition,
    rCheckoutStarted,
    rCheckoutSucceeded,
    rPassSelf,
    rPassVerified,
    rPassVerifiedPassed,
    rTutorTurns,
    rTutorRows,
    rLessonsCompleted,
    rMasteryPassed,
    rExamsSubmitted,
  ] = core;

  const acquisition = take(
    rAcquisition,
    ACQUISITION_STEPS.map(() => ({ count: 0, capped: false })),
  );
  const tutorRows = take(rTutorRows, [] as TutorUsageRow[]);
  const inputTokens = tutorRows.reduce((s, r) => s + (r.input_tokens ?? 0), 0);
  const outputTokens = tutorRows.reduce((s, r) => s + (r.output_tokens ?? 0), 0);
  const aiCostUsd30d = tutorRows.reduce(
    (s, r) =>
      s +
      (r.cost_usd ??
        (r.input_tokens ?? 0) * AI_USD_PER_INPUT_TOKEN + (r.output_tokens ?? 0) * AI_USD_PER_OUTPUT_TOKEN),
    0,
  );
  const tokensCapped = tutorRows.length >= TOKEN_ROW_CAP;

  const verified = take(rPassVerified, 0);
  const verifiedPassed = take(rPassVerifiedPassed, 0);

  // ---- money ----
  const [rActiveSubs, rActivePasses, rNewEnroll, rCourses, rNewSubs] = money;
  const activeSubs = take(rActiveSubs, [] as SubTierRow[]);
  const newEnroll = take(rNewEnroll, [] as EnrollRevRow[]);
  const courses = take(rCourses, [] as CourseClassRow[]);
  const newSubs30d = take(rNewSubs, 0);

  const subTierCounts = new Map<SubscriptionTier, number>();
  for (const s of activeSubs) subTierCounts.set(s.tier, (subTierCounts.get(s.tier) ?? 0) + 1);
  const subscribersByTier: SubscriberTierCount[] = Array.from(subTierCounts.entries()).map(
    ([tier, count]) => ({ tier, count }),
  );
  const mrrCad = activeSubs.reduce((sum, s) => sum + (MRR_MONTHLY_CAD_BY_TIER[s.tier] ?? 0), 0);
  const mrrPartial = activeSubs.some((s) => MRR_MONTHLY_CAD_BY_TIER[s.tier] === undefined);

  const classByCourse = new Map(courses.map((c) => [c.id, c.class_level] as const));
  const passRevenue30dCad = newEnroll.reduce((sum, e) => {
    const cl = classByCourse.get(e.course_id);
    return cl ? sum + enrollmentPriceCad(e.paper_id, cl) : sum;
  }, 0);

  // ---- content ----
  const [rQDraft, rQAi, rQVerified, rQRejected, rLessonsPub, rLessonsDraft, rAwaiting] = content;
  const awaiting = take(rAwaiting, [] as AwaitingRow[]).map(
    (a): AwaitingVerification => ({
      id: a.id,
      classLevel: a.class_level,
      passed: a.passed,
      score: a.score,
      examDate: a.exam_date,
      createdAt: a.created_at,
    }),
  );

  return {
    configured: true,
    errored,
    generatedAt,
    learners: { total: take(rLearnersTotal, 0), onboarded: take(rLearnersOnboarded, 0) },
    acquisition: ACQUISITION_STEPS.map((s, i) => ({ ...s, count: acquisition[i]?.count ?? 0 })),
    acquisitionCapped: acquisition.some((a) => a.capped),
    revenue: {
      checkoutStarted: take(rCheckoutStarted, 0),
      checkoutSucceeded: take(rCheckoutSucceeded, 0),
    },
    money: {
      activeSubscribers: activeSubs.length,
      mrrCad,
      mrrPartial,
      subscribersByTier,
      activePasses: take(rActivePasses, 0),
      newPaid30d: newEnroll.length + newSubs30d,
      passRevenue30dCad,
      aiCostUsd30d,
      aiCostCapped: tokensCapped,
    },
    northStar: {
      selfReported: take(rPassSelf, 0),
      verified,
      verifiedPassed,
      passRatePct: verified > 0 ? Math.round((verifiedPassed / verified) * 100) : null,
    },
    content: {
      questions: {
        draft: take(rQDraft, 0),
        aiDrafted: take(rQAi, 0),
        humanVerified: take(rQVerified, 0),
        rejected: take(rQRejected, 0),
      },
      lessons: { published: take(rLessonsPub, 0), draft: take(rLessonsDraft, 0) },
      awaiting,
    },
    tutor: {
      turns: take(rTutorTurns, 0),
      inputTokens,
      outputTokens,
      tokensCapped,
    },
    engagement: {
      lessonsCompleted: take(rLessonsCompleted, 0),
      masteryPassed: take(rMasteryPassed, 0),
      examsSubmitted: take(rExamsSubmitted, 0),
    },
  };
}
