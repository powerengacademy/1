'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { checkDraw, useReducedMotionSafe } from '@/components/ui';
import { cn } from '@/lib/utils';

/**
 * AnswerCheckmark — the satisfying "lock-in" mark on a CORRECT answer. An emerald
 * disc with a checkmark whose path DRAWS in (the shared `checkDraw` variant, 240ms)
 * then settles — no confetti, no bounce. Used by the practice/exam question UIs as
 * the visual reward for getting it right.
 *
 * Reduced-motion-safe: when the user prefers reduced motion the check renders in
 * its final drawn state instantly (no path animation).
 *
 * (The OptionButton itself is a Phase-1 primitive we don't touch; this mark is
 * placed alongside the emerald-filled correct feedback so the eye lands on it.)
 */
export function AnswerCheckmark({ size = 22, className }: { size?: number; className?: string }) {
  const reduced = useReducedMotionSafe();
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-success text-text-on-accent',
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <motion.svg
        width={size * 0.62}
        height={size * 0.62}
        viewBox="0 0 24 24"
        fill="none"
        initial="hidden"
        animate="drawn"
      >
        <motion.path
          d="M5 12.5l4.2 4.3L19 7"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          variants={reduced ? undefined : checkDraw}
          // Reduced motion: render the final, fully-drawn path immediately.
          {...(reduced ? { style: { pathLength: 1, opacity: 1 } } : {})}
        />
      </motion.svg>
    </span>
  );
}
