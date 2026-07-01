'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { CONTENT_FACTS, formatCount } from '@/contracts';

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
    // ONE instrument panel — not a stack of disconnected floating text pills.
    // A single machined cast-iron card (bezel border + soft shadow) holds every
    // line of hero copy, so it reads as one deliberate surface over the video
    // rather than "text scattered on a background".
    <div className="max-w-xl rounded-2xl border border-on-iron/12 bg-[rgba(26,22,17,0.92)] px-6 py-8 shadow-[0_24px_60px_rgba(0,0,0,0.35)] backdrop-blur-sm sm:px-9 sm:py-10 lg:max-w-2xl lg:px-11 lg:py-12">
      <div className="flex flex-col items-start gap-5">
        {/* Nameplate legend — an instrument-panel label with a redline tick. */}
        <motion.span
          custom={0}
          variants={variants}
          initial="hidden"
          animate="visible"
          className="inline-flex items-center gap-2 font-mono text-label uppercase tracking-label text-on-iron-muted"
        >
          <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
          Canada&apos;s power-engineering academy
        </motion.span>

        <motion.h1
          custom={1}
          variants={variants}
          initial="hidden"
          animate="visible"
          // display-1 clamps at 40px — right for mobile, undersized against a
          // 1440px hero band (the blind panel: "lands softer"); lg gets real
          // display scale.
          className="font-serif text-display-1 font-semibold leading-tight text-white [text-wrap:balance] lg:text-[54px] lg:leading-[1.08]"
        >
          Pass your power engineering exam — or train{' '}
          {/* The one focal accent in the H1 (their hero color-pops its promise;
              an all-white headline has no eye magnet) — forge-bright + the
              founder's redline motif on the same word. */}
          <span className="relative whitespace-nowrap text-accent-bright">
            free
            {/* the redline motif — the line you clear */}
            <span
              aria-hidden="true"
              className="absolute -bottom-1 left-0 h-[3px] w-full rounded-full bg-danger"
            />
          </span>{' '}
          until you do.
        </motion.h1>

        <motion.p
          custom={2}
          variants={variants}
          initial="hidden"
          animate="visible"
          className="max-w-prose text-sub leading-[1.6] text-on-iron"
        >
          Meet the Chief — an AI instructor that reads every answer, finds your weak
          spots, and tells you honestly when you&apos;re ready to sit.
        </motion.p>

        {/* Full-width on mobile (their fold's CTA is an unmissable bar; ours was a
            small button) with the no-card objection killed INSIDE the button.
            Secondary = a demo invite pointing at our best asset (the interactive
            sample question), a stronger pull than "See the method". */}
        <motion.div
          custom={3}
          variants={variants}
          initial="hidden"
          animate="visible"
          className="mt-1 flex w-full flex-col items-stretch gap-3 sm:flex-row sm:items-center"
        >
          {/* flex-1 on sm+: the pair fills the panel's full width (the panel's own
              CTA row was the last "small button" complaint left in the 5-second
              test — A's bar-width CTA out-shouted ours). */}
          <Link
            href="/onboarding"
            className="inline-flex h-12 flex-1 items-center justify-center rounded-lg bg-accent px-6 font-semibold text-white shadow-accent transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron lg:h-14 lg:text-lg"
          >
            Start free — no card
          </Link>
          <Link
            href="#sample"
            className="inline-flex h-12 flex-1 items-center justify-center rounded-lg border border-on-iron/35 px-6 font-semibold text-on-iron transition-colors hover:border-on-iron/70 hover:bg-on-iron/5 hover:text-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron lg:h-14 lg:text-lg"
          >
            Try a sample question
          </Link>
        </motion.div>

        {/* Proof strip — the two hardest checkable numbers + the #1 pricing
            differentiator, machined INTO the panel as a mono readout (their hero
            floats stat cards; ours reads like a nameplate). Single source of
            truth via CONTENT_FACTS so the counts can never drift. */}
        <motion.div
          custom={4}
          variants={variants}
          initial="hidden"
          animate="visible"
          className="mt-2 flex w-full flex-col gap-3"
        >
          <div className="flex w-full items-stretch gap-5 border-t border-on-iron/15 pt-4">
            {[
              { value: formatCount(CONTENT_FACTS.questionCount), label: 'audited questions' },
              { value: formatCount(CONTENT_FACTS.lessonCount), label: 'guided lessons' },
              { value: '1 payment', label: 'yours until you pass' },
            ].map((s) => (
              <div key={s.label} className="flex flex-1 flex-col gap-1">
                <span className="whitespace-nowrap font-mono text-[15px] font-bold leading-none text-white sm:text-[17px]">
                  {s.value}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-label text-on-iron-muted">
                  {s.label}
                </span>
              </div>
            ))}
          </div>
          {/* Honest audience line (their version implies endorsement; ours states
              fact — SOPEEC standardization is exactly what the product targets). */}
          <p className="font-mono text-[11px] uppercase tracking-label text-on-iron-muted">
            For SOPEEC-standardized sittings — ABSA · TSSA · Technical Safety BC · TSASK &amp; more
          </p>
        </motion.div>
      </div>
    </div>
  );
}
