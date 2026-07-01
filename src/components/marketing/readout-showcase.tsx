'use client';

import * as React from 'react';
import { RedlineReadout } from '@/components/ui';

/**
 * CALIBRATED S4 — the Readiness Readout showcase, including the trust move no
 * competitor ships: proof the number goes DOWN. Everything explicitly labeled
 * SAMPLE; a visitor's own needle stays UNMEASURED until the placement.
 */
export function ReadoutShowcase() {
  const [badDay, setBadDay] = React.useState(false);

  return (
    <div className="flex w-full flex-col gap-4">
      <RedlineReadout
        value={badDay ? 58 : 74}
        label={badDay ? 'NOT YET · 6 MORE MOCK SECTIONS TO GO' : 'READINESS · 4TH CLASS · SAMPLE'}
        ariaLabel="Sample readiness readout"
        zone={{ from: 80, to: 100, label: 'BOOK YOUR SITTING' }}
      />
      <button
        type="button"
        onClick={() => setBadDay((v) => !v)}
        aria-pressed={badDay}
        className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-lg border border-border bg-surface-1 px-4 font-mono text-[11px] uppercase tracking-label text-text-secondary transition-colors duration-fast hover:border-accent hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        {badDay ? 'Show the good week' : 'Show me a bad day'}
      </button>
    </div>
  );
}
