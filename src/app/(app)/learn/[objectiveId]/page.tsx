import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumb, Callout } from '@/components/ui';
import { buildBreadcrumb } from '@/modules/catalog/labels';
import { getLearningOverview, loadGuidedLesson } from '@/modules/learning/data';
import { nextObjectiveOnPath, type NextObjectiveLink } from '@/modules/learning/lesson-flow';
import { getProfile } from '@/modules/auth';
import { LessonRunner } from '@/modules/learning/components/lesson-runner';
import { LessonReader } from '@/modules/learning/components/lesson-reader';
import { LessonFlashcards } from '@/modules/learning/components/lesson-flashcards';
import { ModeSwitcher, type LessonMode } from '@/modules/learning/components/mode-switcher';
import { FirstBeginMoment } from '@/components/learning/FirstBeginMoment';
import { loadLessonAccess } from '@/modules/payments/access';
import { UpgradeWall } from '@/modules/payments/components/upgrade-wall';
import { SOLID_MASTERY } from '@/modules/learning/bands';
import { loadLessonPosition } from '@/modules/learning/lesson-progress-db';
import type { PersistedPhase } from '@/modules/learning/lesson-resume';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { READINESS_TARGET } from '@/modules/learning/bands';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Lesson' };
export const dynamic = 'force-dynamic';

/**
 * The objective's REAL, durable progress — the persistent mastery % — shown at
 * the top of the lesson, distinct from the in-lesson Learn/Practice/Prove-it
 * phase wayfinder. Reaching the "Prove it" phase is not mastery; THIS number
 * (built from performance over time, decaying with neglected review) is. Bands
 * match the course map: <=65 red (a hole), 65-80 amber (building), >=80 green
 * (mastered); an untouched objective shows a neutral "Not started", never a
 * shaming red 0.
 */
function ObjectiveMasteryReadout({ mastery }: { mastery: number }) {
  const m = Math.round(mastery);
  const untouched = m <= 0;
  const tone = untouched
    ? 'text-text-muted'
    : m >= SOLID_MASTERY
      ? 'text-success-text'
      : m > READINESS_TARGET
        ? 'text-warning'
        : 'text-danger';
  const band = untouched
    ? 'Not started'
    : m >= SOLID_MASTERY
      ? 'Mastered'
      : m > READINESS_TARGET
        ? 'Almost there'
        : 'Building';
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="font-mono text-micro uppercase tracking-widest text-text-muted">
        Objective mastery
      </span>
      <span className={cn('font-mono text-sub font-bold tabular-nums', tone)}>
        {untouched ? '—' : `${m}%`}
      </span>
      <span className="text-label text-text-secondary">· {band}</span>
    </div>
  );
}

/**
 * The objective lesson page — supports three modes (Part 7.0):
 *   learn (default) — the guided interactive lesson (LessonRunner)
 *   read            — the full lesson as a clean reading view (LessonReader)
 *   cards           — flashcard retrieval (not yet implemented; falls back to learn)
 *
 * The ModeSwitcher lets learners choose the mode that fits the moment. The
 * honest nudge ("reading helps, but you learn by doing") fires when a not-yet-
 * mastered learner picks read/cards, without blocking them.
 */
