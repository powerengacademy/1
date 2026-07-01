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

export default async function AccountPage({
  searchParams,
}: {
  searchParams?: { checkout?: string };
}) {
  // Stripe Checkout returns here (success URL) — acknowledge the outcome so the
  // learner is never left guessing whether a payment landed. (Moved from the
  // retired /billing page; /billing now redirects here, preserving this query.)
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

  return (
    <div className="py-8">
      <div className="mx-auto flex max-w-xl flex-col gap-8">
        <SectionHeading
          as="h1"
          eyebrow="Your account"
          title="Account & courses"
          sub="Manage your courses and subscription, and keep your profile up to date."
        />

        {/* Stripe checkout return — explicit acknowledgement of a completed or
            cancelled payment so the user is never left guessing. */}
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

        {/* My Courses — the logged-in view of enrolled class(es) + real DROP / ADD /
            CANCEL controls. This replaces the stale "target class" surface and the
            public marketing catalog for signed-in users. */}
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

        {/* Access-until-you-pass ledger — the pricing promise made visible, exactly
            where a subscription rival would be showing a renewal invoice. Self-hides
            for learners with no one-time Pass. */}
        <GuaranteeLedger />

        {/* Focused paper — only renders for learners with 2+ papers in their class.
            Switching focus is free and never touches another paper's progress. */}
        <FocusSelector options={focusOptions.options} current={focusOptions.current} />

        {/* Profile — name, exam date, goal. The stale "target class" field has been
            removed; the learner's class is managed through My Courses above. */}
        <Card padding="lg" className="flex flex-col gap-4">
          <SectionHeading as="h2" title="Profile" sub="Your name, exam date, and study goal." />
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

        <div className="flex justify-center">
          <ReportProblem kind="other" itemRef="account" />
        </div>
      </div>
    </div>
  );
}
