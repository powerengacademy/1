import { ShieldCheck } from 'lucide-react';
import { Card, Eyebrow } from '@/components/ui';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { reportServerError } from '@/lib/monitoring/report';

/**
 * Access-Until-Pass Guarantee Ledger (feature roadmap #19).
 *
 * Turns the pricing moat from fine print into a felt, recurring reassurance:
 * for every one-time Pass the learner owns, show WHEN they paid, that nothing
 * has been billed since, and the promise that a failed sitting reopens access
 * free. This is exactly the moment a subscription competitor would be sending
 * a renewal invoice — we show a ledger with zero renewals instead.
 *
 * Reads the learner's OWN enrollments under RLS (display only — access
 * decisions stay in the access-resolver). Self-hides when the learner owns no
 * one-time Pass (free / practice-subscription users), and on any read error
 * (a trust surface must never render an error state).
 */

interface LedgerRow {
  id: string;
  grantedAt: string;
  courseTitle: string;
  paperCode: string | null;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function monthsSince(iso: string): number {
  const then = new Date(iso).getTime();
  return Math.max(0, Math.floor((Date.now() - then) / (30.44 * 86_400_000)));
}

export async function GuaranteeLedger() {
  if (!isSupabaseConfigured) return null;
  const user = await getCachedUser();
  if (!user) return null;

  let rows: LedgerRow[] = [];
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('enrollments')
      .select('id, granted_at, active, source, courses ( title ), papers ( code )')
      .eq('user_id', user.id)
      .eq('active', true)
      .order('granted_at', { ascending: true });
    if (error) throw error;
    rows = ((data ?? []) as unknown as Array<{
      id: string;
      granted_at: string;
      source: string;
      courses: { title: string } | { title: string }[] | null;
      papers: { code: string } | { code: string }[] | null;
    }>)
      // The ledger is about the PURCHASE promise — comp/admin grants don't belong.
      .filter((r) => r.source === 'level_pass' || r.source === 'all_access')
      .map((r) => {
        const course = Array.isArray(r.courses) ? r.courses[0] : r.courses;
        const paper = Array.isArray(r.papers) ? r.papers[0] : r.papers;
        return {
          id: r.id,
          grantedAt: r.granted_at,
          courseTitle: course?.title ?? 'Your course',
          paperCode: paper?.code ?? null,
        };
      });
  } catch (err) {
    reportServerError(err, { boundary: 'guarantee-ledger' });
    return null;
  }

  if (rows.length === 0) return null;

  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <ShieldCheck size={18} aria-hidden="true" className="text-success" />
        <Eyebrow>Access until you pass</Eyebrow>
      </div>
      <ul className="flex flex-col gap-4">
        {rows.map((r) => {
          const months = monthsSince(r.grantedAt);
          return (
            <li key={r.id} className="flex flex-col gap-1 border-l-2 border-success pl-4">
              <p className="text-body font-semibold text-text">
                {r.courseTitle}
                {r.paperCode ? ` · Paper ${r.paperCode}` : ''}
              </p>
              <p className="font-mono text-body-sm tabular-nums text-text-secondary">
                Paid once on {fmtDate(r.grantedAt)} · Renewals billed since: 0
              </p>
              {months >= 1 && (
                <p className="text-body-sm text-text-secondary">
                  {months} month{months === 1 ? '' : 's'} in — a monthly plan would have billed you
                  every one of them.
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-body-sm text-text-muted">
        Miss the pass mark at your sitting? Tell us and we reopen your access free — you never pay
        to fail.
      </p>
    </Card>
  );
}
