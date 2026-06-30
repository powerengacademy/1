'use client';

import * as React from 'react';
import Link from 'next/link';
import { BookOpen, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Callout,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ProgressBar,
  toast,
} from '@/components/ui';
import { dropCourse } from '../actions';
import type { ManagedCourse } from '../select';
import type { SubscriptionStatus, SubscriptionTier } from '@/contracts';
import type { BillingInterval } from '@/modules/payments/pricing';

/**
 * My Courses — the logged-in learner's view of their ENROLLED class(es) with real
 * management controls (DROP / ADD / CANCEL). This is the account-area replacement
 * for the public marketing catalog ("Start free / Log in"): it shows what the user
 * already has, not a conversion funnel.
 *
 * Controls:
 *  - DROP: a CONFIRMED action that removes the user's own enrollment row via the
 *    dropCourse server action (RLS-scoped). Never runs without confirmation. Only
 *    offered for courses backed by a real enrollment row — a class held through an
 *    all-access plan is shown but isn't droppable (there's nothing to remove and we
 *    never touch plan access here).
 *  - ADD: deep-links to the catalog (/courses) for enrollment/checkout — NOT the
 *    public marketing funnel.
 *  - CANCEL: see ManageSubscriptionButton — opens the Stripe-hosted billing portal.
 */

/** Display-safe subscription summary (mirrors payments/portal BillingSummary). */
export interface BillingSummaryView {
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  planName: string;
  priceCad: number | null;
  interval: BillingInterval | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

/** The serializable shape the server page passes down (no secrets). */
export interface MyCoursesViewModel {
  courses: ManagedCourse[];
  billing: {
    configured: boolean;
    hasCustomer: boolean;
    hasSubscription: boolean;
    /** Plan summary for the Subscription section, or null when there's no sub. */
    summary: BillingSummaryView | null;
  };
}

export function MyCourses({ courses, billing }: MyCoursesViewModel) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-h3 font-semibold text-text">My courses</h2>
        <Button asChild variant="ghost" className="min-h-[44px]">
          <Link href="/courses">
            <Plus size={16} aria-hidden="true" />
            Add a course
          </Link>
        </Button>
      </div>

      {courses.length === 0 ? (
        <Card variant="dashed" padding="lg">
          <EmptyState
            icon={BookOpen}
            title="You're not enrolled in a course yet"
            description="Add a course to start working through its full syllabus, exam simulator, and spaced-repetition review."
            action={
              <Button asChild className="min-h-[44px]">
                <Link href="/courses">Add a course</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-4">
          {courses.map((c) => (
            <li key={c.classLevel}>
              <CourseRow course={c} />
            </li>
          ))}
        </ul>
      )}

      <ManageSubscriptionButton billing={billing} />
    </div>
  );
}

