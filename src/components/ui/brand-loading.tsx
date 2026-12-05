'use client';

import { motion } from 'framer-motion';
import { EASE, useReducedMotionSafe } from './motion';

/**
 * @module components/ui/brand-loading
 * The premium, branded loading moment for the main app shell (the authenticated
 * app's route-level Suspense fallback). Distinct from the generic `LoadingState`
 * (a small spinner + label) used by in-page route loaders — this is the
 * full "entering Power Eng Academy" beat.
 *
 * Motion (V2 "animated" layer; reuses the shared EASE; all reduced-motion-safe):
 *  - The "Power Eng Academy" wordmark breathes with a calm, infinite PULSE
 *    (opacity 1 ↔ 0.7, scale 1 ↔ 0.98, ~1.6s ease-in-out) — present immediately,
 *    no entrance.
 *  - The tagline rises in just after (opacity 0 → 1, y 8 → 0, ~0.3s, slight
 *    delay) as a quieter supporting line.
 *  - Under prefers-reduced-motion both render in their FINAL state, static —
 *    no pulse, no rise.
 *
 * A11y: role="status" + aria-busy with an sr-only "Loading…" announcement; the
 * decorative wordmark/tagline are aria-hidden so screen readers hear one clean
 * loading cue (matches the `LoadingState` vocabulary).
 */
export function BrandLoading() {
  const reduced = useReducedMotionSafe();

  return (
    <div role="status" aria-busy="true" className="grid min-h-[60vh] place-items-center">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="flex flex-col items-center gap-2 text-center">
        {/* Wordmark — a calm, infinite breathing pulse; present immediately, no entrance. */}
        <motion.div
          className="flex items-center gap-2.5"
          animate={reduced ? undefined : { opacity: [1, 0.7, 1], scale: [1, 0.98, 1] }}
          transition={reduced ? undefined : { duration: 1.6, ease: 'easeInOut', repeat: Infinity }}
        >
          <span className="inline-block h-3 w-3 rounded-[2px] border-[1.5px] border-text bg-hivis" aria-hidden="true" />
          <span className="font-serif text-3xl font-semibold tracking-logo text-text">
            Power Eng Academy
          </span>
        </motion.div>

        {/* Tagline — a supporting line that follows the wordmark in. */}
        <motion.p
          className="text-sm font-normal text-text-muted"
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={reduced ? undefined : { opacity: 1, y: 0 }}
          transition={reduced ? undefined : { duration: 0.3, ease: EASE, delay: 0.2 }}
        >
          Your ticket to success
        </motion.p>
      </div>
    </div>
  );
}
