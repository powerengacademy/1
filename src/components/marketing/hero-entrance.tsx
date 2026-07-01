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
    <div className="flex flex-col items-start gap-7 [text-shadow:0_2px_16px_rgba(0,0,0,0.55)]">
      {/* Nameplate legend — an instrument-panel label with a redline tick. */}
      <motion.span
        custom={0}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="inline-flex items-center gap-2.5 rounded bg-[rgba(26,22,17,0.66)] px-2.5 py-1.5 font-mono text-label uppercase tracking-label text-on-iron"
      >
        <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
        {"Canada's Power Engineering Academy · Be Prepared. Be Confident."}
      </motion.span>

      <motion.h1
        custom={1}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="max-w-2xl font-serif text-display-1 font-semibold leading-tight text-white"
      >
        {/* Each LINE of the headline sits on its own cast-iron fill (box-decoration-clone),
            so the biggest, most important copy is never floating on a bright video frame. */}
        <span className="box-decoration-clone rounded-md bg-[rgba(26,22,17,0.84)] px-3 py-1 leading-[1.6] [-webkit-box-decoration-break:clone]">
          Pass your power engineering exam — or keep training{' '}
          <span className="relative whitespace-nowrap">
            free
            {/* the redline motif — the line you clear */}
            <span
              aria-hidden="true"
              className="absolute -bottom-1 left-0 h-[3px] w-full rounded-full bg-danger"
            />
          </span>{' '}
          until you do.
        </span>
      </motion.h1>

      <motion.p
        custom={2}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="max-w-prose text-sub leading-[2.1]"
      >
        <span className="box-decoration-clone rounded bg-[rgba(26,22,17,0.74)] px-2 py-1 text-on-iron [-webkit-box-decoration-break:clone]">
          Meet the Chief — a real AI instructor that reads every answer, hunts your weak
          spots, and drills them until they hold. Around it: guided lessons, adaptive tests,
          spaced review that makes it stick, and full mock exams — with a readiness gauge
          that tells you honestly when you&apos;re ready to sit. One payment, and access
          until you pass.
        </span>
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
          className="inline-flex h-12 items-center justify-center rounded-lg bg-accent px-6 font-semibold text-white shadow-accent transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
        >
          Start free
        </Link>
        <Link
          href="#method"
          className="inline-flex h-12 items-center justify-center rounded-lg border border-on-iron/35 px-6 font-semibold text-on-iron transition-colors hover:border-on-iron/70 hover:bg-on-iron/5 hover:text-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
        >
          See the method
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
