/**
 * Navigation config — PURE, SERIALIZABLE DATA ONLY.
 *
 * Icons are React components (functions) and MUST NOT live here: this config is
 * passed from Server Components (e.g. AppShell) into Client Components (NavBar)
 * as props, and "Functions cannot be passed directly to Client Components."
 * Each item carries a string `iconKey`; the actual Lucide component is resolved
 * inside client components via the registry in ./nav-icons.
 */

export type NavIconKey =
  | 'dashboard'
  | 'path'
  | 'courses'
  | 'practice'
  | 'exam'
  | 'review'
  | 'tutor'
  | 'pricing'
  | 'blog'
  | 'account'
  | 'method'
  | 'admin'
  | 'search'
  | 'bench'
  | 'community'
  | 'more';

/** A navigation destination. Serializable — safe across the server→client boundary. */
export interface NavItem {
  label: string;
  href: string;
  iconKey: NavIconKey;
  /**
   * Optional plan-aware affordance (still a plain string — serializable):
   *  - 'locked'  : the surface is NOT in the user's current plan; the nav muts it
   *                and shows a lock so it reads as an upgrade entry (the link still
   *                points at the surface, which renders its own upgrade wall).
   *  - 'upgrade' : the surface IS available but capped/limited on the current plan
   *                (e.g. the free tutor's daily message cap) — shown with a subtle
   *                upgrade cue, not a lock.
   * Absent = fully included; rendered as a normal destination.
   */
  access?: 'locked' | 'upgrade';
  /**
   * Optional count pill (a plain number — serializable), e.g. due reviews on
   * the Review tile. Rendered capped via formatBadgeCount; absent/0 = no pill.
   */
  badgeCount?: number;
}

/**
 * Attach a count badge to the destination at `href` (returns new arrays — the
 * canonical items stay untouched). A missing/zero count is a no-op, and a
 * LOCKED destination never badges: a due count behind an upgrade wall reads as
 * a nag, not information.
 */
export function withBadge(
  items: NavItem[],
  href: string,
  count: number | null | undefined,
): NavItem[] {
  if (!count || count <= 0) return items;
  return items.map((it) =>
    it.href === href && it.access !== 'locked' ? { ...it, badgeCount: count } : it,
  );
}

/** Display form of a badge count — capped at 99+ so the pill never stretches. */
export function formatBadgeCount(count: number): string {
  return count > 99 ? '99+' : String(count);
}

/**
 * Authenticated app top-nav (desktop) — collapsed to FOUR class-scoped primaries
 * (Hick's Law). Class Home (Learn) is the daily command center; Practice, Review,
 * and Tutor are the study modes. The rest of the IA — Progress (dashboard), the
 * public Courses catalog, and the full Exam Sim — lives in the account menu + the
 * Class Home's exam room, so the top bar surfaces one obvious set of next steps.
 */
export const APP_NAV: NavItem[] = [
  { label: 'Learn', href: '/learn', iconKey: 'path' },
  { label: 'Practice', href: '/practice', iconKey: 'practice' },
  { label: 'Review', href: '/review', iconKey: 'review' },
  { label: 'Tutor', href: '/tutor', iconKey: 'tutor' },
];

/** Public marketing top-nav. */
export const MARKETING_NAV: NavItem[] = [
  { label: 'Courses', href: '/courses', iconKey: 'courses' },
  { label: 'Pricing', href: '/pricing', iconKey: 'pricing' },
  // /science holds the method content — the old '/#method' anchor no longer
  // exists on the home page (sweep #12: dead nav control on every page).
  { label: 'The Method', href: '/science', iconKey: 'method' },
  { label: 'Blog', href: '/blog', iconKey: 'blog' },
];

/**
 * Mobile bottom nav (Fitts's + Hick's Law) — the SAME four class-scoped primaries
 * as the desktop top bar (Learn / Practice / Review / Tutor) plus a fifth "More"
 * slot. A fixed 5-target bar that never overflows; the rest (Courses / Exam Sim /
 * Progress / Account) are one tap away in the More sheet.
 */
export const BOTTOM_NAV_PRIMARY: NavItem[] = [
  { label: 'Learn', href: '/learn', iconKey: 'path' },
  { label: 'Practice', href: '/practice', iconKey: 'practice' },
  { label: 'Review', href: '/review', iconKey: 'review' },
  { label: 'Tutor', href: '/tutor', iconKey: 'tutor' },
];

/** Overflow destinations surfaced from the bottom-nav "More" sheet. */
export const BOTTOM_NAV_MORE: NavItem[] = [
  // In-app syllabus, NOT the public /courses catalog — tapping this must not eject
  // a logged-in learner out of the sealed app into the marketing site.
  { label: 'Curriculum', href: '/curriculum', iconKey: 'courses' },
  { label: 'Exam Sim', href: '/exam', iconKey: 'exam' },
  { label: 'Tools', href: '/bench', iconKey: 'bench' },
  { label: 'Community', href: '/plant-floor', iconKey: 'community' },
  { label: 'Progress', href: '/dashboard', iconKey: 'dashboard' },
  { label: 'Account', href: '/account', iconKey: 'account' },
];

