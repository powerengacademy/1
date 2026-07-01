import { NextRequest } from 'next/server';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import { buildWeeklyReport } from '@/lib/weekly-report';
import { sendEmail, isEmailConfigured } from '@/lib/email/send';
import { reportServerError } from '@/lib/monitoring/report';

/**
 * Weekly report cron job — Vercel Cron, runs every Monday at 09:00 UTC.
 * Configure in vercel.json:
 *   { "crons": [{ "path": "/api/cron/weekly-report", "schedule": "0 9 * * 1" }] }
 *
 * Security: guarded by the CRON_SECRET env var (set in Vercel → project →
 * environment variables). Requests without the correct Authorization header are
 * rejected with 401.
 *
 * Email send: scaffold only — swap the stub below for your provider call
 * (Resend, Postmark, etc.) before enabling in production.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(req: NextRequest): Promise<Response> {
  // Guard: Vercel sends Authorization: Bearer <CRON_SECRET>. FAIL CLOSED — if the
  // secret is not configured, the endpoint is never publicly callable (it would
  // otherwise read profiles and, once email is wired, send mail to learners).
  const auth = req.headers.get('authorization');
  if (!CRON_SECRET || auth !== `Bearer ${CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  if (!isAdminConfigured()) {
    return Response.json({ skipped: true, reason: 'Supabase admin not configured.' });
  }

  // Email provider (Resend) must be wired before this cron does anything, else it
  // would spin through 500 users building reports it can't deliver. Skip cleanly.
  if (!isEmailConfigured()) {
    return Response.json({ skipped: true, reason: 'Email sender (Resend) not configured.' });
  }

  try {
    // Read with the SERVICE-ROLE admin client (audit P1): this cron has no user
    // session, so the anon client would resolve auth.uid()=null and RLS would
    // return zero rows — the job would silently email nobody. CRON_SECRET (checked
    // above) is what authorizes this privileged read.
    const supabase = createAdminClient();

    // Fetch subscribed learners who have a profile + study activity this week.
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
    const { data: users, error } = await supabase
      .from('profiles')
      .select(`
        id,
        first_name,
        exam_date,
        target_class,
        email_subscribers!left(email, consent)
      `)
      .limit(500);

    if (error) throw error;

    let sent = 0;
    const errors: string[] = [];

    for (const row of users ?? []) {
      try {
        const subscriber = Array.isArray(row.email_subscribers)
          ? (row.email_subscribers as Array<{ email: string; consent: boolean }>)[0]
          : (row.email_subscribers as { email: string; consent: boolean } | null);

        if (!subscriber?.consent || !subscriber?.email) continue;

        // Study activity this week
        const { data: days } = await supabase
          .from('study_days')
          .select('questions_answered')
          .eq('user_id', row.id)
          .gte('day', weekAgo);

        const questionsThisWeek = (days ?? []).reduce(
          (sum, d) => sum + (d.questions_answered ?? 0),
          0,
        );

        // Mastery average
        const { data: mastery } = await supabase
          .from('mastery')
          .select('score')
          .eq('user_id', row.id);

        const scores = (mastery ?? []).map((m) => m.score ?? 0);
        const masteryAverage =
          scores.length > 0 ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length) : 0;

        // Weakest topic
        const { data: weak } = await supabase
          .from('mastery')
          .select('score, topics!inner(title)')
          .eq('user_id', row.id)
          .order('score', { ascending: true })
          .limit(1)
          .maybeSingle();

        const topWeakTopic =
          weak && (weak as unknown as { topics: { title: string } }).topics?.title
            ? (weak as unknown as { topics: { title: string } }).topics.title
            : null;

        // Course title
        const courseTitle = row.target_class ?? null;

        // Exam days left
        const examDaysLeft = row.exam_date
          ? Math.round(
              (Date.parse(`${row.exam_date}T00:00:00Z`) - Date.now()) / 86_400_000,
            )
          : null;

        const report = buildWeeklyReport({
          firstName: row.first_name ?? null,
          email: subscriber.email,
          questionsThisWeek,
          masteryAverage,
          topWeakTopic,
          examDaysLeft: examDaysLeft != null && examDaysLeft > 0 ? examDaysLeft : null,
          courseTitle,
        });

        await sendEmail({
          to: report.to,
          subject: report.subject,
          html: report.html,
          text: report.text,
        });

        sent++;
      } catch (err) {
        reportServerError(err, { boundary: 'cron/weekly-report', userId: row.id });
        errors.push(row.id);
      }
    }

    return Response.json({ ok: true, sent, errors: errors.length });
  } catch (err) {
    reportServerError(err, { boundary: 'cron/weekly-report' });
    return Response.json({ error: 'Internal error.' }, { status: 500 });
  }
}
