'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui';
import { markFirstLessonBegun } from '@/lib/motivation-actions';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { trackEvent } from '@/lib/analytics/track-event';

/**
 * Full-screen overlay shown exactly once — on the learner's first ever lesson
 * entry. Fires when `firstLessonBegun` is false; dismissing it calls the server
 * action to flip the flag and never shows again.
 *
 * Motion: scale 0.92→1 + opacity 0→1 (spring stiffness:200 damping:20).
 * Reduced-motion: fade only, no scale.
 */
export function FirstBeginMoment({
  firstLessonBegun,
  firstName,
  className: targetClassName,
}: {
  firstLessonBegun: boolean;
  firstName?: string | null;
  className?: string | null;
}) {
  const reduced = useReducedMotionSafe();
  const [visible, setVisible] = React.useState(!firstLessonBegun);

  async function begin() {
    setVisible(false);
    trackEvent('lesson_started');
    void markFirstLessonBegun();
  }

  const headline = firstName ? `This is where it begins, ${firstName}.` : 'This is where it begins.';
  const sub = targetClassName
    ? `Your ${targetClassName} ticket starts with this one objective. Take it at your pace — we'll be right here.`
    : 'Your ticket starts with this one objective. Take it at your pace — we\'ll be right here.';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="first-begin-moment"
          className="fixed inset-0 z-50 flex items-center justify-center bg-bg/90 p-6 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.42, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <motion.div
            className="flex w-full max-w-md flex-col gap-5 rounded-xl border border-border bg-surface-1 p-8 shadow-raised"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          >
            <div className="flex flex-col gap-3">
              <h2 className="font-serif text-display-2 font-semibold text-text">
                {headline}
              </h2>
              <p className="text-sub text-text-secondary">{sub}</p>
            </div>
            <Button size="lg" onClick={begin} className="self-start">
              Begin →
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
