import 'server-only';
import { resolveContentGate } from '@/modules/learning/content-gate';
import { createAdminClient } from './admin';
import { createClient } from './server';

/**
 * Client for reading CONTENT (questions / lessons / topics).
 *
 * The content RLS hides draft rows from non-staff. In founder-preview
 * (ALLOW_DRAFT_CONTENT on), content reads go through the service role so the
 * not-yet-verified bank is visible to the founder/dev while it's being built;
 * in production the flag is off and this returns the RLS-enforced anon client,
 * which only ever exposes human_verified + published rows the user has access to.
 *
 * NEVER use this for user-scoped data (mastery, srs_cards, attempts, profiles,
 * exam_attempts) — those must stay on createClient() so RLS scopes them to the
 * signed-in user. This is for content tables only.
 */
export function contentClient(): ReturnType<typeof createClient> {
  return resolveContentGate().includeDraft
    ? (createAdminClient() as unknown as ReturnType<typeof createClient>)
    : createClient();
}
