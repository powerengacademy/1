'use client';

import type { Transition, Variants } from 'framer-motion';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

/**
 * @module components/ui/motion
 * The SHARED Framer Motion language for the whole app (V2 "Animated" layer).
 * Every page/module imports its variants from here so motion feels coherent —
 * one ease, one spring, one stagger, the same chunk/page transition everywhere.
 *
 * Token parity (globals.css):
 *   --motion-fast 140ms · --motion 220ms · --motion-slow 420ms
 *   --ease cubic-bezier(.2,.8,.2,1) · spring stiffness 260 / damping 24
 *
 * REDUCED MOTION: every consumer must gate animation on `useReducedMotionSafe`
 * and fall back to the instant final state. Two helpers make that trivial:
 *   - `useReducedMotionSafe()` (re-exported here) → boolean.
 *   - `reduce(variants)` → strips transitions so variants resolve instantly.
 * Prefer passing `INSTANT` as the transition, or guarding `animate`/`initial`,
 * when you need per-component control.
 */

export { useReducedMotionSafe };

/** Cubic-bezier easing tuple — matches globals.css --ease. */
export type Bezier = [number, number, number, number];

/** Confident ease that settles clean (most UI). Matches --ease. */
export const EASE: Bezier = [0.2, 0.8, 0.2, 1];

/** Durations in SECONDS (Framer uses seconds; globals.css mirrors them in ms). */
export const DURATION = {
  fast: 0.14, // --motion-fast — tap / hover
  base: 0.22, // --motion — selections, reveals
  slow: 0.42, // --motion-slow — page / section transitions
} as const;

/** Default stagger between list children (60ms). */
export const STAGGER = 0.06;

/** Spring for gauges, milestone pops, count-ups (slight overshoot). */
export const SPRING: Transition = { type: 'spring', stiffness: 260, damping: 24 };

/** A near-instant transition — the reduced-motion fallback for any variant. */
export const INSTANT: Transition = { duration: 0 };

/**
 * Strip every nested `transition` from a variants object so it resolves to its
 * final state immediately. Use under prefers-reduced-motion:
 *   const reduced = useReducedMotionSafe();
 *   <motion.div variants={reduced ? reduce(fadeRise) : fadeRise} … />
 */
export function reduce(variants: Variants): Variants {
  const out: Variants = {};
  for (const [key, value] of Object.entries(variants)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const { transition: _drop, ...rest } = value as Record<string, unknown>;
      void _drop;
      out[key] = { ...rest, transition: INSTANT } as Variants[string];
    } else {
      out[key] = value as Variants[string];
    }
  }
  return out;
}

/* ----------------------------------------------------------------------------
 * TAP / PRESS — every button & pressable target.
 * Use as: <motion.button whileTap="tap" variants={tapPress} whileHover="hover">
 * or pull the literals directly for whileTap/whileHover props.
 * ------------------------------------------------------------------------- */
export const tapPress: Variants = {
  rest: { scale: 1 },
  hover: { scale: 1, transition: { duration: DURATION.fast, ease: EASE } },
  tap: { scale: 0.97, transition: { duration: DURATION.fast, ease: EASE } },
};

/** Convenience literals for `whileTap` / `whileHover` on simple elements. */
export const pressTap = { scale: 0.97 } as const;
export const liftHover = { y: -2 } as const;

/* ----------------------------------------------------------------------------
 * OPTION SELECT (questions) — smooth indigo select (no snap).
 * The color/border wash is CSS (token transition); this carries the subtle
 * settle on selection.
 * ------------------------------------------------------------------------- */
export const optionSelect: Variants = {
  idle: { scale: 1 },
  selected: { scale: 1, transition: { duration: DURATION.base, ease: EASE } },
  tap: { scale: 0.99, transition: { duration: DURATION.fast, ease: EASE } },
};

/* ----------------------------------------------------------------------------
 * CORRECT / WRONG FEEDBACK — a satisfying lock-in (correct), a calm settle
 * (wrong). NO confetti, NO red flash/shake (per V2 §4).
 * ------------------------------------------------------------------------- */
export const feedback: Variants = {
  initial: { opacity: 0, y: 4 },
  correct: { opacity: 1, y: 0, transition: SPRING },
  wrong: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE } },
};

/** A checkmark path that DRAWS in on a correct answer (240ms). */
export const checkDraw: Variants = {
  hidden: { pathLength: 0, opacity: 0 },
  drawn: {
    pathLength: 1,
    opacity: 1,
    transition: { pathLength: { duration: 0.24, ease: EASE }, opacity: { duration: 0.08 } },
  },
};

/* ----------------------------------------------------------------------------
 * CHUNK / PAGE TRANSITION — cross-fade + rise 8–12px in (kills the hard snap
 * between lesson chunks / route changes). Use with <AnimatePresence mode="wait">.
 * ------------------------------------------------------------------------- */
export const pageTransition: Variants = {
  initial: { opacity: 0, y: 10 },
  enter: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.slow, ease: EASE, when: 'beforeChildren', staggerChildren: STAGGER },
  },
  exit: { opacity: 0, y: -8, transition: { duration: DURATION.base, ease: EASE } },
};

/** Alias — same feel for an individual lesson chunk swap. */
export const chunkTransition = pageTransition;

/* ----------------------------------------------------------------------------
 * STAGGERED LIST — cards/rows fade-up on load (60ms stagger) so a surface feels
 * alive, not static. Apply `listContainer` to the wrapper + `listItem` to each.
 * ------------------------------------------------------------------------- */
export const listContainer: Variants = {
  initial: {},
  enter: { transition: { staggerChildren: STAGGER, when: 'beforeChildren' } },
};

export const listItem: Variants = {
  initial: { opacity: 0, y: 12 },
  enter: { opacity: 1, y: 0, transition: { duration: DURATION.slow, ease: EASE } },
  exit: { opacity: 0, y: -6, transition: { duration: DURATION.base, ease: EASE } },
};

/* ----------------------------------------------------------------------------
 * GAUGE / RING SWEEP — spring with ~3% overshoot then settle; the mono number
 * counts up in sync. `gaugeSpring` drives the arc; `useCountUp` animates the
 * readout. Both reduced-motion-safe (count-up jumps to the final value).
 * ------------------------------------------------------------------------- */
export const gaugeSpring: Transition = { type: 'spring', stiffness: 260, damping: 24 };

export const milestonePop: Variants = {
  initial: { opacity: 0, scale: 0.8, y: 8 },
  enter: { opacity: 1, scale: 1, y: 0, transition: SPRING },
};

/* ----------------------------------------------------------------------------
 * NAV ACTIVE INDICATOR — the indigo pill/underline that SLIDES between items.
 * Drive a shared `layoutId` element with this spring so it glides on route
 * change. (Consumers render the indicator with `layoutId="nav-active"`.)
 * ------------------------------------------------------------------------- */
export const navIndicator: Transition = { type: 'spring', stiffness: 380, damping: 32 };

/** The shared layoutId for the sliding nav indicator (use consistently). */
export const NAV_INDICATOR_LAYOUT_ID = 'nav-active-indicator';
