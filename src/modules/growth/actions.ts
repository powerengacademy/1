'use server';

import { createClient, getCachedUser } from '@/lib/supabase/server';
import { captureServerEvent } from '@/lib/analytics/capture';
import { reportServerError } from '@/lib/monitoring/report';
import { buildPassReportInsert, type PassReportState } from './pass-report';

/**
 * Record a learner's self-reported real exam outcome (the north-star). RLS lets a
 * learner insert their OWN pass_reports row (0012: pass_reports_owner), so this
 * uses the request-bound client, not the admin client. The row is unverified by
 * default — the founder later confirms real outcomes (honesty moat). Fires
 * `pass_reported` so the founder dashboard's north-star metric has a data source.
 */
export async function reportExamResult(form: FormData): Promise<PassReportState> {
  const user = await getCachedUser();
  if (!user) return { ok: false, error: 'Please sign in to report your result.' };

  const built = buildPassReportInsert(user.id, {
    classLevel: form.get('classLevel'),
    passed: form.get('passed'),
    examDate: form.get('examDate'),
    score: form.get('score'),
    jurisdiction: form.get('jurisdiction'),
    notes: form.get('notes'),
  });
  if (!built.ok) return { ok: false, error: built.error };

  const supabase = createClient();
  // Defensive de-dup (in addition to the client's in-flight guard): a learner must
  // not pollute the north-star with two rows for the same class + exam date. RLS
  // scopes this read to their own rows; if one already exists, treat the report as
  // recorded rather than inserting a duplicate.
  const base = supabase
    .from('pass_reports')
    .select('id')
    .eq('user_id', user.id)
    .eq('class_level', built.value.class_level);
  const filtered = built.value.exam_date
    ? base.eq('exam_date', built.value.exam_date)
    : base.is('exam_date', null);
  const { data: existing } = await filtered.limit(1);
  if (existing && existing.length > 0) {
    return { ok: true };
  }
  const { error } = await supabase.from('pass_reports').insert(built.value);
  if (error) {
    reportServerError(error, { boundary: 'growth/reportExamResult' });
    return { ok: false, error: 'Could not save your result right now. Please try again.' };
  }

  await captureServerEvent({
    event: 'pass_reported',
    userId: user.id,
    props: { passed: built.value.passed, classLevel: built.value.class_level },
  });

  return { ok: true };
}
