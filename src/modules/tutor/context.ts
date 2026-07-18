import { z } from 'zod';

/**
 * @module modules/tutor/context
 * The tutor carry-in contract — the client-supplied context the lesson surface
 * hands the Chief when the learner opens the chat mid-lesson. Two kinds, one
 * discriminated union:
 *
 *  - 'missed-question' (session-memory build, item 3): the learner missed a
 *    check and tapped "Ask the Chief about this one" — the opening turn KNOWS
 *    the question they just got wrong instead of greeting cold.
 *  - 'confused-beat' (the "I don't understand" button on every lesson beat): the
 *    learner is stuck on THIS chunk of THIS objective and wants it re-taught
 *    differently — the opening turn re-teaches the exact beat from scratch.
 *
 * The lesson surface passes one of these to <TutorSheet context={...}>, the chat
 * forwards it on the FIRST exchange of the mount, and the API route validates it
 * here before it may enter the system prompt (client-supplied text NEVER enters
 * the prompt unvalidated/uncapped).
 *
 * Client-safe on purpose (no 'server-only'): the client components need the TYPE
 * and the route needs the runtime schema — one definition serves both.
 */

/** Hard caps: bound what a client can push into the system prompt. */
export const MISSED_QUESTION_CAPS = {
  stem: 1500,
  option: 400,
  optionCount: 8,
  answerText: 400,
  explanation: 2500,
} as const;

/** Hard caps for the confused-beat carry-in (a beat is a lesson chunk, so its
 *  markdown can run long — bound it so a pathological chunk can't blow the prompt). */
export const CONFUSED_BEAT_CAPS = {
  objectiveTitle: 200,
  beatHeading: 200,
  beatMarkdown: 4000,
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
 * The "I don't understand this" carry-in: the learner is stuck on ONE beat of
 * the lesson and wants it re-taught. `beatHeading` may be '' (untitled chunks
 * exist — the render falls back to a "Key idea" label), so it is NOT min(1).
 */
export const TutorConfusedBeatContext = z
  .object({
    kind: z.literal('confused-beat'),
    /** The objective the beat belongs to (the lesson title). */
    objectiveTitle: z.string().min(1).max(CONFUSED_BEAT_CAPS.objectiveTitle),
    /** The beat's heading. May be '' — untitled continuation chunks have none. */
    beatHeading: z.string().max(CONFUSED_BEAT_CAPS.beatHeading),
    /** The exact chunk of lesson content the learner is stuck on (raw markdown). */
    beatMarkdown: z.string().min(1).max(CONFUSED_BEAT_CAPS.beatMarkdown),
  })
  .strict();

export type TutorConfusedBeatContext = z.infer<typeof TutorConfusedBeatContext>;

/**
 * The full carry-in union the tutor accepts. The route validates against this,
 * TutorSheet forwards it, and the prompt renderer dispatches on `kind`.
 */
export const TutorContext = z.discriminatedUnion('kind', [
  TutorMissedQuestionContext,
  TutorConfusedBeatContext,
]);

export type TutorContext = z.infer<typeof TutorContext>;

/**
 * Clamp a missed-question carry-in to the wire caps. The chat applies this
 * before sending so an oversize question (a long worked-problem stem, verbose
 * options) degrades to a truncated context instead of failing the learner's
 * first send with a 400. Returns null when the shape is unusable (empty
 * stem/answers).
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

/**
 * Clamp a confused-beat carry-in to the wire caps (mirror of the missed-question
 * clamp). Trims the title/heading, caps the beat markdown, and returns null when
 * the shape is unusable — an empty objective title or empty beat body has
 * nothing for the Chief to re-teach. `beatHeading` is allowed to be '' (untitled
 * chunk) and is preserved as such.
 */
export function clampConfusedBeatContext(
  ctx: TutorConfusedBeatContext,
): TutorConfusedBeatContext | null {
  const objectiveTitle = ctx.objectiveTitle?.trim().slice(0, CONFUSED_BEAT_CAPS.objectiveTitle);
  const beatMarkdown = ctx.beatMarkdown?.trim().slice(0, CONFUSED_BEAT_CAPS.beatMarkdown);
  if (!objectiveTitle || !beatMarkdown) return null;
  const beatHeading = (ctx.beatHeading ?? '').trim().slice(0, CONFUSED_BEAT_CAPS.beatHeading);
  return {
    kind: 'confused-beat',
    objectiveTitle,
    beatHeading,
    beatMarkdown,
  };
}

/**
 * Clamp any carry-in to the wire caps, dispatching on `kind`. Returns null when
 * the shape is unusable. The chat uses this so both kinds degrade gracefully
 * instead of 400-ing the learner's first send.
 */
export function clampTutorContext(ctx: TutorContext): TutorContext | null {
  return ctx.kind === 'missed-question'
    ? clampMissedQuestionContext(ctx)
    : clampConfusedBeatContext(ctx);
}
