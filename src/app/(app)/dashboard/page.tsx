import type { Metadata } from 'next';
import { Callout } from '@/components/ui';
import { getDashboardData } from '@/modules/dashboard';
import { computeStreak } from '@/modules/dashboard/streak';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';
import { getLearningOverview } from '@/modules/learning/data';
import { EXAM_WEIGHTINGS, sectionKeyFromTitle } from '@/modules/learning';
import { ControlBand } from '@/modules/dashboard/components/control-band';
import { AlarmTiles } from '@/modules/dashboard/components/alarm-tiles';
import { StudyLog } from '@/components/dashboard/StudyLog';
import { ExamMapDrillable } from '@/modules/learning/components/exam-map-drillable';
import { MasteryGridDrillable } from '@/modules/learning/components/mastery-grid-drillable';
import { PassReportCard } from '@/modules/growth/components/pass-report-card';

export const metadata: Metadata = {
  title: 'Progress',
  description: 'Your control room — the readiness gauge, active alarms, and your exam mark by mark.',
};

// The dashboard is per-user and reads live state — never statically cached.
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  // getDashboardData never throws; getLearningOverview provides the ExamMap data.
  const [data, overview] = await Promise.all([getDashboardData(), getLearningOverview()]);

  // A fresh learner gets the band's "first reading pending" state — the panel
  // has designed life at zero data instead of a wall of grey zeroes.
  const isFreshLearner =
    !data.learnerState.hasCompletedDiagnostic && data.topics.every((t) => !t.practiced);

  // Build the ExamMap data PER PAPER: each SOPEEC paper is its own 100-mark grid
  // with its own weight table and its own readiness. A multi-paper class must
  // never score one paper's objectives against another paper's weights (a whole-
  // class 4A+4B grid used to weight every objective by 4A's table, zeroing 4B).
  type ExamMapObjective = import('@/modules/learning/components/exam-map').ExamMapObjective;
  const paperGroups = new Map<string, { paperCode: string | null; objectives: ExamMapObjective[] }>();
  for (const section of overview.path.sections) {
    const key = section.paperCode ?? '__class__';
    const sectionKey = sectionKeyFromTitle(section.title) ?? section.title;
    const group = paperGroups.get(key) ?? { paperCode: section.paperCode, objectives: [] };
    for (const obj of section.objectives) {
      group.objectives.push({
        objectiveId: obj.objectiveId,
        title: obj.title,
        band: obj.band as 'solid' | 'shaky' | 'weak' | 'untouched' | 'confirm',
        mastery: obj.mastery,
        sectionKey,
        sectionTitle: section.title,
      });
    }
    paperGroups.set(key, group);
  }
  const examMaps = [...paperGroups.values()]
    .filter((g) => g.objectives.length > 0)
    .map((g) => ({
      paperCode: g.paperCode,
      objectives: g.objectives,
      sectionWeights: (g.paperCode ? EXAM_WEIGHTINGS[g.paperCode]?.sections : undefined) ?? {},
      // Each paper's OWN readiness (perPaper), so the "% ready" beside its grid is
      // that paper's prediction — not the whole-class number.
      readinessPct:
        (g.paperCode
          ? overview.readiness.perPaper.find((p) => p.paperCode === g.paperCode)?.score
          : undefined) ?? overview.readiness.score,
    }));
  const showExamMap = examMaps.length > 0;

  // The hero counts read from the SAME scoped population as the readiness needle
  // (the entitled/focused path), never the whole-class dashboard loader — else a
  // learner focused on one paper sees a scoped needle (say 100) beside whole-class
  // counts ("40 of 85, 47%"), a self-contradiction on the master instrument. Raw
  // mastery, to agree with the map's green checks and the MasteryGrid below.
  const scopedObjectives = overview.path.sections.flatMap((s) => s.objectives);
  const scopedTotal = overview.path.totalObjectives;
  const averageMastery =
    scopedTotal > 0
      ? Math.round(scopedObjectives.reduce((sum, o) => sum + o.mastery, 0) / scopedTotal)
      : 0;

  // Countdown: a past exam date reads as unset for the band's narrative (never
  // "-12 days out") — the pass-report capture below is the surface for the past.
  const { countdown } = data.studyPlan;
  const daysUntilExam =
    countdown.daysUntilExam !== null && !countdown.isPast ? countdown.daysUntilExam : null;

  // The learner's own calendar day (stored timezone; UTC until synced) — the
  // same reference the write paths use, so the streak never breaks on UTC rollover.
  const today = todayInTimeZone(resolveUserTimeZone(data.profile?.timezone));
  const streak = computeStreak(data.studyDays, today);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="sr-only">Your progress — the control room</h1>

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

      {/* The control band — the one master instrument, the narrative reading,
          and the single next action (Direction A "Full Heat"). */}
      <ControlBand
        input={{
          fresh: isFreshLearner,
          readiness: overview.readiness.score,
          examReady: overview.readiness.ready,
          daysUntilExam,
          weakCount: data.weakAreas.length,
        }}
        paperLabel={overview.focusedPaperCode ? `Paper ${overview.focusedPaperCode}` : null}
        counts={{
          mastery: averageMastery,
          mastered: overview.path.solidObjectives,
          total: scopedTotal,
        }}
        strip={{
          streak: streak.current,
          longest: streak.longest,
          questions: data.totalQuestions,
          sims: data.examAttemptCount,
          best: data.bestExamScore,
        }}
      />

      {/* Weak areas as acknowledgeable alarms — insight that demands action.
          Suppressed for a fresh learner: an alarm on an unread gauge is noise,
          and the band's placement CTA is the only correct first move. */}
      {!isFreshLearner && <AlarmTiles topics={data.weakAreas} />}

      {/* Exam map — one 100-mark grid PER PAPER (Part 5.1). Only shown once there
          is content. A multi-paper class renders each paper's own weighted grid. */}
      {showExamMap && (
        <section className="flex flex-col gap-8">
          <h2 className="font-serif text-display-2 font-semibold text-text">
            Your exam, mark by mark
          </h2>
          {examMaps.map((m) => (
            <ExamMapDrillable
              key={m.paperCode ?? 'class'}
              objectives={m.objectives}
              readinessPct={m.readinessPct}
              sectionWeights={m.sectionWeights}
              paperLabel={m.paperCode ? `Paper ${m.paperCode}` : undefined}
            />
          ))}
        </section>
      )}

      {/* Mastery grid — every objective, where you stand (Part 5.3). */}
      {showExamMap && overview.path.sections.length > 0 && (
        <section>
          <h2 className="mb-4 font-serif text-display-2 font-semibold text-text">
            Every objective, where you stand
          </h2>
          <MasteryGridDrillable sections={overview.path.sections} />
        </section>
      )}

      {/* Study log — 30-day activity grid. */}
      {data.studyDays.length > 0 || data.profile !== null ? (
        <StudyLog days={data.studyDays.map((d) => ({ day: d.day, questionsAnswered: d.questionsAnswered }))} />
      ) : null}

      {/* North-star capture, demoted to a quiet footline: it addresses a learner
          months from now, so it must not compete with today's action. */}
      {data.profile !== null && (
        <div className="border-t border-border pt-6">
          <details>
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center font-medium text-accent underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
              Wrote your exam? Report your result →
            </summary>
            <div className="mt-4">
              <PassReportCard
                defaultClassLevel={data.profile.targetClass ?? undefined}
                defaultExamDate={data.profile.examDate ?? null}
              />
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
