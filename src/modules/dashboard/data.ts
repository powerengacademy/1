import { createClient, getCachedUser } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { dayDiff, resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';
import type { Database } from '@/lib/supabase/database.types';
import type { ClassLevel, LearnerState, NextAction, Profile, StudyDay } from '@/contracts';
import { CLASS_LEVELS } from '@/contracts';
import { reportServerError } from '@/lib/monitoring/report';
import { loadQuestionsByIds } from '@/modules/practice/data/questions';
import { mapMastery, mapProfile, mapStudyDay, mapTopic } from './mappers';
import { joinTopicMastery, summarizeMastery, weakestFirst, type TopicMastery } from './mastery';
import { computeStreak, type StreakInfo } from './streak';
import { buildStudyPlan, type StudyPlan } from './study-plan';
import { resolveNextAction } from './resolver';

/**
 * Server data boundary for the dashboard. Reads the learner's typed rows under
 * RLS (`@/lib/supabase/server`), maps them to domain models, runs the pure
 * aggregation/flow-engine logic, and returns one view model for the page.
 *
 * Empty-state safe: a brand-new user (no profile / no diagnostic / no content)
 * resolves to the `diagnostic` action with zeroed aggregates — never throws on
 * "no rows". When Supabase is not configured the page falls back to the new-user
 * view so it still renders (CLAUDE.md: handle empty states gracefully).
 */

export interface DashboardData {
  /** null when unauthenticated / Supabase unconfigured — page shows the new-user CTA. */
  profile: Profile | null;
  learnerState: LearnerState;
  nextAction: NextAction;
  streak: StreakInfo;
  studyPlan: StudyPlan;
  /** Per-topic mastery for the gauge wall, in syllabus order. */
  topics: TopicMastery[];
  /** Weakest topics first — the "weak area shortcuts" surface. */
  weakAreas: TopicMastery[];
  masteredCount: number;
  weakCount: number;
  /** Full timed simulations submitted — per-paper mocks + course-level full sims;
   * excludes the short chapter exams (see isFullTimedSimulation). */
  examAttemptCount: number;
  /** Best full-timed-sim score (0-100) or null if none submitted. */
  bestExamScore: number | null;
  /** Total questions answered across all study days. */
  totalQuestions: number;
  /** True when there is no syllabus content yet to chart mastery against. */
  hasContent: boolean;
  /** Recent study days (last 30, descending) — used by StudyLog. */
  studyDays: StudyDay[];
  /**
   * True when a live data read failed and the view fell back to a safe default.
   * The page surfaces a non-blocking "couldn't fully refresh" notice instead of
   * crashing — the flow engine still returns a sensible next action.
   */
  loadError: boolean;
}

/**
 * Minimum question count for a paper_id-null attempt to count as a FULL exam
 * simulation rather than a short chapter exam. Chapter exams default to ~15
 * questions; full sims / mock papers target ~100. The floor sits comfortably
 * between the two so a 15-question chapter exam can never masquerade as a sim.
 */
const FULL_SIM_MIN_QUESTIONS = 40;

type SrsCardDueRow = { question_id: string };

type ExamAttemptStatRow = {
  score: number | null;
  paper_id: string | null;
  total_questions: number | null;
  duration_seconds: number | null;
};

/**
 * True for a full TIMED exam simulation: a timed per-paper mock (paper_id set —
 * a full timed paper by construction, and exactly what the readiness model counts
 * as a qualifying timed mock) OR a timed course-level full sim (paper_id null but
 * at/above FULL_SIM_MIN_QUESTIONS). Excludes the short, paper_id-null chapter
 * exams so they can't inflate the "Exam simulations" / "Best sim score" readouts.
 */
function isFullTimedSimulation(row: ExamAttemptStatRow): boolean {
  const timed = typeof row.duration_seconds === 'number' && row.duration_seconds > 0;
  if (!timed) return false;
  if (row.paper_id !== null) return true; // per-paper mock = a full timed paper
  return (row.total_questions ?? 0) >= FULL_SIM_MIN_QUESTIONS; // full sim, not a chapter exam
}

/** The view model for a brand-new / unauthenticated learner — always renders. */
function emptyDashboard(
  profile: Profile | null,
  today: string,
  loadError = false,
): DashboardData {
  const learnerState: LearnerState = {
    userId: profile?.id ?? '00000000-0000-0000-0000-000000000000',
    hasCompletedDiagnostic: false,
    targetClass: profile?.targetClass ?? null,
    examDate: profile?.examDate ?? null,
    daysUntilExam: null,
    dueReviewCount: 0,
    averageMastery: 0,
    weakestTopic: null,
    nextUnmasteredTopic: null,
  };
  return {
    profile,
    learnerState,
    nextAction: resolveNextAction(learnerState),
    streak: { current: 0, longest: 0, studiedToday: false },
    studyPlan: buildStudyPlan(0, 0, profile?.examDate ?? null, today),
    topics: [],
    weakAreas: [],
    masteredCount: 0,
    weakCount: 0,
    examAttemptCount: 0,
    bestExamScore: null,
    totalQuestions: 0,
    hasContent: false,
    studyDays: [],
    loadError,
  };
}

/** Resolve which course the learner's syllabus mastery is charted against. */
function resolveTargetClass(profile: Profile | null): ClassLevel {
  return profile?.targetClass ?? (CLASS_LEVELS[1] as ClassLevel); // default to 4th (beachhead, §13)
}

export async function getDashboardData(): Promise<DashboardData> {
  // UTC reference day for the profile-less fallbacks below; the live path
  // derives "today" from the learner's stored timezone (lib/dates) instead.
  const today = todayInTimeZone('UTC');

  if (!isSupabaseConfigured) {
    return emptyDashboard(null, today);
  }

  let user: Awaited<ReturnType<typeof getCachedUser>>;
  try {
    user = await getCachedUser();
  } catch (err) {
    // Auth read itself failed — degrade to the safe new-user view with a notice.
    reportServerError(err, { boundary: 'dashboard/getDashboardData', stage: 'auth' });
    return emptyDashboard(null, today, true);
  }
  if (!user) {
    return emptyDashboard(null, today);
  }

  // From here a thrown query degrades to a safe view (loadError) instead of
  // bubbling to the route error boundary and blanking the whole dashboard.
  try {
    return await loadLiveDashboard(user.id);
  } catch (err) {
    reportServerError(err, { boundary: 'dashboard/getDashboardData', stage: 'data' });
    return emptyDashboard(null, today, true);
  }
}

/** The full live read + aggregation. Throws on a query failure; the caller degrades. */
async function loadLiveDashboard(userId: string): Promise<DashboardData> {
  const supabase = createClient();

  // Profile (may not exist yet for a fresh signup).
  const { data: profileRow } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  const profile = profileRow ? mapProfile(profileRow) : null;

  // The learner's own calendar day — the reference for the streak, "due today"
  // counts, and the study plan (UTC until their client syncs a timezone).
  const today = todayInTimeZone(resolveUserTimeZone(profile?.timezone));

  const targetClass = resolveTargetClass(profile);

  // Course for the target class -> its topics define the syllabus mastery wall.
  // Note: filtering an enum column by a non-literal value widens supabase-js's
  // inferred row type to `never`, so we re-assert the (correct) selected shape.
  const courseRes = await supabase
    .from('courses')
    .select('id')
    .eq('class_level', targetClass)
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .limit(1)
    .maybeSingle();
  const courseRow = courseRes.data as { id: string } | null;

  // Topics for the target course — OBJECTIVES ONLY (parent_topic_id IS NOT NULL).
  // Section-parent rows have no mastery rows; including them dilutes averages and
  // inflates the denominator. (ALIGNMENT_SPEC §1: "filter to objectives".)
  const courseId = courseRow?.id ?? null;
  const topicRows: Database['public']['Tables']['topics']['Row'][] = [];
  if (courseId) {
    const { data } = await supabase
      .from('topics')
      .select('*')
      .eq('course_id', courseId)
      .not('parent_topic_id', 'is', null) // objectives only — exclude section parents
      .order('sort_order', { ascending: true });
    if (data) topicRows.push(...data);
  }

  // Fetch the learner's rows in parallel.
  const [masteryRes, studyDaysRes, examRes, srsRes, diagRes] = await Promise.all([
    supabase.from('mastery').select('*').eq('user_id', userId),
    supabase
      .from('study_days')
      .select('*')
      .eq('user_id', userId)
      .order('day', { ascending: false })
      .limit(400),
    supabase
      .from('exam_attempts')
      .select('score, paper_id, total_questions, duration_seconds')
      .eq('user_id', userId)
      .eq('status', 'submitted'),
    // Fetch question_id (not a head:true count) so the count below can exclude
    // cards whose question was retired by a content promotion — otherwise this
    // number silently drifts from what loadDueQueue() actually shows on /review,
    // which already skips those same cards (practice/data/srs.ts).
    supabase
      .from('srs_cards')
      .select('question_id')
      .eq('user_id', userId)
      .lte('due_date', today),
    supabase
      .from('attempts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('context', 'diagnostic')
      .limit(1),
  ]);

  const topics = topicRows.map(mapTopic);
  const mastery = (masteryRes.data ?? []).map(mapMastery);
  const studyDays = (studyDaysRes.data ?? []).map(mapStudyDay);

  const joined = joinTopicMastery(topics, mastery);
  const summary = summarizeMastery(joined);
  const streak = computeStreak(studyDays, today);

  // "Exam simulations" / "Best sim score" must mean FULL TIMED simulations — not
  // the short (~15-question) chapter exams that also persist to exam_attempts with
  // paper_id null. isFullTimedSimulation keeps this aligned with the readiness
  // model's notion of a qualifying timed mock (per-paper, timed) while also
  // admitting the course-level full sim.
  const simScores = ((examRes.data ?? []) as ExamAttemptStatRow[])
    .filter(isFullTimedSimulation)
    .map((r) => r.score)
    .filter((s): s is number => typeof s === 'number');
  const examAttemptCount = simScores.length;
  const bestExamScore =
    simScores.length > 0 ? Math.round(Math.max(...simScores) * 100) : null;

  const totalQuestions = studyDays.reduce((sum, d) => sum + d.questionsAnswered, 0);

  // Resolve by id (content-gated) rather than trusting the raw row count — a
  // card whose question was retired by a content promotion resolves to nothing
  // here, exactly like loadDueQueue() skips it on /review (practice/data/srs.ts).
  const dueQuestionIds = ((srsRes.data ?? []) as SrsCardDueRow[]).map((r) => r.question_id);
  const servableDueQuestions = await loadQuestionsByIds(dueQuestionIds);
  const dueReviewCount = servableDueQuestions.length;
  // Diagnostic counts as done if there are diagnostic attempts OR any mastery recorded.
  const hasCompletedDiagnostic =
    Boolean(profile?.onboardedAt) || (diagRes.count ?? 0) > 0 || mastery.length > 0;

  const daysUntilExam = profile?.examDate ? dayDiff(today, profile.examDate) : null;

  const learnerState: LearnerState = {
    userId,
    hasCompletedDiagnostic,
    targetClass,
    examDate: profile?.examDate ?? null,
    daysUntilExam,
    dueReviewCount,
    averageMastery: summary.averageMastery,
    weakestTopic: summary.weakestTopic,
    nextUnmasteredTopic: summary.nextUnmasteredTopic,
    nearMasteryTopic: summary.nearMasteryTopic,
  };

  const studyPlan = buildStudyPlan(
    summary.averageMastery,
    topics.length - summary.masteredCount,
    profile?.examDate ?? null,
    today,
  );

  return {
    profile,
    learnerState,
    nextAction: resolveNextAction(learnerState),
    streak,
    studyPlan,
    topics: joined,
    weakAreas: weakestFirst(joined).slice(0, 5),
    masteredCount: summary.masteredCount,
    weakCount: summary.weakCount,
    examAttemptCount,
    bestExamScore,
    totalQuestions,
    hasContent: topics.length > 0,
    studyDays: studyDays.slice(0, 30),
    loadError: false,
  };
}
