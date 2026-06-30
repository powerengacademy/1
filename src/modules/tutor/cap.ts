import { TUTOR_FAIR_USE } from '@/contracts';

/**
 * @module modules/tutor/cap
 * Per-tier daily tutor cap, decided as a pure, IO-injected function so it is
 * fully unit-testable and — critically — FAILS CLOSED.
 *
 * The tutor is the one metered, paid-cost surface in the product (live Anthropic
 * calls). Per the money/access guardrail, this gate must never fail OPEN: any
 * failure to verify the learner's tier, read today's usage, or record this turn
 * yields `reason: 'unverifiable'` (the route returns 503), rather than silently
 * granting an uncapped — or unauthorized, e.g. Practice-tier — turn. A *missing*
 * subscription row is NOT an error: `readTier` returns 'free' and a free learner
 * proceeds normally. Only a genuine infra/DB error closes the gate.
 */

/** A tier key the daily-cap table knows about (subscriptions.tier values). */
export type TutorTier = keyof typeof TUTOR_FAIR_USE;

/** The decision the route acts on. `allow:false` carries the reason it denied. */
export type CapOutcome =
  /** usageRowId is the ai_usage row recorded for this turn (null when metering is
   *  unconfigured, e.g. keyless dev) — the route updates it with real token usage. */
  | { allow: true; used: number; cap: number; usageRowId: string | null }
  /** Practice subscription (cap 0) — the tutor is not part of that plan. */
  | { allow: false; reason: 'practice_excluded' }
  /** The learner has spent their daily allowance. */
  | { allow: false; reason: 'limit_reached'; used: number; cap: number }
  /** FAIL-CLOSED: tier/usage could not be verified, or the turn could not be recorded. */
  | { allow: false; reason: 'unverifiable' };

/** The three side-effecting reads/writes the cap needs, injected for testability. */
export interface CapIo {
  /** Resolve the learner's active tier. Throws on a DB error; returns 'free' when no sub. */
  readTier: () => Promise<TutorTier>;
  /** Count the learner's tutor turns used today. Throws on a DB error. */
  countUsedToday: () => Promise<number>;
  /** Record this turn; return its ai_usage row id (or null if metering is off).
   *  Throws if recording was attempted but failed (-> fail closed). */
  recordTurn: () => Promise<string | null>;
}

/**
 * Enforce the per-tier daily cap. Order matters: resolve tier (fail closed on
 * error) -> short-circuit Practice (cap 0) -> read usage (fail closed) ->
 * compare -> record the turn (fail closed). Recording before streaming means a
 * turn that cannot be counted is never granted, so a silent write failure can't
 * become unlimited free turns.
 */
export async function enforceTutorDailyCap(io: CapIo): Promise<CapOutcome> {
  let tier: TutorTier;
  try {
    tier = await io.readTier();
  } catch {
    return { allow: false, reason: 'unverifiable' };
  }

  const cap = (TUTOR_FAIR_USE[tier] ?? TUTOR_FAIR_USE.free).dailyMessages as number;
  if (cap === 0) return { allow: false, reason: 'practice_excluded' };

  let used: number;
  try {
    used = await io.countUsedToday();
  } catch {
    return { allow: false, reason: 'unverifiable' };
  }

  if (used >= cap) return { allow: false, reason: 'limit_reached', used, cap };

  let usageRowId: string | null;
  try {
    usageRowId = await io.recordTurn();
  } catch {
    return { allow: false, reason: 'unverifiable' };
  }

  return { allow: true, used, cap, usageRowId };
}
