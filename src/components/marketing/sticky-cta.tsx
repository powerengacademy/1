'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { PRICES_CAD } from '@/contracts';
import { FREE_CHECK_HREF, FREE_CHECK_LABEL } from './cta';

/**
 * Mobile-only bottom action bar (Fitts: the primary action in the thumb zone).
 * Appears once the hero's own CTA has scrolled away, and steps aside when the
 * page's closing CTA (any element with [data-final-cta]) is on screen, so there
 * is never a duplicate button in view. Hidden at md and up.
 */
export function StickyCta() {
  const [past, setPast] = React.useState(false);
  const [finalVisible, setFinalVisible] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setPast(window.scrollY > window.innerHeight * 0.8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    let observer: IntersectionObserver | null = null;
    const finals = document.querySelectorAll('[data-final-cta]');
    if (finals.length && typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver((entries) => {
        setFinalVisible(entries.some((e) => e.isIntersecting));
      });
      finals.forEach((el) => observer?.observe(el));
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      observer?.disconnect();
    };
  }, []);

  const shown = past && !finalVisible;

  return (
    <div
      aria-hidden={!shown}
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 border-t border-iron-700 bg-iron px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 transition-transform duration-200 motion-reduce:transition-none md:hidden',
        shown ? 'translate-y-0' : 'pointer-events-none translate-y-full',
      )}
    >
      <div className="flex items-center gap-3">
        <Link
          href={FREE_CHECK_HREF}
          tabIndex={shown ? 0 : -1}
          className="inline-flex h-12 flex-1 items-center justify-center rounded-btn bg-hivis text-[16px] font-semibold text-text hover:bg-hivis-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
        >
          {FREE_CHECK_LABEL}
        </Link>
        <Link
          href="/pricing"
          tabIndex={shown ? 0 : -1}
          className="inline-flex min-h-12 flex-col items-center justify-center px-1 text-center leading-tight text-on-iron underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright"
        >
          <span className="font-mono text-[15px] font-semibold tabular-nums">${PRICES_CAD.PRACTICE_MONTHLY}</span>
          <span className="text-[11px] text-on-iron-muted">a month</span>
        </Link>
      </div>
    </div>
  );
}
