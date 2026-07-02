'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

/**
 * @module components/marketing/site-splash
 * The branded front-door moment (#27): on the FIRST load of a session the wordmark
 * pulses while "Your ticket to success" wipes in and a thin indigo->green bar fills.
 *
 * Snappy + honest: the bar ramps toward 90% and SNAPS to 100% the instant the page
 * actually finishes loading (window 'load'), so it coincides with real loading
 * rather than a fixed timer; it then dismisses after a short minimum so it reads as
 * a beat, not a flash. Hard-capped so it can never trap. Shows once per session,
 * dismissible (tap / Esc), motion-safe. On exit it drops pointer-events immediately
 * so it never intercepts a click on the header beneath it.
 */

const KEY = 'pep:splash:v1';
const MIN_MS = 480; // minimum on-screen so the bar completion is visible
const MAX_MS = 1800; // hard cap — never trap, even if 'load' never fires

export function SiteSplash() {
  const reduced = useReducedMotionSafe();
  const [show, setShow] = React.useState(false);
  const [progress, setProgress] = React.useState(0);

  // DECIDE once (StrictMode-safe): the first run claims the session flag and
  // shows; the double-invoked second run sees the flag and returns — but the
  // dismissal machinery lives in the effect BELOW, keyed on `show`, so it is
  // always (re)scheduled while the splash is visible. The old single-effect
  // version armed the timers in run one, had them swept by the StrictMode
  // cleanup, and early-returned in run two — a splash with no cap, trapped
  // forever in dev.
  React.useEffect(() => {
    try {
      if (sessionStorage.getItem(KEY) === '1') return;
      sessionStorage.setItem(KEY, '1');
    } catch {
      // private mode — still shows once this load.
    }
    setShow(true);
  }, []);

  // DISMISS while shown: real-load snap, minimum beat, hard cap, Esc.
  React.useEffect(() => {
    if (!show) return;

    const start = performance.now();
    let raf = 0;
    let done = false;

    const finish = () => {
      if (done) return;
      done = true;
      setProgress(100); // snap the bar full to coincide with "loaded"
      const elapsed = performance.now() - start;
      window.setTimeout(() => setShow(false), Math.max(0, MIN_MS - elapsed));
    };

    // Ramp toward 90% while loading; finish() snaps to 100%.
    const tick = (now: number) => {
      const pctToward = Math.min(90, ((now - start) / MAX_MS) * 100);
      setProgress((p) => (p >= 100 ? p : Math.max(p, pctToward)));
      if (!done) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    // Complete on REAL page load; otherwise the hard cap.
    if (document.readyState === 'complete') {
      finish();
    } else {
      window.addEventListener('load', finish, { once: true });
    }
    const cap = window.setTimeout(finish, MAX_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShow(false);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(cap);
      window.removeEventListener('load', finish);
      window.removeEventListener('keydown', onKey);
    };
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="site-splash"
          role="status"
          aria-label="Power Eng Academy"
          className="fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center gap-6 bg-iron px-6"
          initial={false}
          // pointerEvents:none on exit so the fading overlay never swallows a click
          // on the header beneath it.
          exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: reduced ? 0 : 0.28 } }}
          onClick={() => setShow(false)}
        >
          <motion.span
            className="font-serif text-3xl font-semibold tracking-logo text-white sm:text-4xl"
            animate={reduced ? {} : { opacity: [0.7, 1, 0.7] }}
            transition={reduced ? {} : { duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          >
            Power Eng Academy
          </motion.span>

          <span className="block overflow-hidden">
            <motion.span
              className="block font-mono text-label uppercase tracking-label text-on-iron"
              initial={reduced ? false : { clipPath: 'inset(0 100% 0 0)' }}
              animate={{ clipPath: 'inset(0 0% 0 0)' }}
              transition={reduced ? { duration: 0 } : { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
            >
              Your ticket to success
            </motion.span>
          </span>

          <div className="h-1 w-48 overflow-hidden rounded-pill bg-white/15" aria-hidden="true">
            <div
              className="h-full rounded-pill transition-[width] duration-150 ease-out"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(to right, var(--color-accent-bright), var(--gauge-good))',
              }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
