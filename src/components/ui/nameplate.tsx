import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Nameplate — the stamped-plate chip for paper codes (`3A2`, `4B`). Hairline
 * border, four rivet dots in the corners, mono caps. It is an instrument label,
 * not a button: it carries no role and reads as plain text to assistive tech.
 * The rivets are decorative spans (aria-hidden).
 */
export interface NameplateProps {
  children: React.ReactNode;
  size?: 'sm' | 'md';
  tone?: 'light' | 'iron';
  className?: string;
}

const RIVETS = ['left-[3px] top-[3px]', 'right-[3px] top-[3px]', 'bottom-[3px] left-[3px]', 'bottom-[3px] right-[3px]'];

export function Nameplate({ children, size = 'md', tone = 'light', className }: NameplateProps) {
  return (
    <span
      data-nameplate=""
      data-tone={tone}
      className={cn(
        'relative inline-flex items-center justify-center whitespace-nowrap rounded-xs border font-mono font-semibold uppercase tabular-nums tracking-[0.08em]',
        size === 'sm' ? 'h-6 px-3 text-[11px]' : 'h-8 px-4 text-[13px]',
        tone === 'iron'
          ? 'border-iron-700 bg-iron-800 text-on-iron'
          : 'border-border-strong bg-surface-1 text-text',
        className,
      )}
    >
      {RIVETS.map((pos) => (
        <span
          key={pos}
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute h-[3px] w-[3px] rounded-full',
            tone === 'iron' ? 'bg-on-iron-muted' : 'bg-border-strong',
            pos,
          )}
        />
      ))}
      <span className="relative">{children}</span>
    </span>
  );
}
