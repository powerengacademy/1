import { z } from 'zod';

/**
 * Spaced-repetition (SM-2) contract (CLAUDE.md §5.6). Implemented by module D.
 * Pure scheduler: given a card's current state and a recall grade, return the
 * next schedule. No I/O — persistence is the caller's responsibility.
 */

/** SM-2 recall quality, 0 (blackout) .. 5 (perfect). */
export const SrsGrade = z.number().int().min(0).max(5);
export type SrsGrade = z.infer<typeof SrsGrade>;

export const SrsReviewInput = z.object({
  ease: z.number(),
  intervalDays: z.number().int().nonnegative(),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  grade: SrsGrade,
});
export type SrsReviewInput = z.infer<typeof SrsReviewInput>;

export const SrsReviewOutput = z.object({
  ease: z.number(),
  intervalDays: z.number().int().nonnegative(),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  /** Days from "now" until the card is next due. */
  dueInDays: z.number().int().nonnegative(),
});
export type SrsReviewOutput = z.infer<typeof SrsReviewOutput>;

/** The SM-2 scheduler function contract. */
export type SrsScheduler = (input: SrsReviewInput) => SrsReviewOutput;
