import Link from 'next/link';
import { Badge } from '@/components/ui';
import { PASS_MARK } from '@/contracts';
import { MOCK_PASS_THRESHOLD, REQUIRED_MOCKS } from '@/modules/learning';

/**
 * A modest "past sittings" ledger for /exam — every row links to its permanent
 * replay page (/exam/attempts/[id]), so a graded review is never one refresh
 * from loss. Server-rendered, presentational only; the page does the querying.
 */

export interface SittingSummary {
  id: string;
  submittedAtIso: string;
  paperCode: string | null;
  /** 0-100. */
  scorePct: number;
  /** Counts toward the exam-ready mock gate (per-paper + timed + >= threshold). */
  qualifying: boolean;
  /** Cleared the SOPEEC pass bar. */
  passed: boolean;
}

function sittingDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function RecentSittings({ sittings }: { sittings: SittingSummary[] }) {
  if (sittings.length === 0) return null;
  return (
    <section aria-label="Past sittings" className="flex flex-col gap-2">
      <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
        Past sittings{' '}
        <span className="normal-case tracking-normal">
          — qualifying at {Math.round(MOCK_PASS_THRESHOLD * 100)}%+ banks toward your{' '}
          {REQUIRED_MOCKS} mocks
        </span>
      </h2>
      <ul className="flex flex-col gap-2">
        {sittings.map((s) => (
          <li key={s.id}>
            <Link
              href={`/exam/attempts/${s.id}`}
              className="flex min-h-[52px] items-center justify-between gap-3 rounded-lg border border-border bg-surface-1 px-4 py-2.5 transition-colors hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="flex min-w-0 items-baseline gap-3">
                <span className="whitespace-nowrap font-mono text-[12px] tabular-nums text-text-muted">
                  {sittingDate(s.submittedAtIso)}
                </span>
                <span className="truncate text-body text-text">
                  {s.paperCode ? `Paper ${s.paperCode}` : 'Whole class'}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2.5">
                <span className="font-mono text-body font-semibold tabular-nums text-text">
                  {s.scorePct}%
                </span>
                <Badge tone={s.qualifying ? 'live' : s.passed ? 'neutral' : 'amber'}>
                  {s.qualifying
                    ? 'Qualifying'
                    : s.passed
                      ? 'Pass'
                      : `Below ${Math.round(PASS_MARK * 100)}`}
                </Badge>
                <span aria-hidden="true" className="font-mono text-label text-accent">
                  →
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
