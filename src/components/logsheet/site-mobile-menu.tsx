'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { PRICES_CAD } from '@/contracts';
import { LS_ROOT } from '@/lib/fonts/logsheet';
import { LS_NAV_ITEMS } from './nav-items';

/**
 * Mobile: a full-sheet menu (thumb-zone primary at the bottom). Portalled to the
 * `.ls` root so no ancestor (sticky header, filters, transforms) can become its
 * containing block and collapse it to a see-through strip.
 */
export function SiteMobileMenu() {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);
  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="ls-mobile-menu"
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 w-11 items-center justify-center border border-ls-ink text-ls-ink"
      >
        {open ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
        <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        <div
          id="ls-mobile-menu"
          className={`${LS_ROOT} fixed inset-x-0 bottom-0 top-16 z-50 flex flex-col overflow-y-auto border-t border-ls-ink bg-ls-paper`}
        >
          <nav aria-label="Mobile" className="flex flex-col">
            {[...LS_NAV_ITEMS, { href: '/login', label: 'Log in' }].map((it) => (
              <Link
                key={it.href}
                href={it.href}
                onClick={() => setOpen(false)}
                className="w-semi flex h-16 items-center border-b border-ls-rule px-5 text-[22px] font-semibold text-ls-ink"
              >
                {it.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto border-t border-ls-ink p-5">
            <Link
              href="/subscribe?plan=monthly"
              onClick={() => setOpen(false)}
              className="flex h-14 w-full items-center justify-between bg-ls-ink px-5 text-[17px] font-semibold text-ls-paper"
            >
              Get the bank <span className="readout text-[13px] text-ls-mark">${PRICES_CAD.PRACTICE_MONTHLY}/mo</span>
            </Link>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
