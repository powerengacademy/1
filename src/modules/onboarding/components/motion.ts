'use client';

import * as React from 'react';
import type { Transition, Variants } from 'framer-motion';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { useHasMounted } from '@/lib/motion/use-has-mounted';

/** Re-export the shared motion hooks (one implementation app-wide). */
export { useReducedMotionSafe, useHasMounted };

/**
 * Move focus to an element on mount (WCAG 2.4.3 / 2.4.7). On every step
 * transition keyboard + screen-reader users would otherwise be reset to <body>;
 * pointing this at the new step's heading keeps focus order coherent. Uses
 * preventScroll so the focus move never yanks the viewport (the step already
 * mounts at the top). Returns the ref to attach to a `tabIndex={-1}` element.
 */
export function useFocusOnMount<T extends HTMLElement>(enabled = true): React.RefObject<T> {
  const ref = React.useRef<T>(null);
  React.useEffect(() => {
    if (enabled) ref.current?.focus({ preventScroll: true });
  }, [enabled]);
  return ref;
}

/** Cubic-bezier easing tuple (matches globals.css --ease). */
type Bezier = [number, number, number, number];

/**
 * @module modules/onboarding/components/motion
 * Shared motion language for the onboarding journey — ONE set of easings,
 * durations, and variants so every step transitions with the same feel
 * (coherence is the point of this redesign). All variants degrade to instant,
 * non-animated states under prefers-reduced-motion via useReducedMotionSafe.
 */

/** Matches the design-system ease (globals.css --ease / V2 tokens). */
export const EASE: Bezier = [0.2, 0.8, 0.2, 1];

/** Matches the design-system spring (V2: stiffness 260 / damping 24). */
export const SPRING: Transition = { type: 'spring', stiffness: 260, damping: 24 };

/** Step enter/exit: a calm rise + fade. */
export const stepVariants: Variants = {
  initial: { opacity: 0, y: 14 },
  enter: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: EASE, when: 'beforeChildren', staggerChildren: 0.06 },
  },
  exit: { opacity: 0, y: -10, transition: { duration: 0.22, ease: EASE } },
};

/** Children of a step rise in sequence (stagger driven by the parent). */
export const itemVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  enter: { opacity: 1, y: 0, transition: { duration: 0.36, ease: EASE } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.18, ease: EASE } },
};

/** A milestone popping onto the drawn path. */
export const milestoneVariants: Variants = {
  initial: { opacity: 0, scale: 0.8, y: 8 },
  enter: { opacity: 1, scale: 1, y: 0, transition: SPRING },
};
