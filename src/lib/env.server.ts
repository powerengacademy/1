import 'server-only';
import { z } from 'zod';

/**
 * Server-only secrets. Importing 'server-only' makes a build fail loudly if this
 * is ever pulled into a client bundle. Secrets are optional so the app builds
 * without them; the service that needs one throws a clear error at use time.
 *
 * The tutor model + embedding model are CONFIG, never hardcoded in code
 * (CLAUDE.md §7/§4): pick the current Claude model in Phase 3 via ANTHROPIC_MODEL.
 */
const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_DB_URL: z.string().optional(),

  ANTHROPIC_API_KEY: z.string().optional(),
  // Founder call 2026-07-18 ("the AI needs to be MUCH better"): the Chief runs
  // the current-generation Sonnet. claude-sonnet-5 = near-Opus quality at
  // Sonnet cost; adaptive thinking on by default raises answer quality on
  // exactly the worked-example explanations learners were leaving for.
  ANTHROPIC_MODEL: z.string().default('claude-sonnet-5'),
  // 1024 hard-truncated the Chief mid-worked-example (live report); the tutor
  // service also floors this at 4096 so a stale env can't reintroduce the cut.
  TUTOR_MAX_TOKENS: z.coerce.number().int().positive().default(4096),

  EMBEDDING_PROVIDER: z.enum(['openai', 'voyage']).default('openai'),
  EMBEDDING_MODEL: z.string().default('text-embedding-3-small'),
  OPENAI_API_KEY: z.string().optional(),
  VOYAGE_API_KEY: z.string().optional(),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  /** Internal paper-trail recipient for learner-impacting incidents (e.g. a
   * content edit that repaired a stale lesson position) — never sent to the
   * learner themselves. Unset = no-op, same fail-safe pattern as email. */
  OPS_ALERT_EMAIL: z.string().optional(),
});

export const serverEnv = serverSchema.parse({
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_DB_URL: process.env.SUPABASE_DB_URL,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL,
  TUTOR_MAX_TOKENS: process.env.TUTOR_MAX_TOKENS,
  EMBEDDING_PROVIDER: process.env.EMBEDDING_PROVIDER,
  EMBEDDING_MODEL: process.env.EMBEDDING_MODEL,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  VOYAGE_API_KEY: process.env.VOYAGE_API_KEY,
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  EMAIL_FROM: process.env.EMAIL_FROM,
  OPS_ALERT_EMAIL: process.env.OPS_ALERT_EMAIL,
});

/**
 * P0-2 (audit) — LOUD alarm on a mis-provisioned production runtime.
 *
 * If Supabase is configured (NEXT_PUBLIC_SUPABASE_URL set) but the service-role
 * key is missing, the rate-limit + AI-cost defense would otherwise fail OPEN. The
 * ACTUAL enforcement lives in lib/security/rate-limit.ts, which now FAILS CLOSED
 * (denies) in production when the admin client is unconfigured — so every abuse
 * surface (tutor burst, tutor daily backstop, exam-grade, auth throttle,
 * analytics) is protected even with the key absent. We deliberately do NOT throw
 * here: a hard boot failure would black out the entire site (marketing, SEO, the
 * whole funnel) over a single missing env var, which is a worse outcome than the
 * already-closed abuse gap. Instead we log a loud, greppable alarm so the missing
 * key is obvious in the deployment logs and the wakeup checklist.
 *
 * Scoped: skipped during `next build` (secrets may be absent while compiling) and
 * when Supabase is unconfigured (keyless dev/CI/preview — no real abuse surface).
 */
const isProdRuntime =
  process.env.NODE_ENV === 'production' &&
  process.env.NEXT_PHASE !== 'phase-production-build';
const isSupabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
if (isProdRuntime && isSupabaseConfigured && !serverEnv.SUPABASE_SERVICE_ROLE_KEY) {
  // eslint-disable-next-line no-console
  console.error(
    '[env.server] ALARM: SUPABASE_SERVICE_ROLE_KEY is missing in a configured ' +
      'production runtime. Abuse-protected endpoints are FAILING CLOSED (denying) ' +
      'until it is set. Set SUPABASE_SERVICE_ROLE_KEY in the deployment environment.',
  );
}