export default async function ObjectiveLessonPage({
  params,
  searchParams,
}: {
  params: { objectiveId: string };
  searchParams: { mode?: string; jump?: string };
}) {
  const modeParam = searchParams.mode;
  const mode: LessonMode =
    modeParam === 'read' ? 'read' : modeParam === 'cards' ? 'cards' : 'learn';

  const [view, firstLessonBegun, profile, objectiveMastery, savedPosition, nextObjective] =
    await Promise.all([
      loadGuidedLesson(params.objectiveId),
      getFirstLessonBegun(),
      getProfile(),
      getObjectiveMastery(params.objectiveId),
      getSavedLessonPosition(params.objectiveId),
      // Only the guided runner's done card chains — skip the path load elsewhere.
      mode === 'learn' ? getNextObjectiveOnPath(params.objectiveId) : Promise.resolve(null),
    ]);
  if (!view) notFound();

  // Lesson entitlement gate (mirrors exam/page.tsx). Preview objectives are a free
  // taste; otherwise a guided lesson requires a Paper/Class Pass or all-access — NOT
  // the Practice tier (which covers the bank + simulator). RLS already withholds the
  // body, but without this a free user sees a false "being prepared" empty state and a
  // practice user sees a teaching-less question shell instead of the upgrade path.
  // A PREVIEW objective is a paper's first lesson — the free taste. But the FREE tier gets
  // exactly ONE: only the preview of the paper the learner is FOCUSED on (their
  // target_paper — set in onboarding, or for a Practice subscriber at fulfillment). Any
  // other lesson needs a covering Paper/Class Pass or all-access (NOT the Practice tier).
  const isOwnFocusedPreview =
    Boolean(view.objective.preview) &&
    view.objective.paperId != null &&
    view.objective.paperId === (profile?.targetPaper ?? null);
  if (!isOwnFocusedPreview && view.objective.courseId) {
    const access = await loadLessonAccess(view.objective.courseId, view.objective.paperId);
    if (!access.hasAccess) {
      // Render FirstBeginMoment here too so the first-login screen is consumed
      // (it marks first_lesson_begun) — otherwise a free learner whose resume
      // objective is paywalled bounces between FirstLoginPage and this wall forever.
      return (
        <>
          <FirstBeginMoment
            firstLessonBegun={firstLessonBegun}
            firstName={profile?.firstName}
            className={profile?.targetClass ? `${profile.targetClass} Class` : null}
          />
          <UpgradeWall
            feature="This guided lesson"
            reason="Guided lessons and your instructor are part of a Paper or Class Pass. The Practice subscription covers the question bank + exam simulator for your paper; the free plan includes your first lesson."
          />
        </>
      );
    }
  }

  // From the Read view's "Prove it" CTA — skip straight to guided practice
  // instead of restarting the lesson at orient (see lesson-reader.tsx).
  const jumpToPhase = searchParams.jump === 'practice' ? 'practice' : undefined;

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-10">
      {/* Full-screen overlay fires exactly once, on the learner's first lesson. */}
      <FirstBeginMoment
        firstLessonBegun={firstLessonBegun}
        firstName={profile?.firstName}
        className={profile?.targetClass ? `${profile.targetClass} Class` : null}
      />
      <Breadcrumb
        items={buildBreadcrumb({
          id: view.objective.id,
          title: view.objective.title,
          sectionTitle: view.objective.sectionTitle || 'Chapter',
          sectionId: view.objective.sectionId,
          paperCode: view.objective.paperCode,
        })}
      />

      {/* True objective progress, above the mode switcher — the durable mastery
          number, so the learner sees where they REALLY stand on this objective,
          not just which lesson phase they're in. */}
      <ObjectiveMasteryReadout mastery={objectiveMastery} />

      {/* Mode switcher (Part 7.0) */}
      <ModeSwitcher
        objectiveId={view.objective.id}
        currentMode={mode}
        isNotMastered={objectiveMastery < SOLID_MASTERY}
      />

      {/* Honest nudge when reading/cards on a not-yet-mastered objective (keyed off
          real mastery, not isSample — reviewing a mastered objective is encouraged). */}
      {mode !== 'learn' && objectiveMastery < SOLID_MASTERY && (
        <Callout tone="info">
          Reading helps — but you learn it by doing.{' '}
          <a href={`/learn/${view.objective.id}`} className="font-medium underline underline-offset-2">
            Switch to Learn
          </a>{' '}
          to get the guided lesson instead.
        </Callout>
      )}

      {/* Content — guided, reading, or flashcards */}
      {mode === 'read' ? (
        <LessonReader
          objectiveId={view.objective.id}
          objectiveTitle={view.objective.title}
          flow={view.flow}
        />
      ) : mode === 'cards' ? (
        <LessonFlashcards
          objectiveId={view.objective.id}
          objectiveTitle={view.objective.title}
          questions={Object.values(view.questionsById)}
          isSample={view.isSample}
        />
      ) : (
        <LessonRunner
          objectiveId={view.objective.id}
          objectiveTitle={view.objective.title}
          sectionTitle={view.objective.sectionTitle || view.objective.title}
          hasLesson={view.hasLesson}
          lessonId={view.lessonId}
          flow={view.flow}
          questionsById={view.questionsById}
          isSample={view.isSample}
          examMarks={view.examMarks}
          serverPosition={savedPosition}
          jumpToPhase={jumpToPhase}
          nextObjective={nextObjective}
        />
      )}
    </article>
  );
}

async function getFirstLessonBegun(): Promise<boolean> {
  if (!isSupabaseConfigured) return true;
  try {
    const user = await getCachedUser();
    if (!user) return true;
    const supabase = createClient();
    const { data } = await supabase
      .from('profiles')
      .select('first_lesson_begun')
      .eq('id', user.id)
      .maybeSingle();
    return data?.first_lesson_begun ?? false;
  } catch {
    return true;
  }
}

/**
 * The learner's NEXT objective after this one, in the EXACT order the learn
 * map renders their path: getLearningOverview() builds the same
 * buildLearningPath result the map consumes (papers grouped by code, sections
 * and objectives by sort order, scoped to entitlement + focus), and
 * nextObjectiveOnPath picks the first not-yet-mastered servable objective
 * after the current one (else the next servable in sequence, else null).
 * Null (end of path / signed-out / objective off the learner's path) keeps
 * the done card's single "Back to your path" action. Best-effort: a load
 * failure only costs the chaining CTA, never the lesson.
 */
async function getNextObjectiveOnPath(objectiveId: string): Promise<NextObjectiveLink | null> {
  try {
    const overview = await getLearningOverview();
    return nextObjectiveOnPath(overview.path, objectiveId);
  } catch {
    return null;
  }
}

/**
 * This learner's server-saved in-lesson position (cross-device resume);
 * null when none, signed-out, or the lesson was completed.
 */
async function getSavedLessonPosition(objectiveId: string): Promise<PersistedPhase | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const user = await getCachedUser();
    if (!user) return null;
    const supabase = createClient();
    return await loadLessonPosition(supabase, user.id, objectiveId);
  } catch {
    return null;
  }
}

/** This learner's persisted mastery (0-100) for the objective; 0 when none/signed-out. */
async function getObjectiveMastery(objectiveId: string): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  try {
    const user = await getCachedUser();
    if (!user) return 0;
    const supabase = createClient();
    const { data } = await supabase
      .from('mastery')
      .select('score')
      .eq('user_id', user.id)
      .eq('topic_id', objectiveId)
      .maybeSingle();
    return Math.round((data?.score as number | undefined) ?? 0);
  } catch {
    return 0;
  }
}