function CourseRow({ course }: { course: ManagedCourse }) {
  // ALWAYS enter the in-app learning space. The old `/courses/${slug}` target is the
  // MARKETING course-detail page (MarketingHeader + Footer), which ejected the
  // learner out of the sealed app and ran the whole lesson session under the
  // acquisition funnel. /learn is the authenticated class home.
  const enterHref = '/learn';
  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="font-serif text-card-h3 font-semibold text-text">{course.title}</h3>
          {/* "Included in your plan" ONLY when a real plan covers the lessons; the
              target_class alone (free / practice) does not — show an honest label. */}
          {course.source === 'plan' && (
            <span className="text-label text-text-secondary">Included in your plan</span>
          )}
          {course.source === 'none' && (
            <span className="text-label text-text-muted">
              Guided lessons are not in your current plan
            </span>
          )}
        </div>
        {course.isActive && (
          <Badge tone="amber" mono>
            ACTIVE
          </Badge>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-label text-text-secondary">
          <span className="font-mono uppercase tracking-label">Mastery</span>
          <span className="font-mono text-text">{course.progressPct}%</span>
        </div>
        <ProgressBar value={course.progressPct} label={`${course.title} mastery`} gradient />
      </div>

      <div className="flex flex-wrap gap-3">
        {course.lessonAccess ? (
          // Lessons are covered — the in-app class home is a real destination.
          <Button asChild className="min-h-[44px]">
            <Link href={enterHref}>Continue</Link>
          </Button>
        ) : (
          // Not covered — route to the upgrade path instead of dead-ending at an
          // RLS-gated lesson the learner can't open.
          <Button asChild className="min-h-[44px]">
            <Link href="/pricing">Unlock this class</Link>
          </Button>
        )}
        {course.hasEnrollmentRow && course.courseId && (
          <DropCourseButton courseId={course.courseId} title={course.title} />
        )}
      </div>
    </Card>
  );
}

function DropCourseButton({ courseId, title }: { courseId: string; title: string }) {
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  function confirmDrop() {
    startTransition(async () => {
      const res = await dropCourse(courseId);
      if (res.ok) {
        toast.success(res.message);
        setOpen(false);
        // The server action revalidated /account; refresh to reflect the change.
        window.location.reload();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="ghost"
        className="min-h-[44px]"
        onClick={() => setOpen(true)}
        aria-label={`Drop ${title}`}
      >
        Drop course
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Drop {title}?</DialogTitle>
          <DialogDescription>
            This removes your enrollment in this course. Your progress is kept, but you&apos;ll lose
            access to its lessons, exam simulator, and review queue unless your plan covers it. You
            can add it back any time.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" className="min-h-[44px]" onClick={() => setOpen(false)}>
            Keep course
          </Button>
          <Button
            variant="destructive"
            className="min-h-[44px]"
            loading={pending}
            onClick={confirmDrop}
          >
            Drop course
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Badge tone for a subscription status (color is never the only signal — text too). */
const STATUS_DISPLAY: Record<
  SubscriptionStatus,
  { label: string; tone: 'live' | 'success' | 'amber' | 'neutral' | 'fault' }
> = {
  trialing: { label: 'Trial', tone: 'live' },
  active: { label: 'Active', tone: 'success' },
  past_due: { label: 'Past due', tone: 'amber' },
  canceled: { label: 'Canceled', tone: 'neutral' },
  incomplete: { label: 'Incomplete', tone: 'neutral' },
  incomplete_expired: { label: 'Expired', tone: 'neutral' },
  unpaid: { label: 'Unpaid', tone: 'fault' },
  paused: { label: 'Paused', tone: 'neutral' },
};

/** "$149 CAD / mo" style price line, or null when the plan has no list price. */
function formatPrice(priceCad: number | null, interval: BillingInterval | null): string | null {
  if (priceCad == null) return null;
  const per = interval === 'month' ? ' / mo' : interval === 'year' ? ' / yr' : '';
  return `$${priceCad} CAD${per}`;
}

/** Stable, timezone-safe date label (UTC) — avoids SSR/CSR hydration drift. */
function formatPeriodEnd(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-CA', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/** The plan summary: name, price, a status Badge, and the renewal / cancel line. */
function SubscriptionSummary({ summary }: { summary: BillingSummaryView }) {
  const status = STATUS_DISPLAY[summary.status];
  const price = formatPrice(summary.priceCad, summary.interval);
  const periodEnd = formatPeriodEnd(summary.currentPeriodEnd);

  let timing: string | null = null;
  if (summary.cancelAtPeriodEnd) {
    timing = periodEnd ? `Cancels on ${periodEnd}` : 'Cancels at the end of the current period';
  } else if (periodEnd && (summary.status === 'active' || summary.status === 'trialing')) {
    timing = `Renews on ${periodEnd}`;
  } else if (periodEnd && summary.status === 'past_due') {
    timing = `Payment past due — access through ${periodEnd}`;
  } else if (periodEnd) {
    timing = `Access through ${periodEnd}`;
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-surface-1 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="font-serif text-card-h3 font-semibold text-text">{summary.planName}</span>
          {price && <span className="text-label text-text-secondary">{price}</span>}
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      {timing && <p className="text-label text-text-secondary">{timing}</p>}
    </div>
  );
}

/**
 * Subscription section — the plan summary (when there's a subscription) plus the
 * "Manage / cancel" control. The latter POSTs to the Stripe Billing Portal route
 * and redirects to the Stripe-hosted portal where the user can cancel. Stripe
 * hosts the whole flow; cancellation flows back through our webhook, so this does
 * NOT touch our access enforcement. Degrades gracefully when billing isn't
 * configured or there's nothing to manage (the route returns a clear message).
 */
function ManageSubscriptionButton({ billing }: { billing: MyCoursesViewModel['billing'] }) {
  const [loading, setLoading] = React.useState(false);

  if (!billing.configured) {
    return (
      <Callout tone="neutral" role="status">
        Subscription management isn&apos;t configured yet. Once billing is live, you&apos;ll be able to manage
        or cancel your plan here.
      </Callout>
    );
  }

  if (!billing.summary && !billing.hasSubscription && !billing.hasCustomer) {
    return (
      <Callout tone="neutral" role="status">
        You don&apos;t have a subscription to manage.{' '}
        <Link className="text-accent underline" href="/pricing">
          See plans
        </Link>{' '}
        to get started.
      </Callout>
    );
  }

  async function openPortal() {
    setLoading(true);
    try {
      const res = await fetch('/api/stripe/portal', { method: 'POST' });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error ?? 'Could not open the billing portal.');
        return;
      }
      window.location.href = data.url;
    } catch {
      toast.error('Network error — please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-6">
      <h2 className="font-serif text-h3 font-semibold text-text">Subscription</h2>
      {billing.summary ? (
        <SubscriptionSummary summary={billing.summary} />
      ) : (
        <p className="text-body text-text-secondary">
          Manage your plan, update payment details, or cancel — securely through Stripe.
        </p>
      )}
      {(billing.hasSubscription || billing.hasCustomer) && (
        <div>
          <Button variant="ghost" className="min-h-[44px]" loading={loading} onClick={openPortal}>
            Manage / cancel subscription
          </Button>
        </div>
      )}
    </div>
  );
}
