import type { MasteryDelta, TutorAssessment } from '@/contracts';

/**
 * The assessment -> MasteryDelta pipeline (CLAUDE.md §4). A per-turn formative
 * assessment ('correct' | 'partial' | 'incorrect') is converted into a small,
 * bounded nudge to the learner's per-topic mastery score (0-100 scale, matching
 * the `mastery` table + the mastery contract). Pure + deterministic so it can be
 * unit-tested and reused by BOTH the live tutor and the offline coach.
 */

/** Mastery points moved per assessment outcome. Small, so a single turn never
 * swings the gauge wildly — mastery is earned over many retrievals. */
export const ASSESSMENT_DELTA: Record<TutorAssessment, number> = {
  correct: 6,
  partial: 2,
  incorrect: -4,
};

const TAG_RE = /\[\[ASSESS:\s*(correct|partial|incorrect|none)\s*\]\]/i;

/**
 * Extract the trailing [[ASSESS: ...]] tag the model is instructed to emit and
 * return the cleaned reply text (tag stripped) plus the parsed assessment.
 * 'none' (a learner question, not an answer) yields a null assessment.
 */
export function parseAssessment(raw: string): {
  text: string;
  assessment: TutorAssessment | null;
} {
  const match = raw.match(TAG_RE);
  if (!match) {
    return { text: raw.trim(), assessment: null };
  }
  const tag = (match[1] ?? '').toLowerCase();
  const text = raw.replace(TAG_RE, '').trim();
  if (tag === 'none') {
    return { text, assessment: null };
  }
  return { text, assessment: tag as TutorAssessment };
}

/**
 * Build the MasteryDelta list for a turn. Returns an empty list when there is no
 * topic in scope or no scored assessment — a tutor turn only nudges mastery for
 * the topic the session is targeting.
 */
export function masteryDeltasFor(
  assessment: TutorAssessment | null,
  topicId: string | null,
): MasteryDelta[] {
  if (assessment === null || topicId === null) return [];
  return [{ topicId, delta: ASSESSMENT_DELTA[assessment] }];
}

/** The marker the model is told to emit for its trailing assessment tag. */
export const ASSESS_PREFIX = '[[ASSESS';

/**
 * Remove the assessment tag (and anything from its start onward) so the internal
 * control token NEVER reaches the chat UI. Safe on partial/streamed text.
 */
export function stripAssessmentTag(text: string): string {
  const i = text.indexOf(ASSESS_PREFIX);
  return i >= 0 ? text.slice(0, i) : text;
}
