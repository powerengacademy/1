'use client';

import type { Transition, Variants } from 'framer-motion';
import { EASE, DURATION, STAGGER, SPRING, INSTANT, reduce, useReducedMotionSafe, type Bezier } from '@/components/ui';

/**
 * @module components/marketing/motion
 * The FORGE marketing motion vocabulary — the marketing layer over the app-wide
 * base tokens in components/ui/motion (imported, never forked).
 *
 * Governing metaphor: everything moves like MACHINED STEEL — driven hard,
 * damped hard, settling dead. No consumer bounce, no float. A plate is pressed
 * into place; a heading is engraved; a stamp lands and stops. Heat (accent) is
 * always the LAST thing to arrive in a sequence — the eye lands on the money.
 *
 * Laws (enforced by review + the snapshot test):
 * - transform/opacity ONLY. Blur halos are pre-blurred elements whose opacity animates.
 * - once:true for all scroll choreography; nothing replays on scroll-up.
 * - reduced motion: every variant resolves to its exact final state (reduce());
 *   keyframed variants have explicit *_REDUCED finals the components apply.
 * - Nothing above the fold is whileInView-gated (SSR paints initial styles).
 * - Counts may roll; MONEY NEVER ANIMATES (a rolling price reads as a slot machine).
 */

export { EASE, DURATION, STAGGER, SPRING, INSTANT, reduce, useReducedMotionSafe };
export type { Bezier };

/* ---------------------------------------------------------------- eases */
/** General machine motion (= the app-wide --ease). */
export const EASE_MACHINE: Bezier = [0.2, 0.8, 0.2, 1];
/** Heavy tool: fast strike, long damped settle (plates, engraving). */
export const EASE_PRESS: Bezier = [0.16, 1, 0.3, 1];
/** Accelerates then stops DEAD (stamp descent). */
export const EASE_LAND: Bezier = [0.42, 0, 0.05, 1];

/* -------------------------------------------------------------- springs */
/** ζ≈1.03 — zero visible overshoot. Plate settles, releases, nav. */
export const SPRING_MACHINED: Transition = { type: 'spring', stiffness: 340, damping: 36, mass: 0.9 };
/** ζ≈0.73 — ONE physical overshoot. Instruments ONLY (matches GaugeDial). */
export const SPRING_NEEDLE: Transition = { type: 'spring', stiffness: 120, damping: 16 };

/* ------------------------------------------------- durations + distances */
export const T = {
  press: 0.09,
  fast: 0.14,
  base: 0.22,
  reveal: 0.42,
  engrave: 0.5,
  plate: 0.55,
  iron: 0.62,
  draw: 0.45,
  fill: 0.8,
} as const;

export const D = { engraveY: 14, plateY: 18, ledgerY: 10, ironY: 20 } as const;

/* ------------------------------------------------------ viewport presets */
/** Short text blocks. */
export const VIEW_HEADING = { once: true, amount: 0.6 } as const;
/** Single cards / figures. */
export const VIEW_SOLO = { once: true, amount: 0.3 } as const;
/** Groups — NEVER higher (tall-grid mobile stall class of bug). */
export const VIEW_GRID = { once: true, amount: 0.15, margin: '0px 0px -10% 0px' } as const;

/* ------------------------------------------------------- the vocabulary */
/** Headings, eyebrows, prose blocks — a chisel strike settling into the plate. */
export const engraveIn: Variants = {
  initial: { opacity: 0, y: D.engraveY },
  enter: { opacity: 1, y: 0, transition: { duration: T.engrave, ease: EASE_PRESS } },
};

/** Cards ("plates"). Rigid steel: translate+fade only — plates never inflate.
 *  `custom` (number, seconds) adds a machined delay (featured-lands-last). */
export const plateRise: Variants = {
  initial: { opacity: 0, y: D.plateY },
  enter: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: T.plate, ease: EASE_PRESS, delay },
  }),
};

/** The on-iron variant for children INSIDE bg-iron bands — same shape, more mass. */
export const ironRise: Variants = {
  initial: { opacity: 0, y: D.ironY },
  enter: { opacity: 1, y: 0, transition: { duration: T.iron, ease: EASE_PRESS } },
};

/** Ledger container — rows ruled into the book top→bottom. */
export const ledgerCascade: Variants = {
  initial: {},
  enter: { transition: { staggerChildren: 0.08, when: 'beforeChildren' } },
};

/** One ledger row. */
export const ledgerRow: Variants = {
  initial: { opacity: 0, y: D.ledgerY },
  enter: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE_MACHINE } },
};

/** Grid container for plates. Total intro must stay ≤ ~0.9s: stagger tightens
 *  for big grids. */
export const plateCascade = (n = 4): Variants => ({
  initial: {},
  enter: { transition: { staggerChildren: n > 6 ? 0.05 : 0.07, when: 'beforeChildren' } },
});

/** Rules/underlines struck with a straightedge (see <RedlineDraw>). The 0.15
 *  delay lets the parent text land first — a rule is drawn UNDER something. */
export const redlineDraw: Variants = {
  initial: { scaleX: 0 },
  enter: { scaleX: 1, transition: { duration: T.draw, ease: EASE_MACHINE, delay: 0.15 } },
};

/** A panel lamp striking on: flickers ONCE at ignition then holds.
 *  Budget: max ONE blink per section. */
export const annunciatorBlink: Variants = {
  initial: { opacity: 0 },
  enter: { opacity: [0, 1, 0.55, 1], transition: { duration: 0.5, times: [0, 0.35, 0.55, 1], ease: 'linear' } },
};
/** Reduced-motion final for the keyframed blink (reduce() can't strip keyframes). */
export const ANNUNCIATOR_REDUCED = { opacity: 1 } as const;

/** THE guarantee stamp — descends fast, compresses on contact, settles dead.
 *  Used exactly ONCE on the site (scarcity is what makes a stamp a ceremony). */
export const stampLand: Variants = {
  initial: { opacity: 0, scale: 1.45, rotate: -1.5 },
  enter: {
    opacity: [0, 1, 1],
    scale: [1.45, 0.98, 1],
    rotate: [-1.5, 0, 0],
    transition: { duration: 0.5, times: [0, 0.7, 1], ease: EASE_LAND },
  },
};
/** Reduced-motion final for the keyframed stamp. */
export const STAMP_REDUCED = { opacity: 1, scale: 1, rotate: 0 } as const;

/** Decorative linear heat bars (readiness strips): scaleX 0→1, origin left,
 *  always aria-hidden — a real number carries the value. */
export const heatFill: Variants = {
  initial: { scaleX: 0 },
  enter: { scaleX: 1, transition: { duration: T.fill, ease: EASE_MACHINE } },
};
