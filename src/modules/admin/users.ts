import 'server-only';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';

/**
 * @module modules/admin/users
 * Per-user admin views: a searchable user list and a full per-user detail (identity,
 * onboarding, plan/entitlements, progress, and the analytics_events activity log). Reads
 * ALL learners' data via the service-role admin client — the ONLY callers are the
 * /admin/users routes, which hard-gate on role === 'admin'.
 */

export interface AdminUserSummary {
  id: string;
  email: string;
  name: string | null;
  role: string;
  targetClass: string | null;
  plan: string; // human-readable plan label
  onboarded: boolean;
  createdAt: string;
}

export interface AdminActivityEvent {
  event: string;
  path: string | null;
  props: Record<string, unknown>;
  at: string;
}

export interface AdminEnrollment {
  paperCode: string | null;
  whole: boolean;
  source: string;
  active: boolean;
  expiresAt: string | null;
}

export interface AdminUserDetail {
  id: string;
  email: string;
  emailConfirmed: boolean;
  /** An active complimentary All-Access grant (a subscriptions row with no Stripe id). */
  hasComp: boolean;
  name: string | null;
  role: string;
  createdAt: string;
  targetClass: string | null;
  targetPaperCode: string | null;
  examDate: string | null;
  onboardedAt: string | null;
  firstLessonBegun: boolean;
  subscription: { tier: string; status: string; paperCode: string | null } | null;
  enrollments: AdminEnrollment[];
  progress: { objectivesPracticed: number; avgMastery: number | null };
  activity: AdminActivityEvent[];
}

/** Build a one-line plan label from a tier + enrollments. */
function planLabel(tier: string | null, hasEnrollment: boolean): string {
  if (tier === 'all_access') return 'All-Access';
  if (tier === 'corporate') return 'Corporate';
  if (tier === 'practice') return 'Practice sub';
  if (tier === 'level_pass' || hasEnrollment) return 'Pass';
  return 'Free';
}

/** Resolve email addresses for a set of user ids via the GoTrue admin API. */
async function emailsById(
  admin: ReturnType<typeof createAdminClient>,
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (let page = 1; page <= 25; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data?.users?.length) break;
    for (const u of data.users) map.set(u.id, u.email ?? '');
    if (data.users.length < 200) break;
  }
  return map;
}

/** The user list (most recent first), optionally filtered by an email/name query. */
export async function loadAdminUserList(query = '', limit = 200): Promise<AdminUserSummary[]> {
  if (!isAdminConfigured()) return [];
  const admin = createAdminClient();

  const { data: profiles } = await admin
    .from('profiles')
    .select('id, first_name, role, target_class, onboarded_at, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  const rows = (profiles ?? []) as Array<{
    id: string;
    first_name: string | null;
    role: string;
    target_class: string | null;
    onboarded_at: string | null;
    created_at: string;
  }>;
  const ids = rows.map((r) => r.id);

  const [emails, subsRes, enrollRes] = await Promise.all([
    emailsById(admin),
    admin.from('subscriptions').select('user_id, tier, status').in('user_id', ids),
    admin.from('enrollments').select('user_id, active').in('user_id', ids),
  ]);
  const tierByUser = new Map<string, string>();
  for (const s of (subsRes.data ?? []) as Array<{ user_id: string; tier: string; status: string }>) {
    if (['active', 'trialing', 'past_due'].includes(s.status)) tierByUser.set(s.user_id, s.tier);
  }
  const enrolledUsers = new Set(
    ((enrollRes.data ?? []) as Array<{ user_id: string; active: boolean }>)
      .filter((e) => e.active)
      .map((e) => e.user_id),
  );

  let list: AdminUserSummary[] = rows.map((r) => ({
    id: r.id,
    email: emails.get(r.id) ?? '',
    name: r.first_name,
    role: r.role,
    targetClass: r.target_class,
    plan: planLabel(tierByUser.get(r.id) ?? null, enrolledUsers.has(r.id)),
    onboarded: Boolean(r.onboarded_at),
    createdAt: r.created_at,
  }));

  const q = query.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (u) => u.email.toLowerCase().includes(q) || (u.name ?? '').toLowerCase().includes(q),
    );
  }
  return list;
}

