'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowUpRight, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReducedMotionSafe, navIndicator, NAV_INDICATOR_LAYOUT_ID } from '@/components/ui';
import type { NavItem } from './nav-config';

/** Accessible name suffix for a plan-aware nav item (locked / capped). */
function accessLabel(it: NavItem): string | undefined {
  if (it.access === 'locked') return `${it.label} — upgrade to unlock`;
  if (it.access === 'upgrade') return `${it.label} — limited on your plan`;
  return undefined;
}

/** True when the current path matches (or is nested under) a destination. */
function isActive(pathname: string, href: string): boolean {
  return pathname === href || (href !== '/' && pathname.startsWith(href));
}

/**
 * Desktop sticky top nav — the focused WORKSPACE chrome (V2 §5.1/§5.3). A balanced
 * 3-ZONE bar — logo LEFT · nav links CENTERED · avatar (right slot) RIGHT — laid out
 * on a `[1fr_auto_1fr]` grid so the centre zone is ALWAYS optically centred
 * regardless of how wide the logo or avatar grow (no lopsidedness).
 *
 * The active item carries an ANIMATED indicator: an indigo pill that SLIDES between
 * items via a shared Framer `layoutId` spring (reduced-motion → it simply appears
 * under the active item, no slide). Calm, tool-like, content-forward — deliberately
 * quieter than the expressive public MarketingHeader.
 */
export function NavBar({ items, right }: { items: NavItem[]; right?: React.ReactNode }) {
  const pathname = usePathname();
  const reduced = useReducedMotionSafe();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-[rgba(247,248,251,0.8)] backdrop-blur-nav">
      <div className="mx-auto grid h-14 max-w-content grid-cols-[1fr_auto_1fr] items-center gap-4 px-5">
        {/* Zone 1 — logo (left). Tighter/quieter than the marketing wordmark.
            Inside the app the wordmark goes to the learning-space home (/learn),
            NOT the marketing site — only Logout returns to marketing. */}
        <Link
          href="/learn"
          className="flex items-center gap-2 justify-self-start font-saira text-lg font-semibold tracking-logo text-text transition-opacity duration-fast hover:opacity-80"
        >
          <span className="inline-block h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
          Power Engineer Pro
        </Link>

        {/* Zone 2 — nav links (centered), with the sliding indigo indicator. */}
        <nav aria-label="Primary" className="hidden items-center gap-1 justify-self-center md:flex">
          {items.map((it) => {
            const active = isActive(pathname, it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                aria-current={active ? 'page' : undefined}
                aria-label={accessLabel(it)}
                className={cn(
                  'relative rounded-pill px-3.5 py-2 text-sm transition-colors duration-fast ease-standard',
                  active
                    ? 'text-accent'
                    : it.access === 'locked'
                      ? 'text-text-muted hover:text-text-secondary'
                      : 'text-text-secondary hover:text-text',
                )}
              >
                {active && (
                  <motion.span
                    layoutId={reduced ? undefined : NAV_INDICATOR_LAYOUT_ID}
                    className="absolute inset-0 -z-10 rounded-pill bg-accent-soft"
                    transition={navIndicator}
                    aria-hidden="true"
                  />
                )}
                <span className="relative inline-flex items-center gap-1">
                  {it.label}
                  {it.access === 'locked' && (
                    <Lock size={12} className="text-text-muted" aria-hidden="true" />
                  )}
                  {it.access === 'upgrade' && (
                    <ArrowUpRight size={12} className="text-accent" aria-hidden="true" />
                  )}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Zone 3 — avatar / actions (right). */}
        <div className="flex items-center gap-2 justify-self-end">{right}</div>
      </div>
    </header>
  );
}
