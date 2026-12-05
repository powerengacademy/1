'use client';

import * as React from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { MARKETING_NAV } from './nav-config';

/**
 * Mobile marketing menu: a clean disclosure panel under the header (no
 * dependency on a modal library). Accessible: a labelled toggle with
 * aria-expanded/aria-controls, Escape to close, and links that close on select.
 */
export function MobileNav() {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="justify-self-end md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-md text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
      </button>

      {open && (
        <div
          id="mobile-menu"
          className="absolute inset-x-0 top-[66px] border-b-2 border-text bg-surface-1"
        >
          <nav
            aria-label="Primary"
            className="mx-auto flex max-w-content flex-col gap-1 px-5 py-4"
          >
            {MARKETING_NAV.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                onClick={() => setOpen(false)}
                className="rounded-sm border-b border-border px-2 py-3 text-body font-medium text-text transition-colors hover:text-accent"
              >
                {it.label}
              </Link>
            ))}
            {/* Only "Log in" here: the header keeps its visible free-check CTA while
                the menu is open, so a second in-panel CTA would be a duplicate. */}
            <div className="mt-2 flex flex-col gap-2">
              <Button asChild variant="ghost" fullWidth>
                <Link href="/login" onClick={() => setOpen(false)}>
                  Log in
                </Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
