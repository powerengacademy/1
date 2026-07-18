'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { Button, Card, Eyebrow } from '@/components/ui';
import { cn } from '@/lib/utils';
import { QUICK_SESSION_BUDGET_MIN } from '@/modules/learning';
import type { SessionPlan, QuickSessionPlan, SessionItem } from '@/modules/learning';

interface SessionPlanCardProps {
  plan: SessionPlan;
  /** The "I have 10 minutes" cut of the same plan (composeQuickSession). */
  quickPlan?: QuickSessionPlan | null;
  weekMessage?: string;
}

const STEP_TYPE_LABEL: Record<SessionItem['type'], string> = {
  review: 'Clear reviews',
  lesson: 'New lesson',
  practice: 'Drill',
  confirm: 'Confirm',
  mock: 'Mock exam',
  continue: 'Continue',
};

/**
 * SessionPlanCard — the adaptive session builder UI (Part 6.5 of the spec).
 *
 * Shows the learner their optimal next session as an explicit numbered plan:
 * "Here's your best {N} minutes right now." Steps are ordered by the coach
 * (reviews → weakest-weighted drills → mock if exam near). The learner starts
 * the first step immediately via the primary CTA, or can navigate to any step.
 *
 * Psychology: implementation intentions (Gollwitzer) — a concrete, time-boxed
 * sequence dramatically raises follow-through vs. a vague "study" intent;
 * decision-paralysis removal (Hick's Law); planning-fallacy correction.
 * (Spec Part 6.5)
 *
 * "Only have 10 minutes?" — a client-side disclosure (no navigation) that swaps
 * the same card to the ten-minute cut for the 11pm shift worker. The full plan
 * stays the default; the control only appears when the full plan actually asks
 * for more than ten minutes and the quick composer produced something to serve.
 */
export function SessionPlanCard({ plan, quickPlan, weekMessage }: SessionPlanCardProps) {
  const [quickOpen, setQuickOpen] = React.useState(false);
  const showQuickToggle =
    Boolean(quickPlan && quickPlan.items.length > 0) && plan.estMinutes > QUICK_SESSION_BUDGET_MIN;
  const quickActive = quickOpen && showQuickToggle;
  if (plan.items.length === 0) {
    // Designed zero-state — never a dead line; the map anchor lights the path.
    return (
      <Card padding="lg" className="flex flex-col gap-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-text-muted">
          Today&apos;s session
        </p>
        <h2 className="font-serif text-h3 font-semibold text-text">Nothing queued yet.</h2>
        <p className="text-body text-text-secondary">
          Open your map below — the first objective you start lights this plan.
        </p>
        <Button asChild variant="ghost" className="min-h-[44px] w-fit">
          <Link href="#course-map">Open the map ↓</Link>
        </Button>
      </Card>
    );
  }

  // The disclosure swaps WHICH plan the card serves — same chrome, same rows.
  const items = quickActive && quickPlan ? quickPlan.items : plan.items;
  const estMinutes = quickActive && quickPlan ? quickPlan.estMinutes : plan.estMinutes;
  const focusLabel = quickActive && quickPlan ? quickPlan.focusLabel : plan.focusLabel;
  const firstItem = items[0]!;

  // /learn's ONE glowing object — the Control Room action card grown into a
  // card: hot top edge, engraved header, serif focus headline, the contract
  // printed under the unchanged CTA.
  return (
    <Card variant="feature" padding="lg" className="relative flex flex-col gap-4 overflow-hidden shadow-lg">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-accent-bright" />
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-text-muted">
          Today&apos;s session — next best action
        </p>
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
          ~{estMinutes} min · {items.length} step{items.length === 1 ? '' : 's'}
        </span>
      </div>
      <h2 className="font-serif text-h3 font-semibold tracking-tight text-text">{focusLabel}</h2>

      {/* The shift-worker escape hatch — quiet, mono, a button (not a link):
          the swap happens in place, nothing navigates. */}
      {showQuickToggle && (
        <button
          type="button"
          onClick={() => setQuickOpen((v) => !v)}
          aria-expanded={quickActive}
          aria-controls="session-plan-steps"
          className="-mt-1 min-h-[44px] w-fit rounded font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted underline decoration-border underline-offset-4 transition-colors hover:text-text hover:decoration-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          {quickActive ? 'Back to the full session' : 'Only have 10 minutes?'}
        </button>
      )}

      {/* Step list */}
      <ol id="session-plan-steps" className="flex flex-col gap-2">
        {items.map((item, i) => (
          <li key={`${item.type}-${i}`}>
            <Link
              href={item.href}
              className="flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-bg p-3 transition-colors hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <span className="flex min-w-0 items-start gap-3">
                <span
                  className={cn(
                    'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-micro font-bold',
                    i === 0
                      ? 'bg-accent text-text-on-accent'
                      : 'bg-surface-2 text-text-muted',
                  )}
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  {/* WRAP (never clip mid-word) — this is the primary action text, and
                      the row has vertical room. line-clamp-2 caps runaway titles. */}
                  <span
                    className={cn(
                      'line-clamp-2 text-body font-semibold',
                      i === 0 ? 'text-text' : 'text-text-secondary',
                    )}
                  >
                    {item.label}
                  </span>
                  <span className="line-clamp-1 text-label text-text-muted">{item.reason}</span>
                </span>
              </span>
              <span className="shrink-0 font-mono text-micro text-text-muted">
                {item.estMinutes}m
              </span>
            </Link>
          </li>
        ))}
      </ol>

      {/* Primary CTA */}
      <Button asChild size="lg" className="w-full">
        <Link href={firstItem.href}>
          {items.length === 1
            ? "Start today's session →"
            : `Start — ${STEP_TYPE_LABEL[firstItem.type]} first →`}
        </Link>
      </Button>

      {/* The contract, printed under the one action (honest note, spec 6.5).
          In the ten-minute cut it becomes the closer — ends on a win. */}
      {quickActive && quickPlan ? (
        <p className="font-mono text-xs leading-relaxed text-text-muted">{quickPlan.closer}</p>
      ) : (
        <p className="font-mono text-xs leading-relaxed text-text-muted">
          Built from what moves your readiness most.
          {plan.note ? ` ${plan.note}` : ''}
          {plan.reviewOverflow > 0 && ` +${plan.reviewOverflow} more reviews later.`}
        </p>
      )}

      {!quickActive && weekMessage && (
        <p className="border-t border-border/60 pt-2 font-mono text-label uppercase tracking-label text-text-muted">
          {weekMessage}
          {/* "Set an exam date" needs a control, not just a commandment (sweep
              #13) — the setter lives on /account. */}
          {/set an exam date/i.test(weekMessage) && (
            <>
              {' '}
              <Link href="/account" className="normal-case text-accent underline underline-offset-4">
                Set it →
              </Link>
            </>
          )}
        </p>
      )}
    </Card>
  );
}
