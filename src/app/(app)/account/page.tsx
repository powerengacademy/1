import Link from 'next/link';
import type { Metadata } from 'next';
import { Button, Callout, Card, ErrorState, SectionHeading } from '@/components/ui';
import { getProfile, getUser } from '@/modules/auth';
import { AccountForm } from '@/modules/auth/components/account-form';
import { ChangePasswordCard } from '@/modules/auth/components/change-password-card';
import { getMyCourses } from '@/modules/academy';
import { MyCourses } from '@/modules/academy/components/my-courses';
import { getBillingStatus } from '@/modules/payments/portal';
import { getFocusOptions } from '@/modules/learning/focus-data';
import { FocusSelector } from '@/modules/learning/components/focus-selector';
import { GuaranteeLedger } from '@/modules/payments/components/guarantee-ledger';
import { ReportProblem } from '@/components/feedback/report-problem';
import { reportServerError } from '@/lib/monitoring/report';

export const metadata: Metadata = { title: 'Account' };

// Reads the request session — never prerender a per-user page.
export const dynamic = 'force-dynamic';

/** Days until an ISO date (UTC-safe); null when unset or past — same rule as
 *  the dashboard countdown (never a negative "days out"). */
function daysUntil(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const target = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(target)) return null;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const diff = Math.round((target - today.getTime()) / 86_400_000);
  return diff >= 0 ? diff : null;
}

/**
 * /account — THE OPERATOR'S FILE (Direction A "Full Heat"): an iron identity
 * plate (name, on-file-since, goal, the countdown instrument, an engraved
 * CLASS/FOCUS/COURSES/EXAM strip) with the Guarantee Ledger docked into it as
 * the file's engraving — the brand promise as a physical artifact — then a
 * records-vs-settings grid. All data plumbing unchanged.
 */
