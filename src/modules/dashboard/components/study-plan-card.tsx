import Link from 'next/link';
import { Button, Card, CardHeader, CardTitle, ProgressRing, Stat, Callout } from '@/components/ui';
import { studyPlanMessage, type StudyPlan } from '../study-plan';

/**
 * StudyPlanCard — "path to exam-ready" + exam countdown (CLAUDE.md §5.2, §6
 * goal-gradient). Pure server component.
 *
 * Readiness is the ONE canonical number (computeReadiness, weighted + mock-gated):
 * the page passes `readinessPercent` + `examReady` so this ring matches the
 * ExamMap / ReadinessTrajectory / Learn-home rather than the divergent avg/80
 * study-plan figure. When the canonical values are omitted (other callers), it
 * falls back to the plan's own figures.
 */
export function StudyPlanCard({
  plan,
  readinessPercent,
  examReady,
}: {
  plan: StudyPlan;
  /** Canonical readiness (computeReadiness) — REQUIRED so the card never renders the
   *  divergent averageMastery/EXAM_READY_MASTERY figure carried on the plan. */
  readinessPercent: number;
  examReady: boolean;
}) {
  const { countdown } = plan;
  const countdownTone = countdown.isPast ? 'default' : 'amber';

  const pct = readinessPercent;
  const ready = examReady;
  // Keep the message consistent with the canonical exam-ready state shown.
  const message = studyPlanMessage(ready, countdown, plan.topicsPerDay, plan.topicsRemaining);

  return (
    <Card as="section" aria-labelledby="study-plan-heading">
      <CardHeader>
        <CardTitle id="study-plan-heading">Path to exam-ready</CardTitle>
      </CardHeader>

      <div className="flex items-center gap-5">
        <ProgressRing value={pct} size={88} label={`${pct}% to exam-ready`} />
        <div className="flex flex-1 flex-col gap-3">
          <Stat
            value={countdown.daysUntilExam === null ? '—' : countdown.label}
            label="Exam countdown"
            tone={countdownTone}
          />
          {plan.topicsPerDay !== null && !ready && (
            <Stat value={plan.topicsPerDay} label="Objectives / day to stay on track" tone="default" />
          )}
        </div>
      </div>

      <Callout tone={ready ? 'live' : 'amber'} className="mt-4">
        {message}
      </Callout>

      {/* One steering action: route to the ONE home (/learn), where the flow
          engine serves the actual next step. This is a pointer, not a second
          home — the message above says what to do; this is how you go do it. */}
      <Button asChild variant="ghost" className="mt-4 w-full">
        <Link href="/learn">{ready ? 'Keep it sharp — open your rounds' : "Go to today's session →"}</Link>
      </Button>
    </Card>
  );
}
