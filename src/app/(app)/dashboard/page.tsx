import type { Metadata } from 'next';
import { SectionHeading, Callout } from '@/components/ui';
import { getDashboardData } from '@/modules/dashboard';
import { overallMastery } from '@/modules/dashboard/mastery';
import { getLearningOverview } from '@/modules/learning/data';
import { EXAM_WEIGHTINGS, sectionKeyFromTitle } from '@/modules/learning';
import { climbFraming } from '@/modules/dashboard/climb';
import { ClimbSummary } from '@/modules/dashboard/components/climb-summary';
import { StudyPlanCard } from '@/modules/dashboard/components/study-plan-card';
import { WeakAreas } from '@/modules/dashboard/components/weak-areas';
import { AnalyticsStrip } from '@/modules/dashboard/components/analytics-strip';
import { StudyLog } from '@/components/dashboard/StudyLog';
import { ExamMapDrillable } from '@/modules/learning/components/exam-map-drillable';
import { MasteryGridDrillable } from '@/modules/learning/components/mastery-grid-drillable';
import { PassReportCard } from '@/modules/growth/components/pass-report-card';

export const metadata: Metadata = {
  title: 'Progress',
  description: 'Your climb so far — mastery gauges, streak, study plan, and your weakest areas.',
};

// The dashboard is per-user and reads live state — never statically cached.
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  // getDashboardData never throws; getLearningOverview provides the ExamMap data.
  const [data, overview] = await Promise.all([getDashboardData(), getLearningOverview()]);

  // Distinct top-level states so a fresh learner never sees a blank/zeroed wall
  // with no guidance, and a finished learner gets acknowledged.
  const isFreshLearner =
    !data.learnerState.hasCompletedDiagnostic && data.topics.every((t) => !t.practiced);
  const allMastered =
    data.hasContent && data.topics.length > 0 && data.masteredCount === data.topics.length;

  // Build ExamMap data from learning overview (per-objective band + section weights).
  const examObjectives: import('@/modules/learning/components/exam-map').ExamMapObjective[] =
    overview.path.sections.flatMap((section) => {
      const key = sectionKeyFromTitle(section.title) ?? section.title;
      return section.objectives.map((obj) => ({
        objectiveId: obj.objectiveId,
        title: obj.title,
        band: obj.band as 'solid' | 'shaky' | 'weak' | 'untouched' | 'confirm',
        mastery: obj.mastery,
        sectionKey: key,
        sectionTitle: section.title,
      }));
    });
  const paperCode = overview.path.sections.find((s) => s.paperCode)?.paperCode ?? null;
  const paperWeighting = paperCode ? EXAM_WEIGHTINGS[paperCode] : null;
  const sectionWeights: Record<string, number> = paperWeighting?.sections ?? {};
  // Approximate greenMarks: solid objective share of section weight.
  const greenMarks = Math.round(
    examObjectives
      .filter((o) => o.band === 'solid')
      .reduce((sum, o) => {
        const sectionMark = sectionWeights[o.sectionKey] ?? 0;
        const inSection = examObjectives.filter((x) => x.sectionKey === o.sectionKey).length;
        return sum + (inSection > 0 ? sectionMark / inSection : 0);
      }, 0),
  );
  const showExamMap = examObjectives.length > 0;

  // Climb-not-cliff framing (cold-user audit P1): lead with how far they've climbed.
  const total = data.topics.length;
  const practiced = data.topics.filter((t) => t.practiced).length;
  // ONE canonical overall-mastery integer (single rounding) shared by the
  // AnalyticsStrip readout and the ClimbSummary gauge so they never disagree.
  const averageMastery = overallMastery(data.topics);
  const climb = climbFraming({ total, mastered: data.masteredCount, practiced, averageMastery });

  return (
    <div className="flex flex-col gap-8">
      {/* No ReturnGreeting here — the greeting lives only at the top of /learn
          (spec 4.3); this Progress view never greets (it reads as "Progress",
          never "Welcome back"). */}

      {/* Non-blocking notice when a live read failed and we fell back. The page
          still works; this just explains stale/empty numbers and offers a retry. */}
      {data.loadError && (
        <Callout tone="amber" role="status">
          We couldn&apos;t fully refresh your dashboard just now — some numbers may be out of date. Your
          progress is safe.{' '}
          <a href="/dashboard" className="font-medium underline underline-offset-2">
            Try again
          </a>
          .
        </Callout>
      )}

      {/* Header — the SECONDARY Progress page (NOT a second home): /learn is the
          daily home; this view is the climb-so-far summary, reached from the avatar
          menu. So it reads as "Progress", never "Welcome back" (V2 §5.2). */}
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            as="h1"
            eyebrow="Progress"
            title="Your progress"
            sub={
              isFreshLearner
                ? 'This is where your climb shows up. Take your placement and your path fills in from there.'
                : "How far you've climbed so far — your mastery and where to push next."
            }
          />
        </div>

        {/* No "next best action" here: this is the SECONDARY Progress view, not a
            home. The single next step lives on /learn (the one home) — keeping it
            here is what made /dashboard read as a second home (V2 §5.2). */}

        {/* Brand-new learner: a warm, explicit nudge so the dashboard is never a
            wall of zeroes for someone who hasn't started. */}
        {isFreshLearner && (
          <Callout tone="live">
            New here? Your gauges read zero until you&apos;ve practiced — that&apos;s expected. Take your
            placement on the Learn tab and the platform personalizes everything from there.
          </Callout>
        )}

        {/* All objectives mastered: acknowledge the win and point at exam rehearsal. */}
        {allMastered && (
          <Callout tone="live" role="status">
            Every objective is at exam-ready. Outstanding work — keep it sharp with timed exam
            simulations and your due reviews.
          </Callout>
        )}
      </header>

      {/* Section heading for the analytics + study-plan + weak-areas cards below,
          which use <h3> CardTitles. Without it the outline jumped h1 → h3; this
          keeps it h1 → h2 → h3. Visually hidden so the layout is unchanged. */}
      <h2 className="sr-only">Your progress at a glance</h2>

      {/* Analytics readouts. */}
      <AnalyticsStrip data={data} overallMastery={averageMastery} />

      {/* Study plan + weak areas side by side on wide screens. The readiness ring
          shows the ONE canonical number (computeReadiness), so it agrees with the
          ExamMap and ReadinessTrajectory below — never two readiness numbers for
          one learner on one page. */}
      <div className="grid gap-6 lg:grid-cols-2">
        <StudyPlanCard
          plan={data.studyPlan}
          readinessPercent={overview.readiness.score}
          examReady={overview.readiness.ready}
        />
        <WeakAreas topics={data.weakAreas} />
      </div>

      {/* Exam map — the 100-mark grid (Part 5.1). Only shown once there is content. */}
      {showExamMap && (
        <section>
          <h2 className="mb-4 font-serif text-display-2 font-semibold text-text">
            Your exam, mark by mark
          </h2>
          <ExamMapDrillable
            objectives={examObjectives}
            greenMarks={greenMarks}
            readinessPct={overview.readiness.score}
            sectionWeights={sectionWeights}
            paperLabel={paperCode ? `Paper ${paperCode}` : undefined}
          />
        </section>
      )}

      {/* Readiness trajectory ("Your climb") is intentionally NOT rendered yet: the
          only data available is a single same-day point, which the chart treats as
          empty — so it always showed a permanent "your climb starts charting after
          your first few sessions" placeholder for every user. Re-add this section
          once a real readiness-over-time series exists (e.g. a readiness_snapshots
          table feeding >=2 dated points). Rendering a permanently-empty analytics
          block is worse than omitting it. */}

      {/* Mastery grid — every objective, where you stand (Part 5.3). */}
      {showExamMap && overview.path.sections.length > 0 && (
        <section>
          <h2 className="mb-4 font-serif text-display-2 font-semibold text-text">
            Every objective, where you stand
          </h2>
          <MasteryGridDrillable sections={overview.path.sections} />
        </section>
      )}

      {/* The climb — progress led by what's been mastered, not a wall of red gauges.
          Per-objective detail lives on the Class Home curriculum map. */}
      <ClimbSummary climb={climb} averageMastery={averageMastery} />

      {/* Study log — 30-day activity grid (no streaks, no shame). */}
      {data.studyDays.length > 0 || data.profile !== null ? (
        <StudyLog days={data.studyDays.map((d) => ({ day: d.day, questionsAnswered: d.questionsAnswered }))} />
      ) : null}

      {/* North-star capture: a calm, honest prompt to self-report a real exam
          result. Shown once the learner has completed onboarding (has a profile).
          Powers the founder dashboard's verified pass-rate metric. */}
      {data.profile !== null && (
        <PassReportCard
          defaultClassLevel={data.profile.targetClass ?? undefined}
          defaultExamDate={data.profile.examDate ?? null}
        />
      )}
    </div>
  );
}
