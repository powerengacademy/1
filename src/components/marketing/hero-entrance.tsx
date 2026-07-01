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
      <motion.span
        custom={0}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="inline-flex items-center rounded-full border border-accent/30 bg-accent/10 px-4 py-1.5 font-mono text-label uppercase tracking-label text-accent-bright"
      >
        {"Canada's power-engineering academy"}
      </motion.span>

      <motion.h1
        custom={1}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="max-w-2xl font-serif text-display-1 font-semibold leading-tight text-white"
      >
        Learn power engineering.{' '}
        <span className="text-accent-bright">Pass the SOPEEC exam.</span>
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
          className="inline-flex h-12 items-center justify-center rounded-lg bg-accent px-6 font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
        >
          Begin your training
        </Link>
        <Link
          href="/pricing"
          className="inline-flex h-12 items-center justify-center rounded-lg border border-iron-700 px-6 font-semibold text-on-iron-muted transition-colors hover:border-iron-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
        >
          See pricing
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
