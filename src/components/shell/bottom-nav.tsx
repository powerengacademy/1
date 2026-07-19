'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
  DialogTitle,
  DialogDescription,
  useReducedMotionSafe,
  navIndicator,
} from '@/components/ui';
import { BOTTOM_NAV_MORE, BOTTOM_NAV_PRIMARY, formatBadgeCount, type NavItem } from './nav-config';
import { NAV_ICONS } from './nav-icons';
import { useShell } from './shell-provider';

/** Accessible name suffix for a plan-aware nav item (locked / capped / due count). */
function accessLabel(it: NavItem): string | undefined {
  if (it.access === 'locked') return `${it.label} — upgrade to unlock`;
  if (it.access === 'upgrade') return `${it.label} — limited on your plan`;
  if (it.badgeCount && it.badgeCount > 0) return `${it.label} — ${it.badgeCount} due`;
  return undefined;
}

/** The count pill on a nav tile (e.g. due reviews). Purely decorative — the
 *  count is carried in the accessible name via accessLabel. */
function BadgePill({ count, className }: { count: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid h-4 min-w-[16px] place-items-center rounded-pill bg-accent px-1 font-mono text-[10px] font-semibold leading-none text-text-on-accent',
        className,
      )}
    >
      {formatBadgeCount(count)}
    </span>
  );
}

/** The corner cue marking a primary tile as a locked / capped upgrade entry. */
function AccessCue({ access }: { access: NavItem['access'] }) {
  if (access === 'locked') {
    return <Lock size={11} className="absolute right-2 top-1.5 text-text-muted" aria-hidden="true" />;
  }
  if (access === 'upgrade') {
    return (
      <span
        className="absolute right-2.5 top-2 h-1.5 w-1.5 rounded-full bg-accent"
        aria-hidden="true"
      />
    );
  }
  return null;
}

/** Shared layoutId for the mobile bar's sliding active indicator (its own id, kept
 *  separate from the desktop NavBar indicator so the two never try to share one box). */
const MOBILE_NAV_INDICATOR_LAYOUT_ID = 'bottom-nav-active-indicator';

/** True when the current path matches (or is nested under) a destination. */
function isActive(pathname: string, href: string): boolean {
  return pathname === href || (href !== '/' && pathname.startsWith(href));
}

/** Shared thumb-zone tile sizing — every target clears the 44px (here 56px) minimum. */
const tileClass =
  'relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-2 py-2 text-micro ' +
  'transition-colors duration-fast ease-standard ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent';

/**
 * Mobile bottom navigation — thumb-zone primary destinations (hidden on desktop).
 *
 * Five fixed targets: four primaries + a "More" sheet that surfaces the remaining
 * authed destinations (Courses / Exam Sim / Progress / Account). The bar never
 * overflows; the Sheet (Radix-backed) supplies a focus trap, Escape-to-close, and
 * return-focus for free, and slides up on open.
 *
 * V2: the active primary carries a smooth indigo indicator bar that SLIDES between
 * tiles via a shared Framer `layoutId` spring (reduced-motion → it simply appears
 * over the active tile, no slide), matching the desktop NavBar's animated indicator.
 */
