import * as React from 'react';
import { NavBar } from './nav-bar';
import { Sidebar } from './sidebar';
import { BottomNav } from './bottom-nav';
import { AccountMenu } from './account-menu';
import { SkipLink } from './skip-link';
import { navForTier, type NavTier } from './nav-config';
import { getProfile } from '@/modules/auth';
import { loadEntitlementSet } from '@/modules/payments/data';
import { resolveAccess } from '@/modules/payments/access-resolver';
import type { EntitlementSet } from '@/contracts';

/**
 * Derive avatar initials from the learner's display name (1–2 letters, uppercase).
 * Reads ALREADY-LOADED profile display data — no auth/session logic here. Falls
 * back to "PE" (Power Eng) when no name is available so the avatar is never blank.
 */
function initialsFrom(name: string | null | undefined): string {
  if (!name) return 'PE';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return 'PE';
  const last = parts[parts.length - 1];
  if (parts.length === 1 || !last) return first.slice(0, 2).toUpperCase();
  return (first.charAt(0) + last.charAt(0)).toUpperCase();
}

/**
 * Collapse a learner's resolved EntitlementSet to one of the three nav buckets.
 * NOT a 1:1 of `set.tier`: a one-time Class/Paper Pass holder owns the full
 * platform yet carries the `free` subscription tier (the pass lives in
 * `enrollments`, not `subscriptions`), so we test for a real, LIVE lesson
 * entitlement via the access resolver — the single source of truth for access.
 *
 * The practice tier short-circuits `resolveAccess` to true (it owns the bank +
 * simulator), so for the LESSON test we view it as `free` first; that strips the
 * practice grant while still honoring any genuine level_pass enrollment a practice
 * subscriber might also hold.
 */
function resolveNavTier(set: EntitlementSet): NavTier {
  const lessonView: EntitlementSet = set.tier === 'practice' ? { ...set, tier: 'free' } : set;
  const ownsLessons =
    set.allAccess || set.entitlements.some((e) => resolveAccess(lessonView, e.courseId, null).hasAccess);
  if (ownsLessons) return 'full';
  if (set.tier === 'practice') return 'practice';
  return 'free';
}

/**
 * AppShell — chrome for the authenticated app (the (app) route group): the focused,
 * calm WORKSPACE (centered animated NavBar + account menu) with a mobile thumb-zone
 * bottom nav. Distinct from the expressive public MarketingHeader — entering here
 * should feel like a different, focused environment (V2 §5.3).
 *
 * The avatar shows the learner's REAL initials. getProfile() is memoized per request
 * (React cache) and already called by the (app) layout gate, so reading it here adds
 * NO new auth/network call — it's purely display data. No name → "PE" fallback.
 *
 * The nav is tier-aware: AppShell resolves the learner's EntitlementSet (its own
 * RLS-scoped read) and threads a tier-filtered NavItem[] into the bars so we never
 * funnel a learner into a surface they don't own. Admins also get a founder link.
 */
export async function AppShell({ children }: { children: React.ReactNode }) {
  const [profile, entitlements] = await Promise.all([getProfile(), loadEntitlementSet()]);
  const name = profile?.displayName ?? profile?.fullName ?? null;
  const initials = initialsFrom(name);
  const isAdmin = profile?.role === 'admin';
  const nav = navForTier(resolveNavTier(entitlements));

  const accountMenu = <AccountMenu initials={initials} isAdmin={isAdmin} />;
  return (
    <div className="flex min-h-dvh bg-bg">
      {/* WCAG 2.4.1 — first focusable element: skip past the nav to <main>. */}
      <SkipLink />
      {/* Desktop (lg+): the persistent grouped left sidebar is the primary workspace nav. */}
      <Sidebar primary={nav.primary} more={nav.more} account={accountMenu} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Below lg: the top bar carries the nav (the sidebar takes over on desktop). */}
        <div className="lg:hidden">
          <NavBar items={nav.primary} right={accountMenu} />
        </div>
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-content flex-1 px-5 py-8 pb-24 md:pb-8 outline-none"
        >
          {children}
        </main>
      </div>
      {/* Mobile (<md): thumb-zone bottom nav. */}
      <BottomNav primary={nav.primary} more={nav.more} />
    </div>
  );
}
