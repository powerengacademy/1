import { z } from 'zod';
import { ClassLevel } from '@/contracts';

/**
 * @module modules/growth/pass-report
 * Pure validation + mapping for a self-reported real exam outcome — the
 * north-star metric (CLAUDE.md §2, §5.14). Kept dependency-light + IO-free so it
 * is unit-testable; the server action (actions.ts) wraps it with auth + the DB
 * insert + the analytics event.
 *
 * Honesty moat: `verified` is deliberately NEVER set here — it defaults to false
 * in the DB. A learner's self-report is UNVERIFIED until the founder confirms a
 * real result, and published pass-rate marketing counts only verified rows. So a
 * self-report can never inflate the headline number on its own.
 */

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** Treat empty strings (and undefined) from a form as "not provided". */
const emptyToNull = (v: unknown): unknown => (v === '' || v == null ? null : v);

export const PassReportInput = z.object({
  classLevel: ClassLevel,
  // A form radio submits the string 'true' / 'false'; accept a real boolean too.
  passed: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .transform((v) => v === true || v === 'true'),
  examDate: z.preprocess(emptyToNull, z.string().regex(YMD, 'Use YYYY-MM-DD').nullable()),
  score: z.preprocess(emptyToNull, z.coerce.number().min(0).max(100).nullable()),
  jurisdiction: z.preprocess(emptyToNull, z.string().trim().min(1).max(60).nullable()),
  notes: z.preprocess(emptyToNull, z.string().trim().min(1).max(1000).nullable()),
});
export type PassReportRawInput = z.input<typeof PassReportInput>;

/** The exact row shape inserted into public.pass_reports (snake_case columns). */
export interface PassReportInsert {
  user_id: string;
  class_level: ClassLevel;
  passed: boolean;
  exam_date: string | null;
  score: number | null;
  jurisdiction: string | null;
  notes: string | null;
}

export type BuildPassReportResult =
  | { ok: true; value: PassReportInsert }
  | { ok: false; error: string };

/** The result a pass-report submission returns to the client form. */
export interface PassReportState {
  ok: boolean;
  error?: string;
}

/** Validate raw form input and map it to a pass_reports insert (verified omitted). */
export function buildPassReportInsert(userId: string, raw: unknown): BuildPassReportResult {
  if (!userId) return { ok: false, error: 'You must be signed in to report a result.' };

  const parsed = PassReportInput.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: 'Please check the form and try again.' };
  }
  const d = parsed.data;
  return {
    ok: true,
    value: {
      user_id: userId,
      class_level: d.classLevel,
      passed: d.passed,
      exam_date: d.examDate ?? null,
      score: d.score ?? null,
      jurisdiction: d.jurisdiction ?? null,
      notes: d.notes ?? null,
    },
  };
}
