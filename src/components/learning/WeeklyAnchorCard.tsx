'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { Card, Eyebrow } from '@/components/ui';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

interface WeeklyAnchorProps {
  /** Number of objectives mastered this ISO week. */
  objectivesMastered: number;
  /** Readiness at the start of the week (or last known). */
  readinessStart: number;
  /** Current readiness. */
  readinessCurrent: number;
  /** Objectives still needed to reach exam-ready. */
  objectivesToReady: number;
  /** Mock exams still needed to satisfy the exam-ready gate. */
  mocksLeft: number;
  /** Days the learner studied this week. */
  daysStudied: number;
}

const STORAGE_KEY = 'weekly_anchor_last_iso_week';

function currentIsoWeek(): string {
  const now = new Date();
  const day = now.getDay(); // 0=Sun
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - ((day + 6) % 7)); // Monday
  return startOfWeek.toISOString().slice(0, 10); // YYYY-MM-DD of Monday
}

/**
 * WeeklyAnchorCard — the once-per-week summary that anchors the learning habit
 * to a weekly rhythm (Part 4.8 of the spec). Shows on the first /learn visit of
 * each new ISO week. Dismissed manually or auto-hidden via the storage gate.
 *
 * Psychology: temporal landmarks (weekly rhythm); progress principle (visible
 * real progress is the #1 sustained-motivation signal on long efforts); goal-
 * gradient ("{N} objectives + {M} mocks to exam-ready"). (Spec Part 4.8)
 */
export function WeeklyAnchorCard({
  objectivesMastered,
  readinessStart,
  readinessCurrent,
  objectivesToReady,
  mocksLeft,
  daysStudied,
}: WeeklyAnchorProps) {
  const [visible, setVisible] = React.useState(false);
  const reduced = useReducedMotionSafe();

  React.useEffect(() => {
    try {
      const lastShown = localStorage.getItem(STORAGE_KEY);
      const thisWeek = currentIsoWeek();
      if (lastShown === thisWeek) return; // already shown this week
      setVisible(true);
      localStorage.setItem(STORAGE_KEY, thisWeek);
    } catch {
      // localStorage unavailable (private mode) — skip the card
    }
  }, []);

  const dismiss = React.useCallback(() => setVisible(false), []);

  // Build the copy.
  const isQuietWeek = daysStudied === 0 && objectivesMastered === 0;
  const readinessDelta = readinessCurrent - readinessStart;
  const deltaStr =
    readinessDelta > 0
      ? `${readinessStart}% → ${readinessCurrent}%`
      : `${readinessCurrent}% readiness`;

  const bodyLines: string[] = [];
  if (objectivesMastered > 0) {
    bodyLines.push(
      `${objectivesMastered} objective${objectivesMastered === 1 ? '' : 's'} mastered`,
    );
  }
  if (readinessDelta !== 0) {
    bodyLines.push(`readiness ${deltaStr}`);
  }

  const bodyText =
    isQuietWeek
      ? 'Quiet week — that happens. One session today gets the momentum back.'
      : bodyLines.length > 0
        ? `${bodyLines.join(' · ')}.`
        : `Readiness steady at ${readinessCurrent}%.`;

  const forwardText =
    objectivesToReady > 0 || mocksLeft > 0
      ? `${objectivesToReady > 0 ? `${objectivesToReady} objective${objectivesToReady === 1 ? '' : 's'}` : ''}${objectivesToReady > 0 && mocksLeft > 0 ? ' and ' : ''}${mocksLeft > 0 ? `${mocksLeft} mock${mocksLeft === 1 ? '' : 's'}` : ''} stand${objectivesToReady + mocksLeft === 1 ? 's' : ''} between you and exam-ready.`
      : null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="weekly-anchor"
          role="status"
          aria-live="polite"
          initial={reduced ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <Card variant="feature" padding="lg" className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-3">
              <Eyebrow>This week</Eyebrow>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Dismiss weekly summary"
                className="mt-0.5 shrink-0 rounded-md p-1 text-text-muted transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <p className="text-body text-text-secondary">{bodyText}</p>
            {forwardText && (
              <p className="text-label text-text-muted">{forwardText}</p>
            )}
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