/** Full per-user detail + the analytics activity log. */
export async function loadAdminUserDetail(userId: string): Promise<AdminUserDetail | null> {
  if (!isAdminConfigured()) return null;
  const admin = createAdminClient();

  const { data: p } = await admin
    .from('profiles')
    .select(
      'id, first_name, role, target_class, target_paper, exam_date, onboarded_at, first_lesson_begun, created_at',
    )
    .eq('id', userId)
    .maybeSingle();
  if (!p) return null;
  const profile = p as {
    id: string;
    first_name: string | null;
    role: string;
    target_class: string | null;
    target_paper: string | null;
    exam_date: string | null;
    onboarded_at: string | null;
    first_lesson_begun: boolean | null;
    created_at: string;
  };

  const [userRes, subRes, enrollRes, masteryRes, activityRes] = await Promise.all([
    admin.auth.admin.getUserById(userId),
    admin
      .from('subscriptions')
      .select('tier, status, paper_id, course_id, stripe_subscription_id')
      .eq('user_id', userId)
      .in('status', ['active', 'trialing', 'past_due'])
      .limit(5),
    admin
      .from('enrollments')
      .select('paper_id, source, active, expires_at')
      .eq('user_id', userId),
    admin.from('mastery').select('score').eq('user_id', userId),
    admin
      .from('analytics_events')
      .select('event, path, props, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(150),
  ]);

  // Resolve any paper ids -> codes for readability. A user can hold several
  // live rows (e.g. a paid Practice sub + a comp) — show the first, and flag
  // any comp (null Stripe id) separately for the actions panel.
  const paperIds = new Set<string>();
  if (profile.target_paper) paperIds.add(profile.target_paper);
  const subRows = (subRes.data ?? []) as Array<{
    tier: string;
    status: string;
    paper_id: string | null;
    stripe_subscription_id: string | null;
  }>;
  const subRow = subRows[0] ?? null;
  const hasComp = subRows.some(
    (s) => s.stripe_subscription_id === null && s.tier === 'all_access',
  );
  if (subRow?.paper_id) paperIds.add(subRow.paper_id);
  const enrollRows = (enrollRes.data ?? []) as Array<{
    paper_id: string | null;
    source: string;
    active: boolean;
    expires_at: string | null;
  }>;
  for (const e of enrollRows) if (e.paper_id) paperIds.add(e.paper_id);
  const codeByPaper = new Map<string, string>();
  if (paperIds.size) {
    const { data: papers } = await admin
      .from('papers')
      .select('id, code')
      .in('id', [...paperIds]);
    for (const pp of (papers ?? []) as Array<{ id: string; code: string }>)
      codeByPaper.set(pp.id, pp.code);
  }

  const masteryRows = (masteryRes.data ?? []) as Array<{ score: number }>;
  const avgMastery = masteryRows.length
    ? Math.round(masteryRows.reduce((a, m) => a + m.score, 0) / masteryRows.length)
    : null;

  return {
    id: profile.id,
    email: userRes.data?.user?.email ?? '',
    emailConfirmed: Boolean(userRes.data?.user?.email_confirmed_at),
    hasComp,
    name: profile.first_name,
    role: profile.role,
    createdAt: profile.created_at,
    targetClass: profile.target_class,
    targetPaperCode: profile.target_paper ? (codeByPaper.get(profile.target_paper) ?? null) : null,
    examDate: profile.exam_date,
    onboardedAt: profile.onboarded_at,
    firstLessonBegun: Boolean(profile.first_lesson_begun),
    subscription: subRow
      ? {
          tier: subRow.tier,
          status: subRow.status,
          paperCode: subRow.paper_id ? (codeByPaper.get(subRow.paper_id) ?? null) : null,
        }
      : null,
    enrollments: enrollRows.map((e) => ({
      paperCode: e.paper_id ? (codeByPaper.get(e.paper_id) ?? null) : null,
      whole: e.paper_id === null,
      source: e.source,
      active: e.active,
      expiresAt: e.expires_at,
    })),
    progress: { objectivesPracticed: masteryRows.length, avgMastery },
    activity: ((activityRes.data ?? []) as Array<{
      event: string;
      path: string | null;
      props: Record<string, unknown>;
      created_at: string;
    }>).map((a) => ({ event: a.event, path: a.path, props: a.props ?? {}, at: a.created_at })),
  };
}
