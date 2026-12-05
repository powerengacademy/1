import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * PipeBand — a full-width section divider styled like an ANSI pipe marker: a
 * solid colour band, a short mono-caps label, and a flow arrow. The label is real
 * text (readable by assistive tech); the arrow is decorative (aria-hidden).
 * Tones: `hivis` (yellow band, ink text), `blueprint` (blueprint band, white
 * text), `iron` (control-room band, light text). All pairs clear WCAG AA.
 */
export interface PipeBandProps {
  label: string;
  tone?: 'hivis' | 'blueprint' | 'iron';
  className?: string;
}

const TONES: Record<NonNullable<PipeBandProps['tone']>, string> = {
  hivis: 'bg-hivis text-text',
  blueprint: 'bg-accent text-text-on-accent',
  iron: 'bg-iron text-on-iron',
};

export function PipeBand({ label, tone = 'hivis', className }: PipeBandProps) {
  return (
    <div
      data-pipe-band=""
      data-tone={tone}
      className={cn('flex h-10 w-full items-center gap-3 px-4 sm:px-6', TONES[tone], className)}
    >
      <span className="font-mono text-[13px] font-semibold uppercase tracking-[0.14em]">{label}</span>
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 48 12"
        className="h-3 w-12 shrink-0"
        fill="currentColor"
      >
        <rect x="0" y="4.5" width="38" height="3" />
        <path d="M36 0 L48 6 L36 12 Z" />
      </svg>
    </div>
  );
}