export default async function AccountPage({
  searchParams,
}: {
  searchParams?: { checkout?: string };
}) {
  // Stripe Checkout can still return here (legacy links) — acknowledge the
  // outcome so the learner is never left guessing whether a payment landed.
  const checkout = searchParams?.checkout;

  // The (app) layout already gates auth; these are guaranteed present, but we
  // guard defensively so the page renders sensibly even if called directly or
  // if the session lapsed mid-flow. A thrown fetch degrades to ErrorState
  // (with a refresh) rather than a white screen.
  let user: Awaited<ReturnType<typeof getUser>> = null;
  let profile: Awaited<ReturnType<typeof getProfile>> = null;
  let courses: Awaited<ReturnType<typeof getMyCourses>>['courses'] = [];
  let billing: Awaited<ReturnType<typeof getBillingStatus>> | null = null;
  let loadFailed = false;
  try {
    const [u, p, mc, b] = await Promise.all([
      getUser(),
      getProfile(),
      getMyCourses(),
      getBillingStatus(),
    ]);
    user = u;
    profile = p;
    courses = mc.courses;
    billing = b;
  } catch (err) {
    reportServerError(err, { boundary: 'account/page', route: '/account' });
    loadFailed = true;
  }

  // Focus selector options (secondary — never break the page if this fails; it
  // also self-hides when the learner's class has fewer than two papers).
  let focusOptions: Awaited<ReturnType<typeof getFocusOptions>> = { options: [], current: null };
  try {
    focusOptions = await getFocusOptions();
  } catch (err) {
    reportServerError(err, { boundary: 'account/page', route: '/account', stage: 'focus' });
  }

  const days = daysUntil(profile?.examDate ?? null);
  const focusLabel = focusOptions.current
    ? `Paper ${focusOptions.options.find((o) => o.paperId === focusOptions.current)?.code ?? '—'}`
    : profile?.targetClass
      ? 'Whole class'
      : '—';

  return (
    <div className="flex flex-col gap-6">
      {/* Payment acknowledgement precedes everything. */}
      {checkout === 'success' && (
        <Callout tone="success" role="status">
          Payment received — your access is active. If anything below looks off, refresh in a
          moment; it can take a few seconds to sync.
        </Callout>
      )}
      {checkout === 'cancelled' && (
        <Callout tone="neutral" role="status">
          No charge was made — your checkout was cancelled. You can pick up where you left off any
          time from{' '}
          <Link className="text-accent underline" href="/pricing">
            pricing
          </Link>
          .
        </Callout>
      )}

      {/* THE OPERATOR PLATE — identity on iron; the Guarantee Ledger docks in
          as its engraving. Degrades gracefully (never white-screens). */}
      <section
        aria-labelledby="operator-plate-heading"
        className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
      >
        <div className="p-6 md:p-8 lg:grid lg:grid-cols-[1fr_auto] lg:items-center lg:gap-10">
          <div>
            <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
              <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" /> Operator&apos;s file
            </p>
            <h1
              id="operator-plate-heading"
              className="mt-4 font-serif text-[30px] font-semibold leading-[1.08] tracking-tight text-on-iron sm:text-[36px]"
            >
              <span className="sr-only">Account &amp; courses — </span>
              {profile?.firstName || 'Operator'}
            </h1>
            <p className="mt-2 font-mono text-[12px] tracking-[0.06em] text-on-iron-muted">
              {user?.email || '—'}
              {profile?.createdAt ? ` · on file since ${new Date(profile.createdAt).getFullYear()}` : ''}
            </p>
            {profile?.goal && (
              <p className="mt-3 max-w-[52ch] text-[14px] leading-relaxed text-on-iron-muted">
                Goal — &ldquo;{profile.goal}&rdquo;
              </p>
            )}
            {/* The page's ONE action — only when it's genuinely the next best
                action (a settings file at rest has no competing primaries). */}
            {days === null && (
              <>
                <Button asChild className="mt-5 w-full sm:w-auto">
                  <Link href="#profile">Set your exam date</Link>
                </Button>
                <p className="mt-2 font-mono text-[11px] leading-relaxed text-on-iron-muted">
                  Calibrates your countdown and daily pacing — change it anytime.
                </p>
              </>
            )}
          </div>
          {/* The countdown instrument — honest data only (no readiness here). */}
          <div className="mt-6 w-fit rounded-2xl bg-surface-1 px-6 py-4 text-text shadow-lg lg:mt-0">
            {days !== null ? (
              <>
                <p className="font-mono text-[40px] font-semibold leading-none tabular-nums text-accent">
                  {days}
                </p>
                <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary">
                  Days to exam
                </p>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-text-secondary">
                  {new Date(`${(profile?.examDate ?? '').slice(0, 10)}T00:00:00Z`).toLocaleDateString(
                    'en-CA',
                    { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' },
                  )}
                </p>
              </>
            ) : (
              <>
                <p className="font-mono text-[40px] font-semibold leading-none tabular-nums text-text-muted">
                  —
                </p>
                <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary">
                  Exam date not set
                </p>
              </>
            )}
          </div>
        </div>
        <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 lg:grid-cols-4">
          <PlateCell label="Class">
            {profile?.targetClass ? `${profile.targetClass} Class` : '—'}
          </PlateCell>
          <PlateCell label="Focus">{focusLabel}</PlateCell>
          <PlateCell label="Courses">{courses.length}</PlateCell>
          <PlateCell label="Exam">
            {profile?.examDate
              ? new Date(`${profile.examDate.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-CA', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  timeZone: 'UTC',
                })
              : 'Not set'}
          </PlateCell>
        </dl>
        {/* The brand promise, engraved into the file (self-hides without a Pass). */}
        <GuaranteeLedger />
      </section>

      {/* RECORDS vs INSTRUMENT SETTINGS. */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-7">
          <Card padding="lg">
            {loadFailed ? (
              <ErrorState
                title="We couldn't load your courses"
                description="This is on our side. Refresh to try again — your enrollments and any payment are unaffected."
              >
                <Button asChild variant="ghost" className="mt-2 min-h-[44px]">
                  <Link href="/account">Refresh</Link>
                </Button>
              </ErrorState>
            ) : (
              <MyCourses
                courses={courses}
                billing={
                  billing
                    ? {
                        configured: billing.configured,
                        hasCustomer: billing.hasCustomer,
                        hasSubscription: billing.hasSubscription,
                        // Display-safe only — stripeCustomerId is never forwarded.
                        summary: billing.summary,
                      }
                    : {
                        configured: false,
                        hasCustomer: false,
                        hasSubscription: false,
                        summary: null,
                      }
                }
              />
            )}
          </Card>
        </div>
        <div className="flex flex-col gap-6 lg:col-span-5">
          {/* Focused paper — self-hides for single-paper classes. */}
          <FocusSelector options={focusOptions.options} current={focusOptions.current} />

          {/* Profile — anchor target for the plate CTA + the dashboard link. */}
          <Card padding="lg" id="profile" tabIndex={-1} className="flex scroll-mt-24 flex-col gap-4">
            <SectionHeading
              as="h2"
              eyebrow="Instrument settings"
              title="Profile & exam date"
              sub="Name, goal, and the exam date your countdown calibrates from."
            />
            {loadFailed ? (
              <ErrorState
                title="We couldn't load your profile"
                description="Refresh to try again — your saved details are safe."
              >
                <Button asChild variant="ghost" className="mt-2 min-h-[44px]">
                  <Link href="/account">Refresh</Link>
                </Button>
              </ErrorState>
            ) : profile ? (
              <AccountForm profile={profile} email={user?.email ?? ''} />
            ) : (
              <ErrorState
                title="We couldn't load your profile"
                description="Try refreshing, or sign in again to continue."
              >
                <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                  <Button asChild variant="ghost" className="min-h-[44px]">
                    <Link href="/account">Refresh</Link>
                  </Button>
                  <Button asChild variant="ghost" className="min-h-[44px]">
                    <Link href="/login?next=/account">Sign in again</Link>
                  </Button>
                </div>
              </ErrorState>
            )}
          </Card>

          {/* Security — change password (e.g. to replace a temporary one). */}
          <ChangePasswordCard />
        </div>
      </div>

      <div className="flex justify-center">
        <ReportProblem kind="other" itemRef="account" />
      </div>
    </div>
  );
}

function PlateCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-on-iron/10 px-6 py-3.5 first:border-t-0 lg:border-t-0 lg:[&+&]:border-l lg:[&+&]:border-on-iron/10">
      <dt className="sr-only">{label}</dt>
      <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
        {label}{' '}
        <span className="font-semibold normal-case tracking-normal text-on-iron">{children}</span>
      </dd>
    </div>
  );
}
