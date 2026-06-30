'use server';

import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/monitoring/report';
import { contentReportSchema } from './schema';

/**
 * @module modules/feedback
 * The "Report a problem" pipeline — a learner flags a lesson/question with a note;
 * it lands in the `content_reports` review queue (RLS: owner-insert, staff-read)
 * for fast triage. The live content-oversight net (CLAUDE.md §4.4/§13).
 */

export type ReportState = { ok: false; error: string } | { ok: true; message: string };

function str(form: FormData, key: string): string | undefined {
  const v = form.get(key);
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

export async function submitContentReport(_prev: ReportState, form: FormData): Promise<ReportState> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: "Reporting isn't available right now. Please try again later." };
  }

  const parsed = contentReportSchema.safeParse({
    kind: str(form, 'kind') ?? 'other',
    itemId: str(form, 'itemId'),
    itemRef: str(form, 'itemRef'),
    note: form.get('note'),
    route: str(form, 'route'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Please add a note.' };
  }

  const user = await getCachedUser();
  if (!user) return { ok: false, error: 'Please sign in to report an issue.' };

  try {
    const supabase = createClient();
    // content_reports is newer than the generated Database types — narrow locally.
    const db = supabase as unknown as {
      from: (t: string) => {
        insert: (r: unknown) => Promise<{ error: { message: string } | null }>;
      };
    };
    const { error } = await db.from('content_reports').insert({
      user_id: user.id,
      kind: parsed.data.kind,
      item_id: parsed.data.itemId ?? null,
      item_ref: parsed.data.itemRef ?? null,
      note: parsed.data.note,
      route: parsed.data.route ?? null,
    });
    if (error) throw new Error(error.message);
    return { ok: true, message: 'Thank you — our reviewers will take a look at this.' };
  } catch (e) {
    reportServerError(e, { boundary: 'feedback/submitContentReport', kind: parsed.data.kind });
    return { ok: false, error: "We couldn't send that just now. Please try again." };
  }
}
