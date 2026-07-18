/**
 * Motivator engine — pure, side-effect-free. Maps lesson events to motivational
 * moment copy. Tracks which moments have already been shown (via the `shown` set)
 * so the same card never surfaces twice per user.
 *
 * Voice: the Chief — plain-spoken, plant-floor real, no hype.
 */

export type MotivatorMomentType =
  | 'lesson_first_correct'
  | 'lesson_teach_done'
  | 'correct_streak_3'
  | 'lesson_practice_done'
  | 'lesson_mastery_pass'
  | 'comeback'
  | 'lesson_complete';

export interface MotivatorMoment {
  type: MotivatorMomentType;
  headline: string;
  body: string;
}

const MOMENTS: Record<MotivatorMomentType, MotivatorMoment> = {
  lesson_first_correct: {
    type: 'lesson_first_correct',
    headline: 'There it is.',
    body: 'You just used it.',
  },
  lesson_teach_done: {
    type: 'lesson_teach_done',
    headline: "You've got the ideas.",
    body: "Now let's make them stick.",
  },
  correct_streak_3: {
    type: 'correct_streak_3',
    headline: 'Three straight.',
    body: 'This is clicking.',
  },
  lesson_practice_done: {
    type: 'lesson_practice_done',
    headline: "Practice done — and you're getting faster.",
    body: 'One more set to lock it in.',
  },
  lesson_mastery_pass: {
    type: 'lesson_mastery_pass',
    headline: 'Mastered.',
    body: "That objective is yours — locked in your review queue until exam day.",
  },
  comeback: {
    type: 'comeback',
    headline: "That's the fix.",
    body: 'Misses are just information — you used it.',
  },
  // Fires when the learner reaches the end WITHOUT passing the mastery check —
  // honest, no celebration: the objective is NOT cleared and readiness did not
  // move (live report: three contradicting verdicts on one done screen).
  lesson_complete: {
    type: 'lesson_complete',
    headline: 'Lesson finished.',
    body: "The mastery check isn't cleared yet — one more pass locks it in.",
  },
};

/**
 * Returns the moment for a given type if it hasn't been shown yet, else null.
 * `shown` is the per-session set of already-surfaced moment types.
 */
export function getMoment(
  type: MotivatorMomentType,
  shown: ReadonlySet<string>,
): MotivatorMoment | null {
  if (shown.has(type)) return null;
  return MOMENTS[type] ?? null;
}
