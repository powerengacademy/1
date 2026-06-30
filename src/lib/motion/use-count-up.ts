'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotionSafe } from './use-reduced-motion-safe';

/**
 * @module lib/motion/use-count-up
 * Animates a number from its previous value to `value` over `duration` ms with
 * an ease-out, so a mono readout counts up in sync with a gauge/ring sweep.
 * SSR-safe (renders the rounded target on the server / first paint) and
 * reduced-motion-safe (jumps straight to the final value). Returns the current
 * rounded display value.
 */
export function useCountUp(value: number, duration = 600): number {
  const reduced = useReducedMotionSafe();
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (reduced || typeof window === 'undefined' || !window.requestAnimationFrame) {
      setDisplay(value);
      fromRef.current = value;
      return;
    }
    const from = fromRef.current;
    const delta = value - from;
    if (delta === 0) return;
    const start = performance.now();
    const tick = (now: number): void => {
      const t = Math.min(1, (now - start) / duration);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + delta * eased);
      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration, reduced]);

  return Math.round(display);
}
