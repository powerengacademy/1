'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { EASE_MACHINE, T, VIEW_SOLO, useReducedMotionSafe } from './motion';

/**
 * RedlineDraw — a decorative rule struck with a straightedge (scaleX/scaleY
 * 0→1). Purely presentational (aria-hidden); the caller supplies size/color via
 * className (e.g. "h-[3px] w-full bg-danger"). Reduced motion: full rule,
 * instantly. Trigger on scroll-into-view (default) or on mount.
 */
export function RedlineDraw({
  className,
  origin = 'left',
  onMount = false,
  delay = 0.15,
}: {
  className?: string;
  /** Which edge the rule grows from. */
  origin?: 'left' | 'top';
  /** Fire on mount (above-the-fold use) instead of scroll-into-view. */
  onMount?: boolean;
  /** Seconds — lets the parent text land first. */
  delay?: number;
}) {
  const reduced = useReducedMotionSafe();
  const axis = origin === 'top' ? 'scaleY' : 'scaleX';

  if (reduced) {
    return <div aria-hidden="true" className={className} />;
  }

  const trigger = onMount
    ? ({ animate: { [axis]: 1 } } as const)
    : ({ whileInView: { [axis]: 1 }, viewport: VIEW_SOLO } as const);

  return (
    <motion.div
      aria-hidden="true"
      className={cn(className, origin === 'top' ? 'origin-top' : 'origin-left')}
      initial={{ [axis]: 0 }}
      transition={{ duration: T.draw, ease: EASE_MACHINE, delay }}
      {...trigger}
    />
  );
}