/**
 * The full set of authed mobile destinations (primaries + overflow). Kept as a
 * single export so consumers can reason about total reachability and so the
 * server→client serialization guard covers every item that crosses the boundary.
 */
export const BOTTOM_NAV: NavItem[] = [...BOTTOM_NAV_PRIMARY, ...BOTTOM_NAV_MORE];

/**
 * The resolved "nav class" a learner falls into, derived (in AppShell) from their
 * EntitlementSet — NOT a 1:1 mapping of the billing tier, because a one-time Class
 * Pass holder owns the full platform yet carries the `free` subscription tier (the
 * pass lives in `enrollments`, not `subscriptions`). AppShell collapses the real
 * entitlements to one of these three buckets:
 *  - 'full'     : owns guided lessons (all-access / corporate / a live level_pass
 *                 enrollment) → the standard four primaries, unchanged.
 *  - 'practice' : the Practice Exam Subscription — owns the bank + simulator but
 *                 NOT guided lessons or the tutor → promote Practice + Exam Sim,
 *                 frame Learn / Tutor as upgrade entries.
 *  - 'free'     : no paid entitlement → the lessons teaser + tutor (capped) with
 *                 the paid surfaces marked as upgrade entries.
 */
export type NavTier = 'full' | 'practice' | 'free';

type NavKey =
  | 'learn'
  | 'practice'
  | 'review'
  | 'tutor'
  | 'exam'
  | 'curriculum'
  | 'bench'
  | 'community'
  | 'progress'
  | 'account';

/** Canonical destinations, referenced by the per-tier nav builders below. */
const NAV_ITEMS: Record<NavKey, NavItem> = {
  learn: { label: 'Learn', href: '/learn', iconKey: 'path' },
  practice: { label: 'Practice', href: '/practice', iconKey: 'practice' },
  review: { label: 'Review', href: '/review', iconKey: 'review' },
  tutor: { label: 'Tutor', href: '/tutor', iconKey: 'tutor' },
  exam: { label: 'Exam Sim', href: '/exam', iconKey: 'exam' },
  // In-app syllabus, NOT the public /courses catalog (don't eject a learner).
  curriculum: { label: 'Curriculum', href: '/curriculum', iconKey: 'courses' },
  bench: { label: 'Tools', href: '/bench', iconKey: 'bench' },
  community: { label: 'Community', href: '/plant-floor', iconKey: 'community' },
  progress: { label: 'Progress', href: '/dashboard', iconKey: 'dashboard' },
  account: { label: 'Account', href: '/account', iconKey: 'account' },
};

/** Tag a destination as a locked upgrade entry (not in the current plan). */
function locked(item: NavItem): NavItem {
  return { ...item, access: 'locked' };
}

/**
 * The tier-filtered authed nav: the four primaries (desktop top bar + mobile
 * thumb bar) and the mobile "More" overflow. The 'full' bucket reproduces the
 * existing collapsed nav EXACTLY (so paid / all-access users are unaffected);
 * 'practice' and 'free' reorder by ownership and mark the rest as upgrade entries.
 */
export function navForTier(tier: NavTier): { primary: NavItem[]; more: NavItem[] } {
  switch (tier) {
    case 'practice':
      // They own Practice / Exam Sim / Review; lessons + tutor are upgrade entries.
      return {
        primary: [NAV_ITEMS.practice, NAV_ITEMS.exam, NAV_ITEMS.review, locked(NAV_ITEMS.learn)],
        more: [
          NAV_ITEMS.curriculum,
          locked(NAV_ITEMS.tutor),
          NAV_ITEMS.bench,
          NAV_ITEMS.community,
          NAV_ITEMS.progress,
          NAV_ITEMS.account,
        ],
      };
    case 'free':
      // Lessons teaser + the (capped) tutor stay reachable; the paid surfaces are
      // marked locked so the upgrade path is obvious without dead-ending silently.
      return {
        primary: [
          NAV_ITEMS.learn,
          locked(NAV_ITEMS.practice),
          locked(NAV_ITEMS.review),
          locked(NAV_ITEMS.tutor),
        ],
        more: [
          NAV_ITEMS.curriculum,
          locked(NAV_ITEMS.exam),
          NAV_ITEMS.bench,
          NAV_ITEMS.community,
          NAV_ITEMS.progress,
          NAV_ITEMS.account,
        ],
      };
    case 'full':
    default:
      // Unchanged: the existing four class-scoped primaries + the existing overflow.
      return {
        primary: [NAV_ITEMS.learn, NAV_ITEMS.practice, NAV_ITEMS.review, NAV_ITEMS.tutor],
        more: [
          NAV_ITEMS.curriculum,
          NAV_ITEMS.exam,
          NAV_ITEMS.bench,
          NAV_ITEMS.community,
          NAV_ITEMS.progress,
          NAV_ITEMS.account,
        ],
      };
  }
}
