import 'server-only';
import type { createClient } from '@/lib/supabase/server';

/**
 * @module modules/learning/readiness-snapshot (server-only)
 * Persists ONE readiness reading per learner per calendar day (audit C2e) so the
 * ReadinessTrajectory chart on /learn has a data source. Best-effort and
 * fire-and-forget: the caller never awaits it and a failed write never blocks or
 * breaks the page render.
 *
 * Once-per-day is enforced by the (user_id, day) primary key + an UPSERT on that
 * conflict target — a same-day recompute overwrites the row with the latest
 * score rather than appending a second point for the day.
 */

/** The exact upsert row shape written per day. Pure — unit-tested for its shape. */
export interface ReadinessSnapshotUpsert {
  user_id: string;
  day: string; // YYYY-MM-DD (the learner's own calendar day)
  score: number; // 0-100, integer
}

/**
 * Build the once-per-day snapshot upsert payload. Clamps + rounds the score to a
 * 0-100 integer so it satisfies the column CHECK regardless of upstream rounding.
 */
export function buildSnapshotUpsert(
  userId: string,
  day: string,
  score: number,
): ReadinessSnapshotUpsert {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return { user_id: userId, day, score: clamped };
}

/** The onConflict target — the (user_id, day) primary key — so the write is idempotent per day. */
export const SNAPSHOT_CONFLICT_TARGET = 'user_id,day';

/**
 * Fire-and-forget: upsert today's readiness snapshot. NEVER throws to the caller
 * and is not awaited by the page — a best-effort daily marker. Any error is
 * swallowed (a missing snapshot just leaves a small gap in the trajectory).
 */
export function recordReadinessSnapshot(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  day: string,
  score: number,
): void {
  try {
    const row = buildSnapshotUpsert(userId, day, score);
    void supabase
      .from('readiness_snapshots')
      .upsert(row, { onConflict: SNAPSHOT_CONFLICT_TARGET })
      .then(
        () => undefined,
        () => undefined,
      );
  } catch {
    // Best-effort: never let a snapshot write affect the page.
  }
}