export function BottomNav({
  primary = BOTTOM_NAV_PRIMARY,
  more = BOTTOM_NAV_MORE,
}: {
  /** The four thumb-zone primaries (tier-filtered by AppShell). */
  primary?: NavItem[];
  /** The "More" overflow destinations (tier-filtered by AppShell). */
  more?: NavItem[];
} = {}) {
  const pathname = usePathname();
  const reduced = useReducedMotionSafe();
  const { immersive } = useShell();
  const [moreOpen, setMoreOpen] = React.useState(false);
  // Immersive routes COLLAPSE the bar (never remove it): a slim grabber stays
  // in the thumb zone and a tap pulls the full bar back up.
  const [pulledUp, setPulledUp] = React.useState(false);

  // Reflect an active overflow page on the More control so users aren't "lost".
  const moreActive = more.some((it) => isActive(pathname, it.href));

  // Close the sheet + re-collapse whenever navigation lands on a new route.
  React.useEffect(() => {
    setMoreOpen(false);
    setPulledUp(false);
  }, [pathname]);

  // Immersive runners/exam/tutor collapse the thumb-zone nav (blueprint #7) so
  // the runner primary / tutor composer owns the thumb zone — but it must stay
  // reachable: a grabber tab pulls it back up (founder directive: never a
  // vanished bar).
  if (immersive && !pulledUp) {
    return (
      // SOLID chip, not a translucent smudge (exam audit): mid-scroll this
      // grabber floats over the runner's option list, and with a see-through
      // background it read as a stray "scroll down" chevron hovering between
      // answer options. An opaque page-colored chip with its border + shadow
      // reads as what it is — a docked pull-tab, visually separate from the
      // content passing beneath it.
      <button
        type="button"
        onClick={() => setPulledUp(true)}
        aria-label="Show navigation"
        aria-expanded={false}
        className="fixed bottom-0 left-1/2 z-40 -translate-x-1/2 transform-gpu rounded-t-lg border border-b-0 border-border bg-bg px-5 pb-[calc(2px+env(safe-area-inset-bottom))] pt-1 text-text-muted shadow-md transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:hidden"
      >
        <ChevronUp size={16} aria-hidden="true" />
      </button>
    );
  }

  return (
    // transform-gpu: the bar gets its own compositing layer — a fixed element
    // with backdrop-filter repaints as a stretched smear during mobile
    // overscroll/rubber-band without one (founder: nav "stretches upward and
    // glitches" at scroll-end). Paired with body overscroll-behavior in
    // globals.css, which stops the bounce that triggered it.
    <nav
      aria-label="Primary mobile"
      className="fixed inset-x-0 bottom-0 z-40 transform-gpu border-t border-border bg-[rgba(244,242,238,0.92)] pb-[env(safe-area-inset-bottom)] backdrop-blur-nav md:hidden"
    >
      {/* On immersive routes the pulled-up bar carries its own collapse grabber.
          Same solid-chip treatment as the collapsed grabber above — this one
          floats over content ABOVE the bar and had the same see-through
          stray-chevron read. */}
      {immersive && (
        <button
          type="button"
          onClick={() => setPulledUp(false)}
          aria-label="Hide navigation"
          aria-expanded={true}
          className="absolute -top-6 left-1/2 -translate-x-1/2 rounded-t-lg border border-b-0 border-border bg-bg px-5 pb-1 pt-1 text-text-muted shadow-md transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      )}
      <ul className="mx-auto flex max-w-content items-stretch justify-around">
        {primary.map((it) => {
          const Icon = NAV_ICONS[it.iconKey];
          const active = isActive(pathname, it.href);
          return (
            <li key={it.href} className="flex-1">
              <Link
                href={it.href}
                aria-current={active ? 'page' : undefined}
                aria-label={accessLabel(it)}
                className={cn(
                  tileClass,
                  active
                    ? 'text-accent'
                    : it.access === 'locked'
                      ? 'text-text-muted'
                      : 'text-text-secondary',
                )}
              >
                {active && (
                  <motion.span
                    layoutId={reduced ? undefined : MOBILE_NAV_INDICATOR_LAYOUT_ID}
                    className="absolute inset-x-3 top-0 h-0.5 rounded-pill bg-accent"
                    transition={navIndicator}
                    aria-hidden="true"
                  />
                )}
                <AccessCue access={it.access} />
                <span className="relative">
                  <Icon size={20} aria-hidden="true" />
                  {!it.access && typeof it.badgeCount === 'number' && it.badgeCount > 0 && (
                    <BadgePill count={it.badgeCount} className="absolute -right-2.5 -top-1.5" />
                  )}
                </span>
                <span className="max-w-full truncate font-sans text-[11px] uppercase tracking-tight leading-none">
                  {it.label}
                </span>
              </Link>
            </li>
          );
        })}

        <li className="flex-1">
          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger
              className={cn(
                tileClass,
                'w-full',
                moreActive || moreOpen ? 'text-accent' : 'text-text-secondary',
              )}
              aria-current={moreActive ? 'page' : undefined}
            >
              {moreActive && (
                <motion.span
                  layoutId={reduced ? undefined : MOBILE_NAV_INDICATOR_LAYOUT_ID}
                  className="absolute inset-x-3 top-0 h-0.5 rounded-pill bg-accent"
                  transition={navIndicator}
                  aria-hidden="true"
                />
              )}
              <MoreIcon active={moreActive} />
              <span className="max-w-full truncate font-sans text-[11px] uppercase tracking-tight leading-none">
                More
              </span>
            </SheetTrigger>
            <MoreSheetContent pathname={pathname} items={more} />
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}

function MoreIcon({ active }: { active: boolean }) {
  const Icon = NAV_ICONS.more;
  return <Icon size={20} aria-hidden="true" data-active={active || undefined} />;
}

/** The overflow destinations, rendered in a bottom Sheet with large tap rows. */
function MoreSheetContent({ pathname, items }: { pathname: string; items: NavItem[] }) {
  return (
    <SheetContent
      side="bottom"
      aria-label="More destinations"
      className="pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
    >
      <DialogTitle>More</DialogTitle>
      <DialogDescription className="sr-only">
        Additional navigation destinations.
      </DialogDescription>
      <ul className="mt-4 flex flex-col gap-1">
        {items.map((it) => (
          <li key={it.href}>
            <MoreSheetLink item={it} active={isActive(pathname, it.href)} />
          </li>
        ))}
      </ul>
    </SheetContent>
  );
}

function MoreSheetLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = NAV_ICONS[item.iconKey];
  return (
    <SheetClose asChild>
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        aria-label={accessLabel(item)}
        className={cn(
          'flex min-h-[52px] items-center gap-3 rounded-md px-3 py-3 text-body transition-colors duration-fast',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
          active
            ? 'bg-accent-soft text-accent-hover'
            : item.access === 'locked'
              ? 'text-text-muted hover:bg-surface-1'
              : 'text-text hover:bg-surface-1',
        )}
      >
        <Icon size={20} aria-hidden="true" />
        <span className="font-sans">{item.label}</span>
        {item.access === 'locked' && (
          <Lock size={14} className="ml-auto text-text-muted" aria-hidden="true" />
        )}
        {item.access === 'upgrade' && (
          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
        )}
        {!item.access && typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
          <BadgePill count={item.badgeCount} className="ml-auto h-5 min-w-[20px] px-1.5 text-[11px]" />
        )}
      </Link>
    </SheetClose>
  );
}
