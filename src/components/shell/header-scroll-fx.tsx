'use client';

import * as React from 'react';

/**
 * HeaderScrollFX — renders nothing; toggles `data-scrolled` on the marketing
 * header when the page crosses a 24px scroll threshold. One passive listener
 * wrapped in requestAnimationFrame; React state changes only on threshold
 * crossings, never per frame. The visual deltas live in the header's own
 * data-[scrolled=true] classes (opacity/shadow only — zero CLS).
 */
export function HeaderScrollFX({ headerId = 'marketing-header' }: { headerId?: string }) {
  React.useEffect(() => {
    const header = document.getElementById(headerId);
    if (!header) return;
    let scrolled = window.scrollY > 24;
    header.dataset.scrolled = String(scrolled);
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const next = window.scrollY > 24;
        if (next !== scrolled) {
          scrolled = next;
          header.dataset.scrolled = String(next);
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [headerId]);

  return null;
}
