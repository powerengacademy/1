'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface LedgerSection {
  id: string;
  heading: string;
}

/**
 * SectionLedger — the anchored section nav for long trust documents (terms,
 * privacy). Plain same-page hash links (deep links and back-button work);
 * an IntersectionObserver scroll-spy lights the active row with a redline
 * tick (transform-only). Rendered lg+ as a sticky rail.
 */
export function SectionLedger({ sections }: { sections: LedgerSection[] }) {
  const [activeId, setActiveId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const targets = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);
    if (targets.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        }
      },
      { rootMargin: '-20% 0px -70% 0px' },
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav aria-label="On this page" className="flex flex-col gap-0.5">
      {sections.map((section, i) => {
        const active = section.id === activeId;
        return (
          <a
            key={section.id}
            href={`#${section.id}`}
            className={cn(
              'group relative flex items-baseline gap-2 rounded py-1.5 pl-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              'text-[13px] transition-colors',
              active ? 'text-text' : 'text-text-secondary hover:text-text',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-sm bg-danger transition-transform duration-200',
                active ? 'scale-y-100' : 'scale-y-0',
              )}
            />
            <span className="font-mono text-micro text-text-muted">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="min-w-0">{section.heading}</span>
          </a>
        );
      })}
    </nav>
  );
}
