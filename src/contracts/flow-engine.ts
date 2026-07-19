import { z } from 'zod';
import { ClassLevel, NextActionType } from './enums';
import { DateOnly, Uuid } from './entities';

/**
 * Flow engine contract (CLAUDE.md §6) — the core differentiator. Given a learner's
 * state, resolve the single "next best action" and where to route.
 *
 * NOTE (audit C3b, 2026-07-18): the DASHBOARD resolver that consumed these
 * (dashboard/resolver.ts + the NextBestActionButton shell) was deleted — it was
 * computed but never rendered and could contradict the canonical readiness. These
 * shapes remain as the stable contract; the LIVE next-action flow is
 * modules/learning/coach.ts (planTodaySession) + control-band.ts.
 */

/** A weak/next topic reference surfaced to the flow engine. */
export const TopicRef = z.object({
  topicId: Uuid,
  title: z.string(),
  score: z.number().min(0).max(100),
});
export type TopicRef = z.infer<typeof TopicRef>;

/** Snapshot of learner state the resolver reasons over. Pure inputs, no I/O. */
export const LearnerState = z.object({
  userId: Uuid,
  hasCompletedDiagnostic: z.boolean(),
  targetClass: ClassLevel.nullable(),
  examDate: DateOnly.nullable(),
  daysUntilExam: z.number().int().nullable(),
  dueReviewCount: z.number().int().nonnegative(),
  averageMastery: z.number().min(0).max(100),
  weakestTopic: TopicRef.nullable(),
  nextUnmasteredTopic: TopicRef.nullable(),
  /** An objective in 55–64% — one short session from crossing the pass line. */
  nearMasteryTopic: TopicRef.nullable().optional(),
});
export type LearnerState = z.infer<typeof LearnerState>;

/** Typed routing target — what the dashboard primary button becomes. */
export const NextAction = z.object({
  type: NextActionType,
  label: z.string(),
  href: z.string(),
  reason: z.string(),
  topicId: Uuid.nullable().optional(),
});
export type NextAction = z.infer<typeof NextAction>;

/**
 * The flow-engine function contract: deterministic and pure given state.
 * MUST always return a sensible action (never null) — see CLAUDE.md §12.
 */
export type NextActionResolver = (state: LearnerState) => NextAction;
