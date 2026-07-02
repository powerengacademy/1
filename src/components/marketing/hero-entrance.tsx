'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { CONTENT_FACTS, formatCount } from '@/contracts';

/**
 * Hero copy block — REBUILT FROM ZERO (founder mandate: 10/10 first fold).
 *
 * The old composition — a translucent card floating over the video — was the
 * structural ceiling the blind panel kept hitting: a card caps type mass
 * (padding steals width) and caps contrast (the video bleeds through any
 * translucent fill). Copy now sits DIRECTLY on the cast-iron section at full
 * scale, like an engraved nameplate, not a floating widget:
 *
 *  - H1 at true display mass (up to 64px desktop, ~11vw mobile), with the
 *    entire payoff clause ("or train free until you do") in forge-bright as
 *    its own line-scale beat — the two-tone scan pattern that wins 5-second
 *    tests, in our palette.
 *  - Subhead leads with the CATEGORY ("An AI instructor that...") and lands
 *    on the name — a skimmer knows what the product is before who.
 *  - Full-width CTA bar on mobile; proof strip + regulator line below.
 *
 * Reduced-motion renders the final state immediately.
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
    <div className="flex max-w-2xl flex-col items-start gap-6">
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
        // 9.5vw (not 10.5): at 375px the extra line pushed the CTA below the
        // natural fold line — mass matters, but the button landing high matters more.
        className="font-serif text-[clamp(34px,9.5vw,48px)] font-semibold leading-[1.06] tracking-[-0.02em] text-white [text-wrap:balance] sm:text-[56px] lg:text-[64px]"
      >
        Pass your power engineering exam{' '}
        {/* The payoff clause is the weapon — one visual beat, all forge-bright,
            with the founder's redline under "free" (the line you clear). */}
        <span className="text-accent-bright">
          — or train{' '}
          <span className="relative whitespace-nowrap">
            free
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-0 h-[3px] w-full rounded-full bg-danger"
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
        className="max-w-xl text-sub leading-[1.6] text-on-iron"
      >
        An AI instructor that reads every answer, finds your weak spots, and won&apos;t call you
        ready until you&apos;ve proven it under the clock. Meet the Chief.
      </motion.p>

      <motion.div
        custom={3}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="flex w-full flex-col items-stretch gap-3 sm:max-w-xl sm:flex-row sm:items-center"
      >
        <Link
          href="/onboarding"
          className="inline-flex h-14 flex-1 items-center justify-center rounded-lg bg-accent px-6 text-lg font-semibold text-white shadow-accent transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
        >
          Start free — no card
        </Link>
        <Link
          href="#sample"
          className="inline-flex h-14 flex-1 items-center justify-center rounded-lg border border-on-iron/35 px-6 text-lg font-semibold text-on-iron transition-colors hover:border-on-iron/70 hover:bg-on-iron/5 hover:text-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
        >
          Try a sample question
        </Link>
      </motion.div>

      {/* Proof strip — machined mono readout on a hairline, engraved into the
          section rather than boxed in a card. Single source of truth counts. */}
      <motion.div
        custom={4}
        variants={variants}
        initial="hidden"
        animate="visible"
        className="mt-1 flex w-full max-w-xl flex-col gap-3"
      >
        <div className="flex w-full items-stretch gap-5 border-t border-on-iron/20 pt-4">
          {[
            { value: formatCount(CONTENT_FACTS.questionCount), label: 'audited questions' },
            { value: formatCount(CONTENT_FACTS.lessonCount), label: 'guided lessons' },
            { value: '1 payment', label: 'yours until you pass' },
          ].map((s) => (
            <div key={s.label} className="flex flex-1 flex-col gap-1">
              <span className="whitespace-nowrap font-mono text-[19px] font-bold leading-none text-white sm:text-[21px]">
                {s.value}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-label text-on-iron-muted">
                {s.label}
              </span>
            </div>
          ))}
        </div>
        <p className="font-mono text-[12px] uppercase tracking-label text-on-iron/80">
          For SOPEEC-standardized sittings — ABSA · TSSA · Technical Safety BC · TSASK &amp; more
        </p>
      </motion.div>
    </div>
  );
}
