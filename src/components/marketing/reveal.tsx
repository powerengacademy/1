'use client';

import * as React from 'react';
import { motion, type Variants } from 'framer-motion';
import {
  listContainer,
  listItem,
  reduce,
  useReducedMotionSafe,
} from '@/components/ui';
import {
  engraveIn,
  ironRise,
  ledgerCascade,
  ledgerRow,
  plateCascade,
  plateRise,
  VIEW_GRID,
  VIEW_SOLO,
} from './motion';

/**
 * @module components/marketing/reveal
 * Marketing-only entrance motion. The public site is meant to feel ALIVE and
 * expressive: cards and sections rise in a machined stagger as they enter the
 * viewport. Lives OUTSIDE the shared `ui`/`shell` libraries because it is
 * marketing identity, not a reusable app primitive.
 *
 * FORGE vocabulary (motion.ts) rides in via the `variant` prop; the default
 * ('rise') is the original listItem so every existing call site renders
 * pixel-identically. Reduced-motion-safe throughout: every variant resolves to
 * its final state instantly, content is never gated behind an animation.
 */

export type MotionVariant = 'rise' | 'plate' | 'engrave' | 'ledger' | 'iron';

const CHILD_VARIANTS: Record<MotionVariant, Variants> = {
  rise: listItem,
  plate: plateRise,
  engrave: engraveIn,
  ledger: ledgerRow,
  iron: ironRise,
};

function containerFor(variant: MotionVariant, count?: number): Variants {
  if (variant === 'ledger') return ledgerCascade;
  if (variant === 'plate' || variant === 'iron') return plateCascade(count ?? 4);
  return listContainer;
}

type RevealGroupProps = React.ComponentPropsWithoutRef<typeof motion.div> & {
  /** Trigger the stagger as the group scrolls into view (default true). */
  inView?: boolean;
  /** FORGE vocabulary for the group's children (default: original rise). */
  variant?: MotionVariant;
  /** Child count — big grids (>6) get a tighter stagger so intros stay ≤~0.9s. */
  count?: number;
};

/**
 * Wraps a set of `<Reveal>` children and orchestrates the stagger between
 * them. Drop it around a grid/list whose children should rise in sequence.
 */
export function RevealGroup({
  children,
  inView = true,
  variant = 'rise',
  count,
  ...rest
}: RevealGroupProps) {
  const reduced = useReducedMotionSafe();
  const container = containerFor(variant, count);
  const variants = reduced ? reduce(container) : container;

  const viewProps = inView
    ? ({ whileInView: 'enter', viewport: variant === 'rise' ? { once: true, amount: 0.2 } : VIEW_GRID } as const)
    : ({ animate: 'enter' } as const);

  return (
    <motion.div initial="initial" variants={variants} {...viewProps} {...rest}>
      {children}
    </motion.div>
  );
}

type RevealProps = React.ComponentPropsWithoutRef<typeof motion.div> & {
  /**
   * When true, this item animates on its own (independent of a RevealGroup) as it
   * scrolls into view. Leave false when nested inside a RevealGroup, which drives
   * the stagger for it.
   */
  standalone?: boolean;
  /** FORGE vocabulary for this item (default: original rise). */
  variant?: MotionVariant;
  /** Featured plates land LAST — a +0.12s machined delay (plate variant only). */
  featured?: boolean;
};

/**
 * A single fade-up item. Inside a `<RevealGroup>` it inherits the parent's
 * staggered timeline; with `standalone` it reveals itself on scroll-in.
 */
export function Reveal({
  children,
  standalone = false,
  variant = 'rise',
  featured = false,
  ...rest
}: RevealProps) {
  const reduced = useReducedMotionSafe();
  const base = CHILD_VARIANTS[variant];
  const variants = reduced ? reduce(base) : base;

  const selfProps = standalone
    ? ({
        initial: 'initial',
        whileInView: 'enter',
        viewport: variant === 'rise' ? { once: true, amount: 0.3 } : VIEW_SOLO,
      } as const)
    : {};

  return (
    <motion.div
      variants={variants}
      custom={featured ? 0.12 : 0}
      {...selfProps}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
