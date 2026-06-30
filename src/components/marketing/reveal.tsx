'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  listContainer,
  listItem,
  reduce,
  useReducedMotionSafe,
} from '@/components/ui';

/**
 * @module components/marketing/reveal
 * Marketing-only entrance motion. The public site is meant to feel ALIVE and
 * expressive (Visual Direction V2 §5.3): cards and sections fade-up in a gentle
 * stagger as they enter the viewport. This is presentational chrome that lives
 * OUTSIDE the shared `ui`/`shell` libraries because it is marketing identity, not
 * a reusable app primitive.
 *
 * Both components are reduced-motion-safe: under `prefers-reduced-motion` every
 * variant resolves to its final state instantly (via `reduce(...)`), so content
 * is always fully visible and never gated behind an animation.
 */

type RevealGroupProps = React.ComponentPropsWithoutRef<typeof motion.div> & {
  /** Trigger the stagger as the group scrolls into view (default true). */
  inView?: boolean;
};

/**
 * Wraps a set of `<Reveal>` children and orchestrates a 60ms stagger between
 * them. Drop it around a grid/list whose children should rise in sequence.
 */
export function RevealGroup({
  children,
  inView = true,
  ...rest
}: RevealGroupProps) {
  const reduced = useReducedMotionSafe();
  const variants = reduced ? reduce(listContainer) : listContainer;

  const viewProps = inView
    ? ({ whileInView: 'enter', viewport: { once: true, amount: 0.2 } } as const)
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
};

/**
 * A single fade-up item. Inside a `<RevealGroup>` it inherits the parent's
 * staggered timeline; with `standalone` it reveals itself on scroll-in.
 */
export function Reveal({ children, standalone = false, ...rest }: RevealProps) {
  const reduced = useReducedMotionSafe();
  const variants = reduced ? reduce(listItem) : listItem;

  const selfProps = standalone
    ? ({
        initial: 'initial',
        whileInView: 'enter',
        viewport: { once: true, amount: 0.3 },
      } as const)
    : {};

  return (
    <motion.div variants={variants} {...selfProps} {...rest}>
      {children}
    </motion.div>
  );
}
