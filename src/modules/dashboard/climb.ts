/**
 * Climb-not-cliff framing for the progress view (cold-user audit P1).
 *
 * Turns raw mastery counts into a persona-tuned headline + message that leads with
 * how far the learner has CLIMBED — so an honest-low number reassures a beginner
 * ("everyone starts here") instead of reading as a wall of failure, while a strong
 * learner is told they're closing in. Pure + deterministic; the tone is unit-tested.
 */

export interface ClimbState {
  /** Total objectives in the class. */
  total: number;
  /** Objectives at exam-ready mastery. */
  mastered: number;
  /** Objectives the learner has touched at all (>= mastered). */
  practiced: number;
  /** Overall average mastery 0-100 (untouched topics count as 0). */
  averageMastery: number;
}

export interface ClimbMilestone {
  label: string;
  /** Objectives still to master to reach this milestone. */
  remaining: number;
}

export type ClimbTone = 'start' | 'climbing' | 'closing' | 'ready';

export interface ClimbFraming {
  tone: ClimbTone;
  headline: string;
  message: string;
  mastered: number;
  inProgress: number;
  notStarted: number;
  total: number;
  pctMastered: number;
  nextMilestone: ClimbMilestone | null;
}

const MILESTONES: { at: number; label: string }[] = [
  { at: 0.25, label: 'a quarter of the way' },
  { at: 0.5, label: 'halfway there' },
  { at: 0.75, label: 'three-quarters there' },
  { at: 1, label: 'every objective mastered' },
];

function nextMilestone(mastered: number, total: number): ClimbMilestone | null {
  if (total <= 0) return null;
  if (mastered <= 0) return { label: 'your first objective mastered', remaining: 1 };
  const pct = mastered / total;
  const next = MILESTONES.find((m) => pct < m.at);
  if (!next) return null;
  return { label: next.label, remaining: Math.max(1, Math.ceil(next.at * total) - mastered) };
}

export function climbFraming(s: ClimbState): ClimbFraming {
  const total = Math.max(0, Math.round(s.total));
  const mastered = Math.min(Math.max(0, Math.round(s.mastered)), total);
  const practiced = Math.min(Math.max(mastered, Math.round(s.practiced)), total);
  const inProgress = Math.max(0, practiced - mastered);
  const notStarted = Math.max(0, total - practiced);
  const pctMastered = total > 0 ? Math.round((mastered / total) * 100) : 0;
  const avg = Math.round(s.averageMastery);

  const base = {
    mastered,
    inProgress,
    notStarted,
    total,
    pctMastered,
    nextMilestone: nextMilestone(mastered, total),
  };

  // Summit: every objective mastered. (Audit C3a: the old
  // `averageMastery >= EXAM_READY_MASTERY` disjunct was a second, divergent
  // readiness judgment — removed so this tone can't contradict the canonical
  // computeReadiness. The green light is a gate, not an average.)
  if (total > 0 && mastered === total) {
    return {
      ...base,
      tone: 'ready',
      headline: "You've reached the summit",
      message:
        'Your mastery is exam-ready. Keep it sharp with timed mocks and your due reviews — and book that exam.',
    };
  }
  // Start: nothing practiced yet — reassure, never crush.
  if (practiced === 0) {
    return {
      ...base,
      tone: 'start',
      headline: 'Your climb starts here',
      message:
        'Everyone starts at zero — the needle only goes up from here. One objective at a time, and the academy builds the path for you.',
    };
  }
  // Closing in: cleared the hard part.
  if (s.averageMastery >= 50) {
    return {
      ...base,
      tone: 'closing',
      headline: `${avg}% of the way — closing in`,
      message: "You've cleared the hard part. Keep closing the gaps and you'll cross the line.",
    };
  }
  // Climbing: underway, lead with the wins so far.
  return {
    ...base,
    tone: 'climbing',
    headline: `${mastered} objective${mastered === 1 ? '' : 's'} mastered — and climbing`,
    message: 'Every session moves the needle. Stack the wins; the climb compounds.',
  };
}
