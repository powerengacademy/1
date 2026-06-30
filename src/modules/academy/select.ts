import { CLASS_LEVELS, type ClassLevel } from '@/contracts';

/**
 * @module modules/academy/select
 * Pure enrollment logic (no I/O) for "My Academy": which class(es) the learner is
 * enrolled in, how to order them, and where the academy landing should send them.
 * The learning space is organized around enrolled class(es) — this is the shell
 * the Stage 3 Class Home plugs into.
 */

export interface EnrolledClass {
  classLevel: ClassLevel;
  /** Course slug for the class (e.g. 'fourth-class'); null if no published course. */
  slug: string | null;
  title: string;
  /** The learner's current/active class (their target_class). */
  isActive: boolean;
  /** 0-100 average mastery across the class's objectives (a light progress cue; the
   *  exam-weighted readiness headline lives on the Class Home). */
  progressPct: number;
  examDate: string | null;
}

/**
 * An enrolled course as the account "My Courses" management view needs it: the
 * class shell PLUS the concrete course id (so DROP can target the right
 * enrollment row) and whether a real, droppable enrollment row backs it. A class
 * the learner only "holds" via a target_class profile field (no enrollment row)
 * is shown but is not droppable — there is nothing to remove.
 */
export interface ManagedCourse extends EnrolledClass {
  /** The published course id for the class, or null if no published course. */
  courseId: string | null;
  /** True when an `enrollments` row backs this class (so it can be dropped). */
  hasEnrollmentRow: boolean;
  /**
   * Whether the learner's REAL entitlements grant GUIDED-LESSON access to this
   * class (all-access / corporate, or a live level_pass enrollment). The Practice
   * subscription and the free tier do NOT cover guided lessons, so this is false
   * for them — even though they hold the class as their target_class. Drives the
   * "Included in your plan" label vs. the upgrade affordance.
   */
  lessonAccess: boolean;
  /**
   * How lesson access is held, for labelling:
   *  - 'enrollment' : a real, droppable enrollment row backs it.
   *  - 'plan'       : covered by an all-access / corporate plan (no enrollment row).
   *  - 'none'       : the target_class only — lessons are NOT in the current plan.
   */
  source: 'enrollment' | 'plan' | 'none';
}

/** Order managed courses like the academy list: active first, then the ladder. */
export function orderManaged(courses: ManagedCourse[]): ManagedCourse[] {
  return orderEnrolled(courses as EnrolledClass[]) as ManagedCourse[];
}

/** Active class first, then along the SOPEEC ladder (5th -> 1st, specialties last). */
export function orderEnrolled(classes: EnrolledClass[]): EnrolledClass[] {
  const rank = (c: EnrolledClass): number => {
    const i = CLASS_LEVELS.indexOf(c.classLevel);
    return i === -1 ? CLASS_LEVELS.length : i;
  };
  return [...classes].sort(
    (a, b) => Number(b.isActive) - Number(a.isActive) || rank(a) - rank(b),
  );
}

export type AcademyLanding =
  | { kind: 'choose' } // no enrolled class -> send to onboarding to pick one
  | { kind: 'enter'; href: string } // exactly one -> deep-link straight to its home
  | { kind: 'list' }; // 2+ -> render the My Academy class list

/**
 * Where /academy should send the learner. Single-class learners pass straight
 * through to their class home (no extra click); 2+ see the academy list.
 */
export function resolveAcademyLanding(
  classes: EnrolledClass[],
  hrefFor: (c: EnrolledClass) => string,
): AcademyLanding {
  if (classes.length === 0) return { kind: 'choose' };
  if (classes.length === 1) return { kind: 'enter', href: hrefFor(classes[0]!) };
  return { kind: 'list' };
}

/**
 * The home href for an enrolled class. Pure (safe for client/test imports). Stage
 * 2: the shared /learn (target-class scoped); Stage 3 makes the Class Home
 * class-scoped (/learn/[slug]).
 */
export function classHomeHref(_c: EnrolledClass): string {
  return '/learn';
}
