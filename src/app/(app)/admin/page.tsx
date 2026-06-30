import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Card, SectionHeading, Callout, Badge, Button } from '@/components/ui';
import { getProfile } from '@/modules/auth';
import { getFounderMetrics, type FounderMetrics } from '@/modules/admin/metrics';
import { verifyPassReport } from '@/modules/admin/actions';
import { EmergencyStop } from '@/modules/admin/components/emergency-stop';
import { formatCount } from '@/contracts';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

// Per-request, reads live aggregates — never cached.
export const dynamic = 'force-dynamic';

const CAD0 = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  maximumFractionDigits: 0,
});
// AI cost is billed in USD; render the ISO code (e.g. "USD 12.34") so this tile
// can't be misread as one of the CAD figures (both locales emit a bare "$").
const USD2 = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  currencyDisplay: 'code',
  maximumFractionDigits: 2,
});

/** A labelled metric value. `value` is already display-formatted. */
function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card padding="lg" className="flex flex-col gap-1">
      <span className="text-label uppercase text-text-secondary">{label}</span>
      <span className="font-mono text-readout font-semibold tabular-nums text-text">{value}</span>
      {sub && <span className="text-body-sm text-text-secondary">{sub}</span>}
    </Card>
  );
}

function pct(n: number, of: number): string {
  if (of <= 0) return '—';
  return `${Math.round((n / of) * 100)}%`;
}

