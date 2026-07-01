'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useShell } from './shell-provider';

/**
 * AppMain — the shell's <main> scroll region. A thin client wrapper so the mobile
 * bottom padding tracks the immersive flag: non-immersive routes reserve space for
 * the fixed thumb-zone BottomNav (pb-24), immersive runners/tutor (where the nav is
 * suppressed) drop it (pb-8) so there's no dead gap under the content. Desktop is
 * always pb-8 (the rail is a side column, not a bottom bar).
 */
export function AppMain({ children }: { children: React.ReactNode }) {
  const { immersive } = useShell();
  return (
    <main
      id="main"
      tabIndex={-1}
      className={cn(
        'mx-auto w-full max-w-content flex-1 px-5 py-8 outline-none md:pb-8',
        immersive ? 'pb-8' : 'pb-24',
      )}
    >
      {children}
    </main>
  );
}
