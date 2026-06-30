import type { ContentStatus, VerificationStatus } from '@/contracts';

/**
 * @module modules/learning/content-gate
 * The single safety gate for what content is SERVABLE to a learner (CLAUDE.md
 * §4.4, §13). Safe by default: only human-verified, published content is served.
 * The founder can flip ALLOW_DRAFT_CONTENT=true to walk the full flow on draft
 * content during build-out — but it is OFF unless explicitly set, so real
 * learners never receive unverified safety-critical content.
 *
 * Pure: the env is passed in (defaulting to process.env) so it is unit-testable.
 */
export interface ContentGate {
  /** When true, draft/unverified content counts as servable (founder/dev only). */
  includeDraft: boolean;
}

export function resolveContentGate(
  env: Record<string, string | undefined> = process.env,
): ContentGate {
  // Structural safety (CLAUDE.md §13): on a REAL production deployment, draft /
  // unverified content is never servable — the ALLOW_DRAFT_CONTENT flag is
  // ignored, and (because contentClient() keys off includeDraft) the
  // service-role content path is disabled too. So no config slip can ever serve
  // unverified safety content to real students. Founder-preview (local next
  // dev/start, or Vercel preview deploys) still honors the flag.
  // A real production deployment forces draft OFF regardless of ALLOW_DRAFT_CONTENT: Vercel
  // production, OR any host running NODE_ENV=production that is not an explicit Vercel
  // PREVIEW deploy — so a NON-Vercel prod can't collapse the content RLS via a config slip
  // (the original guard keyed only on VERCEL_ENV). Founder-preview still honors the flag in
  // `npm run dev` (NODE_ENV=development) and on Vercel preview deploys.
  const isVercelPreview = env.VERCEL_ENV === 'preview';
  const isProductionDeploy =
    env.VERCEL_ENV === 'production' || (env.NODE_ENV === 'production' && !isVercelPreview);
  return { includeDraft: !isProductionDeploy && env.ALLOW_DRAFT_CONTENT === 'true' };
}

export interface ServableFilter {
  verificationStatuses: VerificationStatus[];
  statuses: ContentStatus[];
}

/** The verification/status values that are servable under the gate. */
export function servableQuestionFilter(gate: ContentGate): ServableFilter {
  if (gate.includeDraft) {
    return {
      verificationStatuses: ['draft', 'ai_drafted', 'human_verified'],
      statuses: ['draft', 'published'],
    };
  }
  return { verificationStatuses: ['human_verified'], statuses: ['published'] };
}

/** Lessons carry no verification flag — gate them on content status only. */
export function servableLessonStatuses(gate: ContentGate): ContentStatus[] {
  return gate.includeDraft ? ['draft', 'published'] : ['published'];
}
