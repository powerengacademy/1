'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowUpRight, Lock, PanelLeft, PanelLeftClose, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { navIndicator, useReducedMotionSafe } from '@/components/ui';
import { NAV_ICONS } from './nav-icons';
import { formatBadgeCount, type NavItem } from './nav-config';
import { useShell } from './shell-provider';

/** Its OWN layoutId — never shared with the bottom-nav indicator. */
const RAIL_INDICATOR = 'rail-active-indicator';

function isActive(pathname: string, href: string): boolean {
  return pathname === href || (href !== '/' && pathname.startsWith(href));
}

function accessName(item: NavItem): string {
  if (item.access === 'locked') return `${item.label} — upgrade to unlock`;
  if (item.access === 'upgrade') return `${item.label} — limited on your plan`;
  if (item.badgeCount && item.badgeCount > 0) return `${item.label} — ${item.badgeCount} due`;
  return item.label;
}

/** The rail's count pill (e.g. due reviews) — decorative; the count lives in
 *  the accessible name via accessName. */
function RailBadge({ count, className }: { count: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid place-items-center rounded-pill bg-accent font-mono font-semibold leading-none text-text-on-accent',
        className,
      )}
    >
      {formatBadgeCount(count)}
    </span>
  );
}

function RailLink({ item, expanded }: { item: NavItem; expanded: boolean }) {
  const pathname = usePathname();
  const reduced = useReducedMotionSafe();
  const active = isActive(pathname, item.href);
  const Icon = NAV_ICONS[item.iconKey];
  const name = accessName(item);
  const badged = !item.access && typeof item.badgeCount === 'number' && item.badgeCount > 0;
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      aria-label={name !== item.label ? name : undefined}
      title={!expanded ? name : undefined}
      className={cn(
        'relative flex min-h-[44px] items-center rounded-lg text-sm transition-colors duration-fast ease-standard',
        expanded ? 'gap-3 px-3' : 'justify-center px-0',
        active
          ? 'bg-accent-soft font-medium text-accent-hover'
          : item.access === 'locked'
            ? 'text-text-muted hover:bg-surface-2 hover:text-text-secondary'
            : 'text-text-secondary hover:bg-surface-2 hover:text-text',
      )}
    >
      {active && (
        <motion.span
          layoutId={reduced ? undefined : RAIL_INDICATOR}
          transition={navIndicator}
          className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent"
          aria-hidden="true"
        />
      )}
      <span className="relative flex shrink-0 items-center justify-center">
        <Icon size={expanded ? 18 : 20} aria-hidden="true" />
        {!expanded && item.access === 'locked' && (
          <Lock size={10} className="absolute -right-2 -top-1.5 text-text-muted" aria-hidden="true" />
        )}
        {!expanded && item.access === 'upgrade' && (
          <span
            className="absolute -right-1.5 -top-1 h-1.5 w-1.5 rounded-full bg-accent"
            aria-hidden="true"
          />
        )}
        {!expanded && badged && (
          <RailBadge
            count={item.badgeCount as number}
            className="absolute -right-2.5 -top-2 h-4 min-w-[16px] px-1 text-[10px]"
          />
        )}
      </span>
      {expanded && <span className="flex-1 truncate">{item.label}</span>}
      {expanded && item.access === 'locked' && (
        <Lock size={13} className="text-text-muted" aria-hidden="true" />
      )}
      {expanded && item.access === 'upgrade' && (
        <ArrowUpRight size={13} className="text-accent" aria-hidden="true" />
      )}
      {expanded && badged && (
        <RailBadge
          count={item.badgeCount as number}
          className="h-5 min-w-[20px] px-1.5 text-[11px]"
        />
      )}
    </Link>
  );
}

/**
 * ControlRail — the desktop (lg+) primary nav (FORGE "Control Rail+"). Rests EXPANDED
 * (labeled, 240px) for full information scent; the pin toggle collapses it to a 72px icon
 * rail (never fully hidden). The toggle button is the ONLY thing that opens or collapses
 * it — no hover/focus auto-peek, no immersive force-collapse (founder: the button must
 * show and work on EVERY page; the old immersive coupling left exam/practice/tutor with
 * no way to expand). The committed mode is cookie-persisted + SSR-read, so there's no
 * first-paint width flash.
 */