export default async function AdminPage() {
  // HARD GATE: this page reads ALL learners' data via the service role, so a
  // non-admin must never reach it. getProfile() reads the caller's own role
  // (RLS select-own); role escalation is blocked by the 0024 trigger.
  const profile = await getProfile();
  if (profile?.role !== 'admin') notFound();

  const m: FounderMetrics = await getFounderMetrics();
  const started = m.acquisition[0]?.count ?? 0;
  const totalTokens = m.tutor.inputTokens + m.tutor.outputTokens;

  const tierSummary = m.money.subscribersByTier
    .map((t) => `${t.tier} ${formatCount(t.count)}`)
    .join(' · ');

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <SectionHeading
          as="h1"
          eyebrow="Admin"
          title="Admin dashboard"
          sub="The honest numbers — revenue, the verified pass rate, the acquisition funnel, tutor cost, and content safety."
        />
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/users">User accounts &amp; activity →</Link>
          </Button>
        </div>
        {!m.configured && (
          <Callout tone="amber" role="status">
            The service role is not configured here, so these read zero. Set{' '}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> to read live aggregates.
          </Callout>
        )}
        {m.errored && (
          <Callout tone="fault" role="status">
            Some metrics failed to load and are showing 0 — these are not real zeros. Refresh, or
            check the server logs if it persists.
          </Callout>
        )}
      </header>

      <EmergencyStop />

      {/* Revenue — the headline metric. */}
      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-display-2 font-semibold text-text">Revenue</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Tile
            label="Active subscribers"
            value={formatCount(m.money.activeSubscribers)}
            sub={tierSummary || 'recurring plans (active + grace)'}
          />
          <Tile
            label="MRR"
            value={CAD0.format(m.money.mrrCad)}
            sub={m.money.mrrPartial ? 'excl. seat-based / custom plans' : 'monthly recurring revenue'}
          />
          <Tile
            label="New paid (30d)"
            value={formatCount(m.money.newPaid30d)}
            sub="new passes + subscriptions"
          />
          <Tile
            label="AI cost (30d)"
            value={USD2.format(m.money.aiCostUsd30d)}
            sub={`token-based estimate (USD)${m.money.aiCostCapped ? ' · capped sample' : ''}`}
          />
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Tile
            label="Active passes"
            value={formatCount(m.money.activePasses)}
            sub="one-time Paper / Class passes"
          />
          <Tile
            label="Pass revenue (30d)"
            value={CAD0.format(m.money.passRevenue30dCad)}
            sub="new one-time passes (list-price est.)"
          />
        </div>
      </section>

      {/* North star — verified pass rate. Shows "—" until there is VERIFIED data. */}
      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-display-2 font-semibold text-text">North star — verified pass rate</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Card padding="lg" className="flex flex-col gap-1 sm:col-span-1">
            <span className="text-label uppercase text-text-secondary">Verified pass rate</span>
            <span className="font-mono text-big-stat font-semibold tabular-nums text-text">
              {m.northStar.passRatePct === null ? '—' : `${m.northStar.passRatePct}%`}
            </span>
            <span className="text-body-sm text-text-secondary">
              {m.northStar.verified > 0
                ? `${formatCount(m.northStar.verifiedPassed)} of ${formatCount(m.northStar.verified)} verified results`
                : 'No verified results yet — never a number we have not earned.'}
            </span>
          </Card>
          <Tile
            label="Self-reported"
            value={formatCount(m.northStar.selfReported)}
            sub="learner-submitted outcomes (unverified)"
          />
          <Tile
            label="Awaiting verification"
            value={formatCount(Math.max(0, m.northStar.selfReported - m.northStar.verified))}
            sub="confirm these to grow the published rate"
          />
        </div>
      </section>

      {/* Content safety — verification pipeline + the verify action. */}
      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-display-2 font-semibold text-text">Content verification</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Tile
            label="Questions human-verified"
            value={formatCount(m.content.questions.humanVerified)}
            sub="cleared to ship"
          />
          <Tile label="Questions AI-drafted" value={formatCount(m.content.questions.aiDrafted)} sub="need review" />
          <Tile label="Questions draft" value={formatCount(m.content.questions.draft)} />
          <Tile label="Questions rejected" value={formatCount(m.content.questions.rejected)} />
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Tile
            label="Lessons published"
            value={formatCount(m.content.lessons.published)}
            sub="by content status (no verify flag)"
          />
          <Tile label="Lessons draft" value={formatCount(m.content.lessons.draft)} />
        </div>

        <Card padding="lg" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <span className="text-label uppercase text-text-secondary">Outcomes awaiting verification</span>
            <Badge tone="neutral" mono>
              {formatCount(m.content.awaiting.length)}
            </Badge>
          </div>
          {m.content.awaiting.length === 0 ? (
            <p className="text-body-sm text-text-secondary">Nothing awaiting verification.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {m.content.awaiting.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-body text-text">{r.classLevel} class</span>
                    <Badge tone={r.passed ? 'success' : 'neutral'}>{r.passed ? 'Passed' : 'Failed'}</Badge>
                    {r.score !== null && (
                      <span className="font-mono text-body-sm tabular-nums text-text-secondary">{r.score}%</span>
                    )}
                    <span className="text-body-sm text-text-secondary">
                      {r.examDate ? new Date(r.examDate).toLocaleDateString('en-CA') : 'no exam date'}
                    </span>
                  </div>
                  <form action={verifyPassReport}>
                    <input type="hidden" name="id" value={r.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      Verify
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {/* Acquisition funnel — DISTINCT learners per stage. */}
      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-display-2 font-semibold text-text">Acquisition funnel</h2>
        <p className="text-body-sm text-text-secondary">
          Distinct learners reaching each stage (deduplicated per person).
          {m.acquisitionCapped ? ' Some stages hit the scan cap, so those counts are a floor.' : ''}
        </p>
        <Card padding="lg" className="flex flex-col divide-y divide-border">
          {m.acquisition.map((step) => (
            <div key={step.event} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
              <span className="text-body text-text">{step.label}</span>
              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums text-text">{formatCount(step.count)}</span>
                <Badge tone="neutral" mono>
                  {pct(step.count, started)}
                </Badge>
              </div>
            </div>
          ))}
        </Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Tile label="Checkout started" value={formatCount(m.revenue.checkoutStarted)} sub="events" />
          <Tile
            label="Checkout succeeded"
            value={formatCount(m.revenue.checkoutSucceeded)}
            sub={`${pct(m.revenue.checkoutSucceeded, m.revenue.checkoutStarted)} of starts (events)`}
          />
        </div>
      </section>

      {/* Tutor cost (token volume; $ from your Anthropic dashboard). */}
      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-display-2 font-semibold text-text">Tutor usage (last 30 days)</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Tile label="Turns" value={formatCount(m.tutor.turns)} sub="last 30 days" />
          <Tile label="Input tokens" value={formatCount(m.tutor.inputTokens)} />
          <Tile label="Output tokens" value={formatCount(m.tutor.outputTokens)} />
          <Tile
            label="Total tokens"
            value={formatCount(totalTokens)}
            sub={m.tutor.tokensCapped ? 'capped sample — see Anthropic for exact' : undefined}
          />
        </div>
      </section>

      {/* Engagement + learners. */}
      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-display-2 font-semibold text-text">Engagement</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Tile label="Learners" value={formatCount(m.learners.total)} />
          <Tile
            label="Onboarded"
            value={formatCount(m.learners.onboarded)}
            sub={`${pct(m.learners.onboarded, m.learners.total)} of learners`}
          />
          <Tile label="Lessons completed" value={formatCount(m.engagement.lessonsCompleted)} />
          <Tile label="Objectives mastered" value={formatCount(m.engagement.masteryPassed)} />
          <Tile label="Exams submitted" value={formatCount(m.engagement.examsSubmitted)} />
        </div>
      </section>

      <p className="text-body-sm text-text-secondary">
        Generated {new Date(m.generatedAt).toLocaleString('en-CA')}. Visible to admins only.
      </p>
    </div>
  );
}
