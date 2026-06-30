'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { updateLastSeen } from '@/lib/motivation-actions';
import { trackEvent } from '@/lib/analytics/track-event';

type ReturnState =
  | 'same_day'   // < 4 h — too soon to greet
  | 'next_day'   // 4–24 h
  | 'few_days'   // 2–3 days
  | 'week'       // 4–7 days
  | 'long'       // > 7 days

interface GreetingCopy {
  headline: string;
  body: string;
}

function returnState(hoursAway: number): ReturnState {
  if (hoursAway < 4) return 'same_day';
  if (hoursAway < 24) return 'next_day';
  if (hoursAway < 72) return 'few_days';
  if (hoursAway < 168) return 'week';
  return 'long';
}

function greeting(state: ReturnState, _daysAway: number, firstName?: string | null): GreetingCopy | null {
  const name = firstName ? `, ${firstName}` : '';
  switch (state) {
    case 'same_day':
      return null;
    case 'next_day':
      return {
        headline: `Back already${name}? Good.`,
        body: "Let's keep it moving.",
      };
    case 'few_days':
      return {
        headline: `Welcome back${name}.`,
        body: "A few days out — let's knock the rust off. Your due reviews will bring it right back.",
      };
    case 'week':
      return {
        headline: `Good to see you${name}.`,
        body: 'About a week away — your reviews are queued to bring it all back fast.',
      };
    case 'long':
      return {
        headline: `Welcome back${name}.`,
        body: "It's been a while — and nothing's lost. Your progress is exactly where you left it. Let's ease back in with a short review.",
      };
  }
}

const AUTO_HIDE_MS = 8000;

/**
 * Dashboard return greeting — a dismissible banner that computes the learner's
 * away duration from `lastSeenAt` and shows one of 5 copy states. Auto-hides
 * after 8 s; stamps last_seen_at on mount via server action.
 */
export function ReturnGreeting({
  lastSeenAt,
  firstName,
}: {
  lastSeenAt: string | null;
  firstName?: string | null;
}) {
  const [visible, setVisible] = React.useState(false);
  const [copy, setCopy] = React.useState<GreetingCopy | null>(null);

  React.useEffect(() => {
    // Stamp the current visit so the NEXT return can compute the gap.
    void updateLastSeen();

    if (!lastSeenAt) return;

    const hoursAway = (Date.now() - new Date(lastSeenAt).getTime()) / 3_600_000;
    const daysAway = Math.round(hoursAway / 24);
    const state = returnState(hoursAway);

    // Fire session_return analytics with the away-duration bucket (spec 4.3).
    if (state !== 'same_day') {
      trackEvent('session_return', { bucket: state });
    }

    const c = greeting(state, daysAway, firstName);
    if (!c) return;
    setCopy(c);
    setVisible(true);

    const t = setTimeout(() => setVisible(false), AUTO_HIDE_MS);
    return () => clearTimeout(t);
  }, [lastSeenAt, firstName]);

  const reduced = useReducedMotionSafe();

  return (
    <AnimatePresence>
      {visible && copy && (
        <motion.div
          key="return-greeting"
          role="status"
          aria-live="polite"
          className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface-1 px-4 py-3"
          initial={reduced ? false : { opacity: 0, y: -8 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 24 }}
        >
          <div className="flex flex-col gap-0.5">
            <p className="font-sans font-semibold text-text">{copy.headline}</p>
            <p className="text-body text-text-secondary">{copy.body}</p>
          </div>
          <button
            type="button"
            onClick={() => setVisible(false)}
            aria-label="Dismiss"
            className="-mr-2 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
