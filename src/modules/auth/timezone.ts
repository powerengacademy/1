/**
 * @module modules/auth/timezone
 * The ONE server-side read for a learner's stored IANA timezone. Takes any
 * authed structural client (like modules/auth/db) so it works from server
 * actions, route handlers, and offline unit tests — no 'server-only'.
 *
 * TOLERANT by design: a failed read resolves to null (-> UTC via
 * resolveUserTimeZone), because a timezone hiccup must never block saving an
 * answer or reading the review queue — UTC is the safe pre-timezone behavior.
 */

type StructuralClient = { from: (table: string) => unknown };

/** Load the user's stored timezone (null when unset or unreadable). */
export async function loadUserTimeZone(
  supabase: StructuralClient,
  userId: string,
): Promise<string | null> {
  try {
    const client = supabase as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          eq: (c: string, v: string) => {
            maybeSingle: () => PromiseLike<{
              data: { timezone?: string | null } | null;
              error: unknown;
            }>;
          };
        };
      };
    };
    const { data, error } = await client
      .from('profiles')
      .select('timezone')
      .eq('id', userId)
      .maybeSingle();
    if (error) return null;
    return data?.timezone ?? null;
  } catch {
    return null;
  }
}