export function ControlRail({
  primary,
  more,
  account,
  admin,
}: {
  primary: NavItem[];
  more: NavItem[];
  account: React.ReactNode;
  admin?: NavItem | null;
}) {
  const { mode, toggleMode, setPaletteOpen } = useShell();

  const visualExpanded = mode === 'expanded';

  return (
    <aside
      id="primary-nav-region"
      aria-label="Primary"
      className={cn(
        'sticky top-0 z-30 hidden h-dvh shrink-0 lg:block',
        'transition-[width] duration-med ease-standard motion-reduce:transition-none',
      )}
      style={{ width: visualExpanded ? '15rem' : '4.5rem' }}
    >
      <div className="flex h-full w-full flex-col border-r border-border bg-surface-1">
        {/* HEAD — brand hub (needle dot) + pin toggle (always reachable). */}
        <div
          className={cn(
            'flex h-14 shrink-0 items-center border-b border-border px-3',
            visualExpanded ? 'gap-2' : 'justify-center',
          )}
        >
          <Link
            href="/learn"
            aria-label="Power Eng Academy — home"
            className={cn(
              // text-base (not text-lg): at 18px "Power Eng Academy" plus the pin-toggle
              // button left this ~172px-wide slot just short, truncating to "Power Eng Acad…".
              'flex min-w-0 items-center gap-2 rounded-md py-1 font-saira text-base font-semibold tracking-logo text-text transition-opacity duration-fast hover:opacity-80',
              visualExpanded ? 'px-1' : 'px-0',
            )}
          >
            <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            {visualExpanded && <span className="truncate">Power Eng Academy</span>}
          </Link>
          {visualExpanded && (
            <button
              type="button"
              onClick={toggleMode}
              aria-expanded={true}
              aria-controls="primary-nav-region"
              aria-label="Collapse navigation to a rail"
              title="Collapse navigation ( [ )"
              className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-md text-text-muted transition-colors duration-fast hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <PanelLeftClose size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Collapsed: a centered expand control so the toggle is never lost —
            on EVERY page, immersive included (founder). */}
        {!visualExpanded && (
          <button
            type="button"
            onClick={toggleMode}
            aria-expanded={false}
            aria-controls="primary-nav-region"
            aria-label="Expand navigation"
            title="Expand navigation ( [ )"
            className="mx-auto mt-2 grid h-9 w-9 place-items-center rounded-md text-text-muted transition-colors duration-fast hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <PanelLeft size={18} aria-hidden="true" />
          </button>
        )}

        {/* Quick-Jump — the advertised ⌘K palette entry (a quiet control, not a search box). */}
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Jump to a page (Ctrl-K or Command-K)"
            title="Jump ( Ctrl/⌘ K )"
            className={cn(
              'flex h-9 w-full items-center gap-2 rounded-md border border-border bg-surface-2 text-sm text-text-muted transition-colors duration-fast hover:text-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              visualExpanded ? 'px-3' : 'justify-center px-0',
            )}
          >
            <Search size={16} aria-hidden="true" />
            {visualExpanded && (
              <>
                <span>Jump…</span>
                {/* Platform-aware shortcut (sweep #17): the founder is on
                    Windows, where a hardcoded ⌘K glyph is permanently wrong. */}
                <kbd
                  className="ml-auto font-mono text-micro tracking-label text-text-muted"
                  suppressHydrationWarning
                >
                  {typeof navigator !== 'undefined' && /mac/i.test(navigator.platform ?? '')
                    ? '⌘K'
                    : 'Ctrl K'}
                </kbd>
              </>
            )}
          </button>
        </div>

        {/* NAV — primary group + a divider + the "More" group. */}
        <nav aria-label="Study" className="flex-1 overflow-y-auto p-3">
          <div className="flex flex-col gap-1">
            {primary.map((it) => (
              <RailLink key={it.href} item={it} expanded={visualExpanded} />
            ))}
          </div>
          {more.length > 0 && (
            <>
              <div className="my-2 border-t border-border" />
              {visualExpanded && (
                <p className="px-3 pb-1 pt-1 font-mono text-micro uppercase tracking-label text-text-muted">
                  More
                </p>
              )}
              <div className="flex flex-col gap-1">
                {more.map((it) => (
                  <RailLink key={it.href} item={it} expanded={visualExpanded} />
                ))}
              </div>
            </>
          )}
        </nav>

        {/* FOOT — admin (admins only) + the account menu. */}
        <div className="flex flex-col gap-1 border-t border-border p-3">
          {admin && <RailLink item={admin} expanded={visualExpanded} />}
          <div className={cn('flex items-center', visualExpanded ? 'gap-2' : 'justify-center')}>
            {account}
          </div>
        </div>
      </div>
    </aside>
  );
}
