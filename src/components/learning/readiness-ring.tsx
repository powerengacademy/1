'use client';

import * as React from 'react';
import { GaugeDial } from '@/components/ui/gauge-dial';

/** The SOPEEC pass mark used everywhere in the app. */
const PASS_MARK = 65;

export interface ReadinessRingProps {
  /** Current readiness score, 0–100. */
  score: number;
  /** True when the exam-ready gate has been met (e.g. two passing mock scores). */
  ready: boolean;
  /** Dial pixel width. Default 180 (mobile). Pass 220 for desktop. */
  size?: number;
  /**
   * Show the first-login "Everyone starts here" motivational framing line
   * beneath the caption.
   */
  showClimbLine?: boolean;
  /**
   * The honest "holes closed" legend (audit C2c): objectives at/above the 65
   * pass line, out of the total. This is THE count that moves every session —
   * the concrete goal-gradient beside the ring's mood. Omit (both null/undefined)
   * to hide the legend (e.g. when no objectives exist yet).
   */
  aboveLine?: number;
  totalObjectives?: number;
}

function buildCaption(score: number, ready: boolean): string {
  if (ready) {
    return "Exam-ready. You've cleared the bar.";
  }
  if (score >= PASS_MARK) {
    return 'Above the pass line — now prove it under the clock with timed mocks.';
  }
  if (score === 0) {
    return '0% — your starting line. Your first lesson moves it today.';
  }
  const gap = PASS_MARK - score;
  return `${score}% · ${gap} point${gap === 1 ? '' : 's'} to the pass line.`;
}

/**
 * ReadinessRing — wraps GaugeDial for the specific readiness display. Shows the
 * dial with the SOPEEC pass mark at 65%, a dynamic caption describing where the
 * learner stands, an honesty sub-caption about prediction confidence, and an
 * optional first-login climb framing line.
 */
export function ReadinessRing({
  score,
  ready,
  size = 180,
  showClimbLine = false,
  aboveLine,
  totalObjectives,
}: ReadinessRingProps) {
  const caption = buildCaption(score, ready);
  // The legend only makes sense once there are objectives to count.
  const showLegend =
    typeof aboveLine === 'number' &&
    typeof totalObjectives === 'number' &&
    totalObjectives > 0;

  return (
    <div className="flex flex-col items-center gap-2">
      <GaugeDial
        value={score}
        summitValue={PASS_MARK}
        size={size}
        label="Readiness"
      />

      {/* Holes-closed legend — the concrete count that moves every session, kept
          quiet in the design-system muted style. The ring is the mood; this is
          the goal-gradient. */}
      {showLegend && (
        <p className="font-mono text-label uppercase tracking-label text-text-muted text-center">
          <span className="tabular-nums font-semibold text-text-secondary">
            {aboveLine} of {totalObjectives}
          </span>{' '}
          objectives above the line
        </p>
      )}

      <p
        className="text-body text-center text-text-secondary"
        style={{ maxWidth: '200px' }}
      >
        {caption}
      </p>

      <p className="text-micro text-text-muted text-center mt-1">
        Our prediction from your practice — not a promise.
      </p>

      {showClimbLine && (
        <p className="text-label text-center text-text-secondary">
          Everyone starts here. The number only goes one way from now on —
          up.
        </p>
      )}
    </div>
  );
}
