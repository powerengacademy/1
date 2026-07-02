/**
 * @module modules/payments/access-resolver
 * The entitlement resolver (CLAUDE.md §5.13). PURE: given a user's resolved
 * EntitlementSet and a courseId, answer "can they access this course, and why?".
 * Consumed everywhere access must be gated. No I/O, no Date.now() side effects —
 * `now` is injected so the logic is fully unit-testable and deterministic.
 *
 * Access rules, in priority order:
 *   1. An active all-access / corporate subscription grants EVERY course + paper.
 *   2. Otherwise, an active, unexpired entitlement that COVERS the requested
 *      paper grants access. A whole-class entitlement (paperId null) covers
 *      every paper; a Paper Pass covers only its own paper. When no paperId is
 *      requested, any live entitlement for the course grants ("any access?").
 *   3. The pass-guarantee ("access until you pass") keeps an entitlement open
 *      through passGuaranteeUntil even if the nominal term has lapsed.
 *   4. Otherwise, no access.
 */
import type { AccessCheck, AccessResolver, Entitlement, EntitlementSet } from '@/contracts';

/** Parse an ISO timestamp or YYYY-MM-DD date to epoch ms, or null if unparseable. */
function toEpoch(value: string | null): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : t;
}

/** Whether a pass-guarantee date (end-of-day, inclusive) still covers `now`. */
function guaranteeCovers(passGuaranteeUntil: string | null, now: number): boolean {
  const t = toEpoch(passGuaranteeUntil);
  if (t === null) return false;
  // DateOnly has no time component; treat it as inclusive through end of that day.
  const endOfDay = t + 24 * 60 * 60 * 1000 - 1;
  return now <= endOfDay;
}

/** Whether an entitlement is currently usable (active + not past its expiry). */
function entitlementIsLive(e: Entitlement, now: number): boolean {
  if (!e.active) {
    // A deactivated grant can still be honored by an unexpired pass guarantee.
    return guaranteeCovers(e.passGuaranteeUntil, now);
  }
  const expires = toEpoch(e.expiresAt);
  if (expires !== null && now > expires) {
    // Term lapsed — only the pass guarantee can keep it open.
    return guaranteeCovers(e.passGuaranteeUntil, now);
  }
  return true;
}

export interface ResolveOptions {
  /** Injected clock (epoch ms). Defaults to Date.now() at call time. */
  now?: number;
  /**
   * Exclude the Practice subscription from granting access. The Practice tier covers
   * the question bank + exam simulator but NOT guided lessons; the lesson gate sets
   * this so a practice user is correctly walled from lesson content (mirroring the RLS
   * has_topic_access predicate, which also excludes practice).
   */
  excludePractice?: boolean;
}

/**
 * Resolve access for a single course. Curried-friendly: bind options once, then
 * pass it as the {@link AccessResolver} contract.
 */
export function resolveAccess(
  set: EntitlementSet,
  courseId: string,
  paperId?: string | null,
  options: ResolveOptions = {},
): AccessCheck {
  const now = options.now ?? Date.now();

  // 1. Subscription-wide access (all_access / corporate seats).
  if (set.allAccess && (set.tier === 'all_access' || set.tier === 'corporate')) {
    return {
      hasAccess: true,
      reason: `Included in your ${set.tier === 'corporate' ? 'Teams' : 'full-access'} plan.`,
    };
  }

  // 1b. The Practice subscription grants the PAID PRACTICE surfaces (bank + simulator +
  // mock) but ONLY for the single paper it is bound to (0029) — never the whole class or
  // another class. A null scope is a legacy whole-course practice sub. It never grants
  // guided lessons (excludePractice handles the lesson gate; RLS also excludes practice).
  if (set.tier === 'practice' && !options.excludePractice && set.practiceScope) {
    const scope = set.practiceScope;
    const coversCourse = scope.courseId === courseId;
    const coversPaper = scope.paperId === null || paperId == null || scope.paperId === paperId;
    if (coversCourse && coversPaper) {
      return { hasAccess: true, reason: 'Included in your Practice subscription.' };
    }
  }

  // An entitlement COVERS the request when it is for this course and is either
  // whole-class (paperId null) or scoped to the requested paper. When no paper
  // is requested, any of this course's entitlements counts ("any access?").
  const covers = (e: Entitlement): boolean =>
    e.courseId === courseId &&
    (e.paperId === null || paperId == null || e.paperId === paperId);

  // 2/3. Covering entitlement (Paper Pass / Class Pass / grant) — maybe guaranteed.
  const courseMatches = set.entitlements.filter((e) => e.courseId === courseId);
  const match = courseMatches.find((e) => covers(e) && entitlementIsLive(e, now));
  if (match) {
    if (!match.active && guaranteeCovers(match.passGuaranteeUntil, now)) {
      return { hasAccess: true, reason: 'Kept open by your pass guarantee.' };
    }
    const expires = toEpoch(match.expiresAt);
    if (expires !== null && now > expires && guaranteeCovers(match.passGuaranteeUntil, now)) {
      return { hasAccess: true, reason: 'Kept open by your pass guarantee.' };
    }
    const label =
      match.source === 'level_pass'
        ? match.paperId
          ? 'your Paper Pass'
          : 'your Class Pass'
        : 'your enrollment';
    return { hasAccess: true, reason: `Included with ${label}.` };
  }

  // 4. No access. Distinguish "expired/other paper" from "never had it".
  if (courseMatches.some((e) => covers(e))) {
    return { hasAccess: false, reason: 'Your access to this paper has expired.' };
  }
  if (paperId != null && courseMatches.length > 0) {
    return { hasAccess: false, reason: 'Your pass does not cover this paper.' };
  }
  return { hasAccess: false, reason: 'This is not included in your plan.' };
}

/**
 * The {@link AccessResolver} contract instance. Uses the real clock; for tests
 * call {@link resolveAccess} directly with an injected `now`.
 */
export const accessResolver: AccessResolver = (
  set: EntitlementSet,
  courseId: string,
  paperId?: string | null,
) => resolveAccess(set, courseId, paperId);

/**
 * Which of a course's papers this set covers: 'all' for class-wide access
 * (Class Pass / all-access / corporate), otherwise the owned subset (possibly
 * empty). The single source of truth for focused-paper gating — every surface
 * that lists per-paper content filters through this so a Paper Pass never
 * leaks another paper's content.
 */
export function coveredPapers(
  set: EntitlementSet,
  courseId: string,
  paperIds: string[],
  options: ResolveOptions = {},
): 'all' | Set<string> {
  const owned = new Set(
    paperIds.filter((pid) => resolveAccess(set, courseId, pid, options).hasAccess),
  );
  return owned.size === paperIds.length ? 'all' : owned;
}

/** Convenience: does this set grant access to ANY course right now? */
export function hasAnyAccess(set: EntitlementSet, options: ResolveOptions = {}): boolean {
  const now = options.now ?? Date.now();
  if (set.allAccess && (set.tier === 'all_access' || set.tier === 'corporate')) return true;
  // A Practice subscription grants the simulator + practice surfaces, but ONLY when it has a
  // resolved per-paper scope. A null scope (a legacy/out-of-band row) must FAIL CLOSED — both
  // to match resolveAccess (which already requires practiceScope) so the user is not allowed
  // into surfaces they are then walled from, AND because a null-scope row otherwise reads the
  // entire cross-class bank via RLS (hardened in 0030).
  if (set.tier === 'practice') return set.practiceScope != null;
  return set.entitlements.some((e) => entitlementIsLive(e, now));
}
