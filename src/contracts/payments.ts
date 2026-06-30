import { z } from 'zod';
import { EnrollmentSource, SubscriptionTier } from './enums';
import { DateOnly, Uuid } from './entities';

/**
 * Payments / entitlement contract (CLAUDE.md §5.13). Implemented by module F;
 * consumed everywhere access must be gated. The resolver answers "can this user
 * access this course?" from their subscription tier + per-course enrollments.
 */

/**
 * A single grant of access. Scoped to a course and OPTIONALLY to one paper
 * within it: `paperId` null = the whole class (Class Pass / grant / all-access
 * enrollment); `paperId` set = a Paper Pass for exactly that paper.
 */
export const Entitlement = z.object({
  courseId: Uuid,
  paperId: Uuid.nullable(),
  source: EnrollmentSource,
  active: z.boolean(),
  expiresAt: z.string().datetime({ offset: true }).nullable(),
  passGuaranteeUntil: DateOnly.nullable(),
});
export type Entitlement = z.infer<typeof Entitlement>;

/** The single paper a Practice subscription covers (server-owned). */
export const PracticeScope = z.object({
  courseId: Uuid,
  /** null = a legacy whole-course practice sub; set = scoped to exactly that paper. */
  paperId: Uuid.nullable(),
});
export type PracticeScope = z.infer<typeof PracticeScope>;

/** The resolved access picture for a user at a point in time. */
export const EntitlementSet = z.object({
  userId: Uuid,
  tier: SubscriptionTier,
  /** True when an active all_access / corporate subscription grants every course. */
  allAccess: z.boolean(),
  entitlements: z.array(Entitlement),
  /**
   * For a PRACTICE subscription: the single paper it covers. The practice tier grants the
   * bank / simulator / mock ONLY for this paper — never the whole class or the global
   * bank. Null for non-practice tiers (and legacy practice subs without a stored paper,
   * which fall back to whole-course access).
   */
  practiceScope: PracticeScope.nullable(),
});
export type EntitlementSet = z.infer<typeof EntitlementSet>;

export const AccessCheck = z.object({
  hasAccess: z.boolean(),
  reason: z.string(),
});
export type AccessCheck = z.infer<typeof AccessCheck>;

/**
 * Access resolver function contract. Pure given an EntitlementSet. The optional
 * `paperId` narrows the check to a single paper: omit it to ask "any access to
 * this course?"; pass it to ask "access to THIS paper?" (a Paper Pass for a
 * different paper must not grant it).
 */
export type AccessResolver = (
  set: EntitlementSet,
  courseId: string,
  paperId?: string | null,
) => AccessCheck;
