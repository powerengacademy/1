import * as React from 'react';
import { cookies } from 'next/headers';
import { ControlRail } from './control-rail';
import { ContextBar } from './context-bar';
import { CommandPalette } from './command-palette';
import { BottomNav } from './bottom-nav';
import { AppMain } from './app-main';
import { ShellProvider, NAV_COOKIE, type NavMode } from './shell-provider';
import { AccountMenu } from './account-menu';
import { SkipLink } from './skip-link';
import { TimezoneSync } from './timezone-sync';
import { navForTier, withBadge, type NavTier, type NavItem } from './nav-config';
import { getProfile } from '@/modules/auth';
import { loadEntitlementSet } from '@/modules/payments/data';
import { resolveAccess } from '@/modules/payments/access-resolver';
import { loadDueQueue } from '@/modules/practice/data/srs';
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

/** How long (ms) the nav will wait for the due count before painting without it. */
const BADGE_FETCH_BUDGET_MS = 1500;

/**
 * The Review nav badge's due count — every working SRS product runs on that
 * number being visible from anywhere in the app. Reuses loadDueQueue (the same
 * loader /review renders from, so the badge NEVER disagrees with the page it
 * opens) with fire-and-forget semantics: a bounded wait, and null on ANY
 * failure, demo data, or slow read — the nav renders identically without it.
 */
async function loadReviewDueCount(): Promise<number | null> {
  try {
    const count = loadDueQueue().then((queue) =>
      queue.isSample || queue.loadError ? null : queue.cards.length,
    );
    const budget = new Promise<null>((resolve) => setTimeout(() => resolve(null), BADGE_FETCH_BUDGET_MS));
    return await Promise.race([count, budget]);
  } catch {
    return null;
  }
}

/**
 * AppShell — chrome for the authenticated app (the (app) route group). The FORGE
 * "Control Rail+" shell: a persistent labeled instrument rail on desktop (lg+) that
 * collapses to a 72px icon rail (button-toggled only); a slim persistent ContextBar + a
 * thumb-zone BottomNav below lg; and a ⌘K Quick-Jump palette mounted once. The rail's
 * committed density is read from the `pep_nav` cookie on the SERVER so it paints at the
 * right width on first byte (no layout flash).
 *
 * The nav is tier-aware: AppShell resolves the learner's EntitlementSet and threads a
 * tier-filtered NavItem[] into every bar so we never funnel a learner into a surface
 * they don't own. Admins also get a first-class Admin rail tile + palette entry.
 */
export async function AppShell({ children }: { children: React.ReactNode }) {
  const [profile, entitlements, reviewDue] = await Promise.all([
    getProfile(),
    loadEntitlementSet(),
    loadReviewDueCount(),
  ]);
  const name = profile?.displayName ?? profile?.fullName ?? null;
  const initials = initialsFrom(name);
  const isAdmin = profile?.role === 'admin';
  const tierNav = navForTier(resolveNavTier(entitlements));
  // Thread the due count onto the Review tile in EVERY surface this shell
  // renders (rail, bottom bar, more sheet) — withBadge is a no-op on 0/null.
  const nav = {
    primary: withBadge(tierNav.primary, '/review', reviewDue),
    more: withBadge(tierNav.more, '/review', reviewDue),
  };
  const adminItem: NavItem | null = isAdmin
    ? { label: 'Admin', href: '/admin', iconKey: 'admin' }
    : null;
  const destinations: NavItem[] = [...nav.primary, ...nav.more, ...(adminItem ? [adminItem] : [])];

  const initialMode: NavMode = cookies().get(NAV_COOKIE)?.value === 'rail' ? 'rail' : 'expanded';
  const accountMenu = <AccountMenu initials={initials} isAdmin={isAdmin} />;

  return (
    <ShellProvider initialMode={initialMode}>
      <div className="flex min-h-dvh bg-bg">
        {/* Invisible: keep the profile's stored timezone in step with the device
            so server-side day boundaries (streaks/SRS) use the learner's calendar. */}
        <TimezoneSync storedTimeZone={profile?.timezone ?? null} />
        {/* WCAG 2.4.1 — first focusable element: skip past the nav to <main>. */}
        <SkipLink />
        {/* Desktop (lg+): the persistent Control Rail is the primary workspace nav. */}
        <ControlRail primary={nav.primary} more={nav.more} account={accountMenu} admin={adminItem} />
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Below lg: the slim persistent context bar (the rail takes over on desktop). */}
          <ContextBar account={accountMenu} />
          <AppMain>{children}</AppMain>
        </div>
        {/* Mobile (<md): thumb-zone bottom nav. */}
        <BottomNav primary={nav.primary} more={nav.more} />
        {/* ⌘K quick-jump, mounted once for the whole shell. */}
        <CommandPalette destinations={destinations} isAdmin={isAdmin} />
      </div>
    </ShellProvider>
  );
}
