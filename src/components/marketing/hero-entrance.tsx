'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

/**
 * Animated hero content for the homepage dark section. Client component so
 * Framer Motion entrance animations run on mount (not scroll-triggered).
 * Reduced-motion: renders at final state immediately, no animation.
 */

const FADE_UP = (reduced: boolean) => ({
  hidden: reduced ? {} : { opacity: 0, y: 24 },
  visible: (i: number) =>
    reduced
      ? {}
      : {
          opacity: 1,
          y: 0,
          transition: { delay: i * 0.1, duration: 0.42, ease: [0.2, 0.8, 0.2, 1] },
        },
});

export function HeroEntrance() {
  const reduced = useReducedMotionSafe();
  const variants = FADE_UP(reduced);

  return (
    <div className="flex flex-col items-start gap-7">
      {/* Nameplate legend — an instrument-panel label with a redline tick. */}
      <motion.span
        custom={0}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="inline-flex items-center gap-2.5 font-mono text-label uppercase tracking-label text-on-iron-muted"
      >
        <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
        {"Canada's power-engineering academy"}
      </motion.span>

      <motion.h1
        custom={1}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="max-w-2xl font-serif text-display-1 font-semibold leading-tight text-white"
      >
        Get above the{' '}
        <span className="relative whitespace-nowrap">
          redline
          {/* the literal redline — the brand's own line, drawn under the word */}
          <span
            aria-hidden="true"
            className="absolute -bottom-1 left-0 h-[3px] w-full rounded-full bg-danger"
          />
        </span>
        .{' '}
        <span className="text-on-iron-muted">Pass your SOPEEC paper.</span>
      </motion.h1>

      <motion.p
        custom={2}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="max-w-prose text-sub text-on-iron-muted"
      >
        Not another question bank — an adaptive instructor built by a team of power
        engineers and learning scientists. It reads what you get wrong, drills your weak
        spots with spaced repetition and active recall, and tracks your true
        exam-readiness in real time. Reviewed by a 1st-class chief. Access until you pass.
      </motion.p>

      <motion.div
        custom={3}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="flex flex-wrap items-center gap-3"
      >
        <Link
          href="/onboarding"
          className="inline-flex h-12 items-center justify-center rounded-lg bg-accent px-6 font-semibold text-white shadow-accent transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
        >
          Begin your training
        </Link>
        <Link
          href="#method"
          className="inline-flex h-12 items-center justify-center rounded-lg border border-iron-700 px-6 font-semibold text-on-iron transition-colors hover:border-on-iron-muted hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
        >
          See how it works
        </Link>
      </motion.div>

      <motion.p
        custom={4}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="text-[14px] text-on-iron-muted"
      >
        Free to begin · no card required.
      </motion.p>
    </div>
  );
}
