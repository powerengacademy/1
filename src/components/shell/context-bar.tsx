'use client';

import * as React from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { useShell } from './shell-provider';

/**
 * ContextBar — the slim, PERSISTENT top bar below lg (the Control Rail takes over on
 * desktop). Brand + a Quick-Jump pill (opens the ⌘K palette) + the account menu. It
 * stays put (does not auto-hide) so "you are here" wayfinding is always present while
 * the reachable primary actions live in the thumb-zone BottomNav.
 */
export function ContextBar({ account }: { account: React.ReactNode }) {
  const { setPaletteOpen } = useShell();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface-1 lg:hidden">
      <div className="mx-auto flex h-12 max-w-content items-center gap-3 px-4">
        <Link
          href="/learn"
          aria-label="Power Eng Academy home"
          className="flex shrink-0 items-center gap-2 whitespace-nowrap font-saira text-base font-bold tracking-logo text-text sm:text-base"
        >
          <span className="inline-block h-3 w-3 shrink-0 rounded-[2px] border-[1.5px] border-text bg-hivis" aria-hidden="true" />
          {/* Always show the wordmark — below sm this used to collapse to a bare,
              unlabeled dot (the app's only brand mark on mobile). The Jump pill is
              flex-1 min-w-0, so it absorbs the width. */}
          Power Eng Academy
        </Link>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          aria-label="Jump to a page (Command-K)"
          className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-border bg-surface-2 px-3 text-sm text-text-muted transition-colors duration-fast hover:text-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Search size={16} aria-hidden="true" />
          <span className="truncate">Jump…</span>
        </button>
        {account}
      </div>
    </header>
  );
}
