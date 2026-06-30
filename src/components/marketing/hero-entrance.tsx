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
        className="inline-flex items-center rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 font-mono text-label uppercase tracking-label text-indigo-300"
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
        <span className="text-indigo-400">Pass the SOPEEC exam.</span>
      </motion.h1>

      <motion.p
        custom={2}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="max-w-prose text-sub text-slate-300"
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
          className="inline-flex h-12 items-center justify-center rounded-lg bg-indigo-600 px-6 font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A]"
        >
          Begin your training
        </Link>
        <Link
          href="/pricing"
          className="inline-flex h-12 items-center justify-center rounded-lg border border-slate-600 px-6 font-semibold text-slate-200 transition-colors hover:border-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A]"
        >
          See pricing
        </Link>
      </motion.div>

      <motion.p
        custom={4}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="text-[14px] text-slate-400"
      >
        Free to begin · no card required.
      </motion.p>
    </div>
  );
}
