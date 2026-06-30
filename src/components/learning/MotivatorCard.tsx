'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { MotivatorMoment } from '@/lib/motivator';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

const AUTO_DISMISS_MS = 4000;

/**
 * Floating motivator card — appears bottom-center on desktop, bottom sheet on
 * mobile. Auto-dismisses after 4 s; can also be manually closed with ×.
 *
 * Motion: slides up from y+20 + fades in; exits down + fades.
 * Reduced-motion: fade only.
 */
export function MotivatorCard({
  moment,
  onDismiss,
}: {
  moment: MotivatorMoment | null;
  onDismiss: () => void;
}) {
  const reduced = useReducedMotionSafe();

  React.useEffect(() => {
    if (!moment) return;
    const t = setTimeout(onDismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(t);
  }, [moment, onDismiss]);

  return (
    <AnimatePresence>
      {moment && (
        <motion.div
          key={moment.type}
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-40 w-full max-w-sm -translate-x-1/2 px-4 sm:px-0"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        >
          <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface-1 p-4 shadow-raised">
            <div className="flex flex-col gap-0.5">
              <p className="font-sans text-[15px] font-semibold text-text">
                {moment.headline}
              </p>
              <p className="text-body text-text-secondary">{moment.body}</p>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss"
              className="mt-0.5 shrink-0 rounded-md p-1 text-text-muted transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
