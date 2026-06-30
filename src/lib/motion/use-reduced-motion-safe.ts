'use client';

import { useEffect, useState } from 'react';

/**
 * @module lib/motion/use-reduced-motion-safe
 * The ONE reduced-motion hook for the whole app. Returns true when the user
 * prefers reduced motion; components then render their final state directly with
 * no transition. SSR-safe: defaults to false on the server, resolves on mount and
 * tracks changes. (The onboarding module re-exports this so there is a single
 * implementation across the codebase.)
 */
export function useReducedMotionSafe(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent): void => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}
