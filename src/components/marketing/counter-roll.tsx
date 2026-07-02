'use client';

import * as React from 'react';
import { useInView } from 'framer-motion';
import { VIEW_SOLO, useReducedMotionSafe } from './motion';

/**
 * CounterRoll — a mono count that rolls up on first scroll-into-view. SSR and
 * the first client paint always render the FINAL formatted number (SEO/
 * hydration/reduced-motion safe); when the reader reaches it, it rolls from
 * 40% → 100% over 600ms with the house ease-out.
 *
 * HARD RULE: counts only (questions, lessons, days) — NEVER prices. Money
 * never animates; a rolling price reads as a slot machine.
 */
export function CounterRoll({
  value,
  format = (n) => n.toLocaleString('en-CA'),
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, VIEW_SOLO);
  const [display, setDisplay] = React.useState(value);
  const started = React.useRef(false);

  React.useEffect(() => {
    if (!inView || started.current || reduced) return;
    started.current = true;
    // Roll from 40% of the value — enough travel to read as "counting", short
    // enough to settle inside one glance. (Not useCountUp: that hook animates
    // from its PREVIOUS display value; this needs an explicit start point.)
    const from = Math.round(value * 0.4);
    const delta = value - from;
    if (delta <= 0) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 600);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + delta * eased));
      if (t < 1) raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [inView, reduced, value]);

  return (
    <span ref={ref} className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {format(display)}
    </span>
  );
}
