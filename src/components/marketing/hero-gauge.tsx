'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { GaugeDial, SPRING, useReducedMotionSafe } from '@/components/ui';

/**
 * @module components/marketing/hero-gauge
 * The landing hero's signature instrument — a LIVING demo of the readiness engine.
 * It climbs slowly 0 -> 100 while cycling the things the engine reads (topics, mock
 * exams, practice), FLASHES "Readiness line cleared" as it crosses THE LINE (65),
 * keeps cycling, and lands on "Exam Ready!" at 100, then loops. It is a READINESS
 * dial (never a promised graded score). Illustrative (not a real learner's number).
 * A pause/play control satisfies WCAG 2.2.2 (auto-motion > 5s); reduced-motion is a
 * static, fully-ready dial with no loop and no control.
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
  const [paused, setPaused] = React.useState(false);
  // Elapsed within the current climb cycle — persisted across pause so play
  // RESUMES from the current needle position instead of snapping back to 0.
  const elapsedRef = React.useRef(0);

  React.useEffect(() => {
    if (reduced || paused) return;
    let raf = 0;
    let start = 0;
    let passShown = false;
    let flashTimer = 0;
    const loop = (now: number) => {
      if (!start) start = now - elapsedRef.current;
      const elapsed = now - start;
      elapsedRef.current = elapsed;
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
        elapsedRef.current = 0;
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
  }, [reduced, paused]);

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

      <div className="relative flex w-full flex-col items-center gap-3 rounded-xl border border-accent-line bg-surface-1 p-6 shadow-raised">
        {/* Plain-language instrument title (final 5-second panel: "THE LINE / 17 /
            READY" needed the paragraph below to decode — a dial must say what it
            measures ON the dial). */}
        <p className="font-semibold text-text">Your exam readiness</p>
        {/* Pause/Play — WCAG 2.2.2 control for the auto-climbing demo (>5s). Hidden
            under reduced-motion (there is no motion to pause). */}
        {!reduced && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play the readiness demo' : 'Pause the readiness demo'}
            className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface-2 text-text-muted transition-colors duration-fast hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
          </button>
        )}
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
                className="rounded-pill bg-accent-soft px-3 py-1 font-mono text-micro font-semibold uppercase tracking-wide text-accent-hover"
              >
                Readiness line cleared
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

        {/* Tighter caption; the honesty label is now action-first ("this one's a
            demo — watch YOURS land") instead of a punch-killing "Illustrative"
            footnote, and the faux-link underline styling is gone (it read as a
            broken hyperlink in the blind panel). */}
        <figcaption className="text-center text-body text-text-secondary">
          <span className="font-medium text-text">
            The engine reads every lesson, answer, and mock
          </span>{' '}
          — pinpointing weak spots and reinforcing them until they hold.{' '}
          <span className="text-text-muted">
            This dial&apos;s a demo. Take the free placement and watch yours land.
          </span>
        </figcaption>
      </div>
    </motion.figure>
  );
}
