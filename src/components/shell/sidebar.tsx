'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV_ICONS } from './nav-icons';
import type { NavItem } from './nav-config';

/** True when the current path matches (or is nested under) a destination. */
function isActive(pathname: string, href: string): boolean {
  return pathname === href || (href !== '/' && pathname.startsWith(href));
}

function SidebarLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = isActive(pathname, item.href);
  const Icon = NAV_ICONS[item.iconKey];
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      aria-label={
        item.access === 'locked'
          ? `${item.label} — upgrade to unlock`
          : item.access === 'upgrade'
            ? `${item.label} — limited on your plan`
            : undefined
      }
      className={cn(
        'relative flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-fast ease-standard',
        active
          ? 'bg-accent-soft font-medium text-accent'
          : item.access === 'locked'
            ? 'text-text-muted hover:bg-surface-2 hover:text-text-secondary'
            : 'text-text-secondary hover:bg-surface-2 hover:text-text',
      )}
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent"
        />
      )}
      <Icon size={18} aria-hidden="true" className="shrink-0" />
      <span className="flex-1 truncate">{item.label}</span>
      {item.access === 'locked' && <Lock size={13} aria-hidden="true" className="text-text-muted" />}
      {item.access === 'upgrade' && (
        <ArrowUpRight size={13} aria-hidden="true" className="text-accent" />
      )}
    </Link>
  );
}

/**
 * Desktop left sidebar (lg+) — the persistent, grouped workspace nav. Reuses the
 * tier-aware NavItem model (primary + overflow, with locked/upgrade cues) so it stays
 * in lockstep with the mobile bottom-nav. Our own visual language: the accent-soft
 * active pill + a left accent rail, quiet icons, the wordmark up top, account at the
 * base. Hidden below lg, where the top bar + thumb-zone bottom-nav take over.
 */
export function Sidebar({
  primary,
  more,
  account,
}: {
  primary: NavItem[];
  more: NavItem[];
  account: React.ReactNode;
}) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-surface-1 lg:flex">
      <Link
        href="/learn"
        className="flex items-center gap-2 border-b border-border px-5 py-4 font-saira text-lg font-semibold tracking-logo text-text transition-opacity duration-fast hover:opacity-80"
      >
        <span className="inline-block h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
        Power Engineer Pro
      </Link>

      <nav aria-label="Primary" className="flex-1 overflow-y-auto p-3">
        <div className="flex flex-col gap-1">
          {primary.map((it) => (
            <SidebarLink key={it.href} item={it} />
          ))}
        </div>
        {more.length > 0 && (
          <>
            <p className="px-3 pb-1 pt-4 font-mono text-micro uppercase tracking-label text-text-muted">
              More
            </p>
            <div className="flex flex-col gap-1">
              {more.map((it) => (
                <SidebarLink key={it.href} item={it} />
              ))}
            </div>
          </>
        )}
      </nav>

      <div className="flex items-center gap-2 border-t border-border p-3">{account}</div>
    </aside>
  );
}
