'use client';

import { motion, useScroll } from 'framer-motion';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

/**
 * ReadingRedline — a thin scroll-progress redline fixed under the sticky
 * header on long-form reads (blog posts, preview lessons). Driven by
 * useScroll → scaleX (compositor-only). It mirrors user-initiated scroll 1:1
 * (WCAG-safe), but returns null under prefers-reduced-motion for purity.
 * z-30: below the sticky header (z-40) and the mobile menu panel.
 */
export function ReadingRedline() {
  const reduced = useReducedMotionSafe();
  const { scrollYProgress } = useScroll();
  if (reduced) return null;
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-x-0 top-16 z-30 h-[3px] origin-left bg-accent"
      style={{ scaleX: scrollYProgress }}
    />
  );
}
