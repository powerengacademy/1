'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GaugeDial, SPRING, useReducedMotionSafe } from '@/components/ui';

/**
 * @module components/marketing/hero-gauge
 * The landing hero's signature instrument — a LIVING demo of the readiness engine.
 * It climbs slowly 0 -> 100 while cycling the things the engine reads (topics, mock
 * exams, practice), FLASHES "Minimum pass mark" as it crosses 65, keeps cycling, and
 * lands on "Exam Ready!" at 100, then loops. Illustrative (not a real learner's
 * number). Reduced-motion: a static, fully-ready dial with no loop.
 */

/** What the engine is "reading" as the dial climbs — topics + mocks + practice. */
const READS = [
  'Thermodynamics',
  'Boiler construction',
  'Practice sessions',
  'Safety valves & fittings',
  'Boiler operation',
  'Mock exam results',
  'Pumps & compressors',
  'Heat transfer',
  'Practice sessions',
  'Plant auxiliaries',
  'Water treatment',
  'Mock exam results',
  'Electrical systems',
  'Codes & regulations',
] as const;

const PASS = 65;
const CLIMB_MS = 11000; // slow, deliberate 0 -> 100
const HOLD_MS = 2400; // pause on "Exam Ready!" before looping

export function HeroGauge() {
  const reduced = useReducedMotionSafe();
  const [value, setValue] = React.useState(reduced ? 100 : 0);
  const [readIdx, setReadIdx] = React.useState(reduced ? READS.length - 1 : 0);
  const [passFlash, setPassFlash] = React.useState(false);

  React.useEffect(() => {
    if (reduced) return;
    let raf = 0;
    let start = 0;
    let passShown = false;
    let flashTimer = 0;
    const loop = (now: number) => {
      if (!start) start = now;
      const elapsed = now - start;
      if (elapsed <= CLIMB_MS) {
        const v = Math.min(100, (elapsed / CLIMB_MS) * 100);
        setValue(v);
        setReadIdx(Math.min(READS.length - 1, Math.floor((v / 100) * READS.length)));
        if (v >= PASS && !passShown) {
          passShown = true;
          setPassFlash(true);
          flashTimer = window.setTimeout(() => setPassFlash(false), 1300);
        }
      } else if (elapsed <= CLIMB_MS + HOLD_MS) {
        setValue(100);
      } else {
        start = now;
        passShown = false;
        setValue(0);
        setReadIdx(0);
        setPassFlash(false);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(flashTimer);
    };
  }, [reduced]);

  const rounded = Math.round(value);
  const phase: 'reading' | 'pass' | 'ready' =
    rounded >= 100 ? 'ready' : passFlash ? 'pass' : 'reading';

  return (
    <motion.figure
      initial={reduced ? false : { opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={reduced ? { duration: 0 } : SPRING}
      className="relative mx-auto flex w-full max-w-[20rem] flex-col items-center gap-4"
    >
      {/* Soft forge halo behind the instrument. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 -z-10 rounded-pill bg-accent-soft blur-2xl"
      />

      <div className="flex w-full flex-col items-center gap-3 rounded-xl border border-accent-line bg-surface-1 p-6 shadow-raised">
        {/* Status — cycles what's being read, flashes PASS at 65, lands on READY.
            Decorative (aria-hidden): the cycling text would otherwise flood a screen
            reader; the figcaption below is the accessible description. */}
        <div className="flex h-7 items-center" aria-hidden="true">
          <AnimatePresence mode="wait">
            {phase === 'ready' ? (
              <motion.span
                key="ready"
                initial={reduced ? false : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="rounded-pill bg-success-soft px-3 py-1 font-mono text-micro font-semibold uppercase tracking-wide text-success-text"
              >
                Exam Ready!
              </motion.span>
            ) : phase === 'pass' ? (
              <motion.span
                key="pass"
                initial={reduced ? false : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="rounded-pill bg-accent-soft px-3 py-1 font-mono text-micro font-semibold uppercase tracking-wide text-accent"
              >
                Minimum pass mark cleared
              </motion.span>
            ) : (
              <motion.span
                key={`r-${readIdx}`}
                initial={reduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.25 }}
                className="font-mono text-micro uppercase tracking-wide text-text-muted"
              >
                Reading: {READS[readIdx]}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <GaugeDial
          value={value}
          size={200}
          summitValue={PASS}
          animate={false}
          live
          valueUnit="percent readiness"
          label="Exam readiness"
        />

        <figcaption className="text-center text-body text-text-secondary">
          Be confident in your readiness.{' '}
          <span className="font-medium text-text underline decoration-accent/60 decoration-2 underline-offset-2">
            Our adaptive engine tracks your readiness
          </span>{' '}
          across every lesson, answered question, and internal mock — pinpointing your
          weak spots and reinforcing them until they hold.{' '}
          <span className="text-text-muted">
            Illustrative — take the free placement and watch your needle land.
          </span>
        </figcaption>
      </div>
    </motion.figure>
  );
}
