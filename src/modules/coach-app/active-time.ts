'use client';
/**
 * Time actually spent studying, not time a screen was open. The clock runs between signs of
 * life (a tap, a key, a scroll, the pointer moving) and counts any one quiet stretch as at
 * most IDLE_CAP_MS: long enough to read a lesson or a figure, short enough that walking away
 * adds two minutes, not an hour. Time with the app in the background never counts.
 */
import { useCallback, useEffect, useRef } from 'react';

export const IDLE_CAP_MS = 120_000;
const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'] as const;

/** Returns a getter for the active milliseconds since the component mounted. */
export function useActiveTime(): () => number {
  const total = useRef(0);
  const last = useRef<number | null>(null);

  useEffect(() => {
    last.current = document.visibilityState === 'hidden' ? null : performance.now();
    const tick = () => {
      const t = performance.now();
      if (last.current !== null) total.current += Math.min(t - last.current, IDLE_CAP_MS);
      last.current = t;
    };
    const vis = () => {
      if (document.visibilityState === 'hidden') {
        tick();
        last.current = null;
      } else last.current = performance.now();
    };
    for (const e of EVENTS) window.addEventListener(e, tick, { passive: true, capture: true });
    document.addEventListener('visibilitychange', vis);
    return () => {
      for (const e of EVENTS) window.removeEventListener(e, tick, { capture: true });
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  return useCallback(() => {
    const open = last.current !== null ? Math.min(performance.now() - last.current, IDLE_CAP_MS) : 0;
    return total.current + open;
  }, []);
}
