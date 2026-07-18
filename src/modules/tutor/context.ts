import { z } from 'zod';

/**
 * @module modules/tutor/context
 * The missed-question carry-in contract (session-memory build, item 3).
 *
 * When a learner misses a check in a lesson and taps "Ask the Chief about this
 * one", the opening turn should KNOW the question they just missed — not greet
 * them cold. This schema is that carry-in: the lesson surface passes it to
 * <TutorSheet context={...}>, the chat forwards it on the FIRST exchange of the
 * mount, and the API route validates it here before it may enter the system
 * prompt (client-supplied text NEVER enters the prompt unvalidated/uncapped).
 *
 * Client-safe on purpose (no 'server-only'): the client components need the
 * TYPE and the route needs the runtime schema — one definition serves both.
 */

/** Hard caps: bound what a client can push into the system prompt. */
export const MISSED_QUESTION_CAPS = {
  stem: 1500,
  option: 400,
  optionCount: 8,
  answerText: 400,
  explanation: 2500,
} as const;

export const TutorMissedQuestionContext = z
  .object({
    kind: z.literal('missed-question'),
    /** The question stem exactly as the learner saw it. */
    stem: z.string().min(1).max(MISSED_QUESTION_CAPS.stem),
    /** The option texts, display order. May be empty for non-MCQ checks. */
    options: z
      .array(z.string().min(1).max(MISSED_QUESTION_CAPS.option))
      .max(MISSED_QUESTION_CAPS.optionCount),
    /** The text of the option the learner picked (the wrong one). */
    selectedText: z.string().min(1).max(MISSED_QUESTION_CAPS.answerText),
    /** The text of the correct option. */
    correctText: z.string().min(1).max(MISSED_QUESTION_CAPS.answerText),
    /** The verified explanation, when the surface has it. */
    explanation: z.string().max(MISSED_QUESTION_CAPS.explanation).optional(),
  })
  .strict();

export type TutorMissedQuestionContext = z.infer<typeof TutorMissedQuestionContext>;

/**
 * Clamp a carry-in to the wire caps. The chat applies this before sending so an
 * oversize question (a long worked-problem stem, verbose options) degrades to a
 * truncated context instead of failing the learner's first send with a 400.
 * Returns null when the shape is unusable (empty stem/answers).
 */
export function clampMissedQuestionContext(
  ctx: TutorMissedQuestionContext,
): TutorMissedQuestionContext | null {
  const stem = ctx.stem?.trim().slice(0, MISSED_QUESTION_CAPS.stem);
  const selectedText = ctx.selectedText?.trim().slice(0, MISSED_QUESTION_CAPS.answerText);
  const correctText = ctx.correctText?.trim().slice(0, MISSED_QUESTION_CAPS.answerText);
  if (!stem || !selectedText || !correctText) return null;
  const explanation = ctx.explanation?.slice(0, MISSED_QUESTION_CAPS.explanation);
  return {
    kind: 'missed-question',
    stem,
    options: (ctx.options ?? [])
      .filter((o) => typeof o === 'string' && o.length > 0)
      .slice(0, MISSED_QUESTION_CAPS.optionCount)
      .map((o) => o.slice(0, MISSED_QUESTION_CAPS.option)),
    selectedText,
    correctText,
    ...(explanation ? { explanation } : {}),
  };
}
