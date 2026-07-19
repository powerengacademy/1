import 'server-only';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { contentClient } from '@/lib/supabase/content';
import { buildLessonFlowFromMarkdown, type LessonFlow } from './lesson-flow';
import { isSupabaseConfigured } from '@/lib/env';
import { PASS_MARK, type ClassLevel, type Question } from '@/contracts';
import { getProfile } from '@/modules/auth';
import { dayDiff, resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';
import {
  QUESTION_ROW_COLUMNS,
  loadQuestionsByIds,
  mapQuestionRow,
} from '@/modules/practice/data/questions';
import type { Database } from '@/lib/supabase/database.types';
import {
  readCourseTopics,
  readMastery,
  readPublishedCourse,
  readSrsSchedule,
  readSubmittedExams,
} from './learner-reads';
import { groupMockPools } from './mock-pools';
import {
  resolveContentGate,
  servableLessonStatuses,
  servableQuestionFilter,
} from './content-gate';
import { EXAM_WEIGHTINGS, sectionKeyFromTitle, sectionWeightFraction } from './weightings';
import {
  buildLearningPath,
  type LearningPath,
  type ObjectiveInput,
  type SectionInput,
} from './path';
import { classifyObjective, effectiveMastery } from './bands';
import { computeReadiness, type MockRecord, type Readiness, type ReadinessObjective } from './readiness';
import { recordReadinessSnapshot } from './readiness-snapshot';
import type { ReadinessSnapshot } from './components/readiness-trajectory';
import {
  composeQuickSession,
  planTodaySession,
  planWeek,
  type CoachObjective,
  type QuickSessionPlan,
  type SessionPlan,
  type WeeklyPlan,
} from './coach';
import { resolveFocusedPaper } from './focus';
import { loadCoveredPaperIds } from '@/modules/payments/access';

/**
 * @module modules/learning/data (server-only)
 * Composes the catalog tree + the learner's mastery/SRS/exam rows (under RLS)
 * into the orchestration view models. Reads only — writes happen in the exam
 * routes. Content is gated by the safe-by-default ContentGate so draft content is
 * only servable when ALLOW_DRAFT_CONTENT=true (founder/dev).
 */

type TopicRow = Database['public']['Tables']['topics']['Row'];
type PaperRow = Database['public']['Tables']['papers']['Row'];

export interface LearningOverview {
  configured: boolean;
  course: { id: string; slug: string; classLevel: ClassLevel; title: string } | null;
  /** When the learner has focused one paper of a multi-paper class, its code — so the UI
   *  labels the scoped path with the paper, not the whole class. Null when unfocused. */
  focusedPaperCode: string | null;
  gateIncludesDraft: boolean;
  path: LearningPath;
  readiness: Readiness;
  /** Readiness-over-time points for the trajectory chart (audit C2e). Ascending by day. */
  readinessSnapshots: ReadinessSnapshot[];
  /** The learner's own calendar day (YYYY-MM-DD) — the trajectory's "today" anchor. */
  todayDate: string;
  /** The learner's exam date (YYYY-MM-DD) if set — the trajectory's exam marker. */
  examDate: string | null;
  today: SessionPlan;
  /** The "I have 10 minutes" cut of today — same priorities, shift-worker sized. */
  quick: QuickSessionPlan;
  week: WeeklyPlan;
}

const EMPTY_PATH: LearningPath = {
  sections: [],
  resume: null,
  totalObjectives: 0,
  solidObjectives: 0,
  weakObjectives: 0,
  servableObjectives: 0,
  awaitingContent: true,
};

function emptyOverview(): LearningOverview {
  // No profile in the empty paths — UTC keeps the pre-timezone behavior.
  const emptyInput = {
    today: todayInTimeZone('UTC'),
    examDate: null,
    daysUntilExam: null,
    objectives: [],
    srsDueTotal: 0,
    resume: null,
    qualifyingMocks: 0,
  };
  return {
    configured: isSupabaseConfigured,
    course: null,
    focusedPaperCode: null,
    gateIncludesDraft: resolveContentGate().includeDraft,
    path: EMPTY_PATH,
    readiness: computeReadiness({ objectives: [], mocks: [] }),
    readinessSnapshots: [],
    todayDate: emptyInput.today,
    examDate: null,
    today: planTodaySession(emptyInput),
    quick: composeQuickSession(emptyInput),
    week: planWeek(emptyInput),
  };
}

interface CourseStructure {
  sections: TopicRow[];
  objectives: TopicRow[];
  papersById: Map<string, PaperRow>;
}

async function loadStructure(
  supabase: ReturnType<typeof createClient>,
  courseId: string,
): Promise<CourseStructure> {
  // Topics come from the request-memoized shared reader (the dashboard loader
  // reads the same rows in the same request); papers stay a direct read.
  const [topics, { data: paperData }] = await Promise.all([
    readCourseTopics(courseId),
    supabase.from('papers').select('*').eq('course_id', courseId).order('sort_order', { ascending: true }),
  ]);
  const papers = (paperData ?? []) as PaperRow[];
  return {
    sections: topics.filter((t) => t.parent_topic_id === null),
    objectives: topics.filter((t) => t.parent_topic_id !== null),
    papersById: new Map(papers.map((p) => [p.id, p])),
  };
}

/** Servable question id->topic map + per-objective counts for the course. */
async function loadServableQuestionIndex(
  supabase: ReturnType<typeof createClient>,
  courseId: string,
): Promise<{ countByObjective: Map<string, number>; topicByQuestion: Map<string, string> }> {
  const gate = servableQuestionFilter(resolveContentGate());
  // PAGINATE past the ~1000-row PostgREST cap (a course has ~1,700+ questions);
  // otherwise objectives past row 1000 count as 0 questions and get marked
  // non-servable, hiding whole sections of the learner's path.
  const PAGE = 1000;
  const rows: { id: string; topic_id: string }[] = [];
  for (let from = 0; ; from += PAGE) {
    // ids + topic ids ONLY — this index exists to COUNT per objective and map
    // question->topic; the gate columns are already enforced by the .in filters.
    const { data, error } = await supabase
      .from('questions')
      .select('id, topic_id')
      .eq('course_id', courseId)
      .in('verification_status', gate.verificationStatuses)
      .in('status', gate.statuses)
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error || !data || data.length === 0) break;
    rows.push(...(data as { id: string; topic_id: string }[]));
    if (data.length < PAGE) break;
  }
  const countByObjective = new Map<string, number>();
  const topicByQuestion = new Map<string, string>();
  for (const r of rows) {
    countByObjective.set(r.topic_id, (countByObjective.get(r.topic_id) ?? 0) + 1);
    topicByQuestion.set(r.id, r.topic_id);
  }
  return { countByObjective, topicByQuestion };
}

export async function getLearningOverview(): Promise<LearningOverview> {
  if (!isSupabaseConfigured) return emptyOverview();
  const user = await getCachedUser();
  if (!user) return emptyOverview();

  const profile = await getProfile();
  const targetClass = (profile?.targetClass ?? '4th') as ClassLevel;
  const supabase = createClient();
  const content = contentClient();
  const course = await readPublishedCourse(targetClass);
  if (!course) {
    const base = emptyOverview();
    return { ...base, configured: true };
  }

  // The learner's own calendar day (stored timezone; UTC until synced) — the
  // reference for SRS due/overdue tallies and the coach's daily/weekly plans.
  const today = todayInTimeZone(resolveUserTimeZone(profile?.timezone));
  const gate = resolveContentGate();
  const lessonStatuses = servableLessonStatuses(gate);

  const { sections: allSections, objectives: allObjectives, papersById } = await loadStructure(
    supabase,
    course.id,
  );
  // ENTITLEMENT SCOPE (founder: only the bought paper's content is available):
  // a Paper Pass covers one paper — the path, readiness, and coach never show
  // another paper's objectives. Class-wide access ('all') leaves everything.
  const covered = await loadCoveredPaperIds(course.id, [...papersById.keys()]);
  const accessibleSections =
    covered === 'all'
      ? allSections
      : allSections.filter((s) => s.paper_id !== null && covered.has(s.paper_id));
  // Fail-open ONLY when the plan covers nothing paper-shaped (e.g. no purchase
  // yet — the free first lesson still needs a visible path).
  const entitled = accessibleSections.length > 0 ? accessibleSections : allSections;

  // Persistent focus (Wave 2 #6): when the learner has focused one paper of a
  // multi-paper class, scope the whole overview + readiness to that paper. Other
  // papers' progress is untouched and one focus-switch away. resolveFocusedPaper
  // ignores a focus that isn't in this class; focus never widens access (RLS
  // still gates content) — and it can only narrow WITHIN the entitled papers.
  const focusedPaperId = resolveFocusedPaper(profile?.targetPaper, new Set(papersById.keys()));
  const focusedSections = focusedPaperId
    ? entitled.filter((s) => s.paper_id === focusedPaperId)
    : entitled;
  // Fallback: a focused paper with no sections yet (a content gap) would otherwise show
  // the learner an EMPTY path — fall back to the entitled class scope instead of nothing.
  const usingFocus = focusedPaperId !== null && focusedSections.length > 0;
  const sections = usingFocus ? focusedSections : entitled;
  const focusedSectionIds = usingFocus ? new Set(sections.map((s) => s.id)) : null;
  const objectives = focusedSectionIds
    ? allObjectives.filter((o) => focusedSectionIds.has(o.parent_topic_id as string))
    : allObjectives;
  const objectiveIds = objectives.map((o) => o.id);

  // mastery / srs_cards / exam_attempts go through the request-memoized shared
  // readers (learner-reads) — the dashboard loader reads the same tables in the
  // same request, so both loaders now share one fetch per table.
  const [{ data: lessonData }, qIndex, masteryData, srsData, examData, { data: snapshotData }] =
    await Promise.all([
      objectiveIds.length
        ? content.from('lessons').select('topic_id, status').in('topic_id', objectiveIds).in('status', lessonStatuses)
        : Promise.resolve({ data: [] as { topic_id: string; status: string }[] }),
      loadServableQuestionIndex(content, course.id),
      readMastery(user.id),
      readSrsSchedule(user.id),
      readSubmittedExams(user.id),
      // Readiness-over-time for the trajectory chart (audit C2e). Last ~120 days
      // ascending — best-effort; a failed read just yields an empty trajectory.
      supabase
        .from('readiness_snapshots')
        .select('day, score')
        .eq('user_id', user.id)
        .order('day', { ascending: true })
        .limit(120),
    ]);

  const lessonObjectiveIds = new Set((lessonData ?? []).map((l) => (l as { topic_id: string }).topic_id));
  const masteryByObjective = new Map<string, { score: number; attempts: number }>();
  for (const m of masteryData) {
    masteryByObjective.set(m.topic_id, { score: m.score, attempts: m.attempts_count });
  }

  // Map SRS cards to objectives via question->topic; tally due/overdue + max overdue days.
  const dueByObjective = new Map<string, number>();
  const overdueByObjective = new Map<string, number>();
  const maxOverdueByObjective = new Map<string, number>();
  for (const card of srsData) {
    const objId = qIndex.topicByQuestion.get(card.question_id);
    if (!objId) continue;
    const diff = dayDiff(today, card.due_date); // due - today
    if (diff <= 0) {
      dueByObjective.set(objId, (dueByObjective.get(objId) ?? 0) + 1);
      if (diff < 0) {
        overdueByObjective.set(objId, (overdueByObjective.get(objId) ?? 0) + 1);
        maxOverdueByObjective.set(objId, Math.max(maxOverdueByObjective.get(objId) ?? 0, -diff));
      }
    }
  }

  // Mocks (per-paper attempts) for readiness.
  const mocks: MockRecord[] = examData
    .filter((e) => e.paper_id !== null && typeof e.score === 'number')
    // When focused on ONE paper, the readiness gate + certificate must count ONLY that
    // paper's mocks. Objectives are already scoped to the focused paper, so counting a
    // mock passed on a DIFFERENT paper would falsely satisfy the exam-ready gate and issue
    // a per-paper certificate the learner never earned (audit: false per-paper cert).
    .filter((e) => !usingFocus || e.paper_id === focusedPaperId)
    .map((e) => ({
      paperId: e.paper_id,
      paperCode: e.paper_id ? (papersById.get(e.paper_id)?.code ?? null) : null,
      score: e.score as number,
      // Per-paper mock attempts are full timed papers by construction.
      timed: e.duration_seconds !== null && e.duration_seconds > 0,
    }));

  // Per-section objective weights (section share / objectives in section).
  const objectivesBySection = new Map<string, TopicRow[]>();
  for (const o of objectives) {
    const key = o.parent_topic_id as string;
    const list = objectivesBySection.get(key);
    if (list) list.push(o);
    else objectivesBySection.set(key, [o]);
  }

  const sectionInputs: SectionInput[] = [];
  const readinessObjectives: ReadinessObjective[] = [];
  const coachObjectives: CoachObjective[] = [];

  for (const s of sections) {
    const paper = s.paper_id ? papersById.get(s.paper_id) : undefined;
    const paperCode = paper?.code ?? null;
    const sectionKey = sectionKeyFromTitle(s.title);
    const sectionFrac =
      paperCode && sectionKey ? sectionWeightFraction(paperCode, sectionKey) : null;
    const sectionObjectives = (objectivesBySection.get(s.id) ?? []).sort(
      (a, b) => a.sort_order - b.sort_order,
    );
    // Scale-consistent fallback: when a section weight is unknown, use an equal
    // section share (1/numSections) split across its objectives — same fraction
    // scale as the real weights, so weighted readiness isn't skewed.
    const sectionShare = sectionFrac !== null ? sectionFrac : 1 / Math.max(1, sections.length);
    const perObjectiveWeight =
      sectionObjectives.length > 0 ? sectionShare / sectionObjectives.length : sectionShare;

    const objInputs: ObjectiveInput[] = sectionObjectives.map((o) => {
      const m = masteryByObjective.get(o.id);
      return {
        objectiveId: o.id,
        title: o.title,
        sectionId: s.id,
        sortOrder: o.sort_order,
        hasLesson: lessonObjectiveIds.has(o.id),
        questionCount: qIndex.countByObjective.get(o.id) ?? 0,
        mastery: m?.score ?? 0,
        attempts: m?.attempts ?? 0,
        dueReviewCount: dueByObjective.get(o.id) ?? 0,
        overdueReviewCount: overdueByObjective.get(o.id) ?? 0,
        maxOverdueDays: maxOverdueByObjective.get(o.id) ?? 0,
      };
    });

    sectionInputs.push({
      sectionId: s.id,
      title: s.title,
      paperId: s.paper_id,
      paperCode,
      sortOrder: s.sort_order,
      objectives: objInputs,
    });

    for (const oi of objInputs) {
      const eff = effectiveMastery(oi.mastery, oi.overdueReviewCount, oi.maxOverdueDays);
      readinessObjectives.push({
        objectiveId: oi.objectiveId,
        title: oi.title,
        sectionId: s.id,
        sectionTitle: s.title,
        paperId: s.paper_id,
        paperCode,
        weight: perObjectiveWeight,
        mastery: eff,
        attempts: oi.attempts,
      });
      coachObjectives.push({
        objectiveId: oi.objectiveId,
        title: oi.title,
        sectionId: s.id,
        sectionTitle: s.title,
        paperCode,
        band: classifyObjective(eff, oi.attempts),
        mastery: oi.mastery,
        effectiveMastery: eff,
        attempts: oi.attempts,
        dueReviewCount: oi.dueReviewCount,
        servable: oi.hasLesson || oi.questionCount > 0,
        hasLesson: oi.hasLesson,
        questionCount: oi.questionCount,
        weight: perObjectiveWeight,
      });
    }
  }

  const path = buildLearningPath({ sections: sectionInputs });
  const readiness = computeReadiness({ objectives: readinessObjectives, mocks });

  // Fire-and-forget: stamp today's readiness so the trajectory charts the climb
  // (audit C2e). Only when signed in (we are — user is non-null here), never
  // awaited, never blocks or breaks the page. Skip when there is nothing to chart
  // (no objectives) so we don't seed a flat line of zeros before any content.
  if (readinessObjectives.length > 0) {
    recordReadinessSnapshot(supabase, user.id, today, readiness.score);
  }
  // The just-computed reading is today's point even if the async write hasn't
  // landed yet — merge it so the chart always includes the current score.
  const readinessSnapshots = mergeTodaySnapshot(
    (snapshotData ?? []) as { day: string; score: number }[],
    today,
    readiness.score,
  );

  const daysUntilExam = profile?.examDate ? dayDiff(today, profile.examDate) : null;
  const srsDueTotal = [...dueByObjective.values()].reduce((s, n) => s + n, 0);
  const coachInput = {
    today,
    examDate: profile?.examDate ?? null,
    daysUntilExam,
    objectives: coachObjectives,
    srsDueTotal,
    resume: path.resume
      ? { objectiveId: path.resume.objectiveId, title: path.resume.title, href: path.resume.href }
      : null,
    qualifyingMocks: readiness.qualifyingMocks,
  };

  return {
    configured: true,
    course,
    focusedPaperCode: usingFocus ? (papersById.get(focusedPaperId as string)?.code ?? null) : null,
    gateIncludesDraft: gate.includeDraft,
    path,
    readiness,
    readinessSnapshots,
    todayDate: today,
    examDate: profile?.examDate ?? null,
    today: planTodaySession(coachInput),
    quick: composeQuickSession(coachInput),
    week: planWeek(coachInput),
  };
}

/**
 * Merge today's just-computed readiness point into the persisted snapshot rows
 * (audit C2e): the fire-and-forget upsert may not have landed yet on THIS render,
 * so the chart would otherwise miss the current day. Pure so it can be unit-tested
 * alongside the upsert shape. Ascending by day; today's live score wins on a tie.
 */
function mergeTodaySnapshot(
  rows: { day: string; score: number }[],
  today: string,
  todayScore: number,
): ReadinessSnapshot[] {
  const byDay = new Map<string, number>();
  for (const r of rows) byDay.set(r.day, r.score);
  byDay.set(today, Math.max(0, Math.min(100, Math.round(todayScore))));
  return [...byDay.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, score]) => ({ date: day, score }));
}

// ---- Shared loaders for the exam routes (full trusted Questions) ----

export interface SectionExamPool {
  courseId: string;
  paperId: string | null;
  sectionTitle: string;
  questions: Question[];
}

/** Full (trusted) servable questions for one section's objectives — chapter exam. */
export async function loadSectionExamPool(sectionId: string): Promise<SectionExamPool | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = contentClient();
  const { data: sectionRow } = await supabase
    .from('topics')
    .select('id, course_id, paper_id, title')
    .eq('id', sectionId)
    .maybeSingle();
  const section = sectionRow as Pick<TopicRow, 'id' | 'course_id' | 'paper_id' | 'title'> | null;
  if (!section) return null;

  const { data: objData } = await supabase
    .from('topics')
    .select('id')
    .eq('parent_topic_id', sectionId);
  const objectiveIds = ((objData ?? []) as { id: string }[]).map((o) => o.id);
  if (objectiveIds.length === 0)
    return { courseId: section.course_id, paperId: section.paper_id, sectionTitle: section.title, questions: [] };

  const gate = servableQuestionFilter(resolveContentGate());
  const { data: qData } = await supabase
    .from('questions')
    .select(QUESTION_ROW_COLUMNS)
    .in('topic_id', objectiveIds)
    .in('verification_status', gate.verificationStatuses)
    .in('status', gate.statuses);
  const questions = ((qData ?? []) as unknown as Database['public']['Tables']['questions']['Row'][]).map(mapQuestionRow);
  return { courseId: section.course_id, paperId: section.paper_id, sectionTitle: section.title, questions };
}

export interface MockPaperPools {
  courseId: string;
  paperId: string;
  paperCode: string;
  passMark: number;
  pools: { sectionKey: string; weight: number; questions: Question[] }[];
}

/** Full (trusted) servable questions grouped by section, with real weights — mock exam. */
export async function loadMockPaperPools(paperId: string): Promise<MockPaperPools | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = contentClient();
  const { data: paperRow } = await supabase
    .from('papers')
    .select('id, course_id, code')
    .eq('id', paperId)
    .maybeSingle();
  const paper = paperRow as Pick<PaperRow, 'id' | 'course_id' | 'code'> | null;
  if (!paper) return null;

  const { data: sectionData } = await supabase
    .from('topics')
    .select('id, title')
    .eq('paper_id', paperId)
    .is('parent_topic_id', null)
    .order('sort_order', { ascending: true });
  const sections = (sectionData ?? []) as { id: string; title: string }[];

  // TWO content queries total (this used to run two PER SECTION — ~16-20 round
  // trips per mock request): every objective via one .in(parent_topic_id), then
  // every servable question via one PAGINATED .in(topic_id) — the same shape
  // loadStructure uses. The pagination also lifts the old silent ~1000-row cap
  // a single per-section select had. Regrouping is pure (mock-pools.ts).
  const objectivePairs: { id: string; parent_topic_id: string | null }[] = [];
  if (sections.length > 0) {
    const { data: objData } = await supabase
      .from('topics')
      .select('id, parent_topic_id')
      .in('parent_topic_id', sections.map((s) => s.id));
    objectivePairs.push(...((objData ?? []) as { id: string; parent_topic_id: string | null }[]));
  }

  const gate = servableQuestionFilter(resolveContentGate());
  const objectiveIds = objectivePairs.map((o) => o.id);
  const questionRows: Database['public']['Tables']['questions']['Row'][] = [];
  if (objectiveIds.length > 0) {
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from('questions')
        .select(QUESTION_ROW_COLUMNS)
        .in('topic_id', objectiveIds)
        .in('verification_status', gate.verificationStatuses)
        .in('status', gate.statuses)
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1);
      if (error || !data || data.length === 0) break;
      questionRows.push(...(data as unknown as Database['public']['Tables']['questions']['Row'][]));
      if (data.length < PAGE) break;
    }
  }

  return {
    courseId: paper.course_id,
    paperId: paper.id,
    paperCode: paper.code,
    passMark: PASS_MARK,
    pools: groupMockPools(paper.code, sections, objectivePairs, questionRows.map(mapQuestionRow)),
  };
}

// ---- Scoped grading loaders (grade routes only — never the whole bank) ----

/** Resolve a set of submitted ids to servable Questions, kept only when they
 *  belong to the given objective scope (entitlement boundary: a grade response
 *  returns answer keys, so ids outside the paper/section must not resolve). */
async function loadSubmittedQuestionsInScope(
  questionIds: string[],
  objectiveIds: ReadonlySet<string>,
): Promise<Question[]> {
  if (questionIds.length === 0 || objectiveIds.size === 0) return [];
  const submitted = await loadQuestionsByIds(questionIds);
  return submitted.filter((q) => objectiveIds.has(q.topicId));
}

export interface PaperGradingPool {
  courseId: string;
  paperId: string;
  passMark: number;
  /** The submitted questions that are servable AND belong to this paper. */
  questions: Question[];
}

/**
 * The trusted grading set for a MOCK submission: exactly the submitted ids
 * (batched .in), scoped to this paper's objectives — never the paper's whole
 * bank, which the grade route previously re-fetched per submission via
 * loadMockPaperPools. Same content gate as mock assembly (loadQuestionsByIds
 * reads through contentClient + servableQuestionFilter), so a draft-mode mock
 * still grades against the pool it was built from. Null only when the paper
 * does not exist.
 */
export async function loadPaperGradingPool(
  paperId: string,
  questionIds: string[],
): Promise<PaperGradingPool | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = contentClient();
  const { data: paperRow } = await supabase
    .from('papers')
    .select('id, course_id')
    .eq('id', paperId)
    .maybeSingle();
  const paper = paperRow as { id: string; course_id: string } | null;
  if (!paper) return null;

  const { data: sectionData } = await supabase
    .from('topics')
    .select('id')
    .eq('paper_id', paperId)
    .is('parent_topic_id', null);
  const sectionIds = ((sectionData ?? []) as { id: string }[]).map((s) => s.id);
  const objectiveIds = new Set<string>();
  if (sectionIds.length > 0) {
    const { data: objData } = await supabase
      .from('topics')
      .select('id')
      .in('parent_topic_id', sectionIds);
    for (const o of (objData ?? []) as { id: string }[]) objectiveIds.add(o.id);
  }

  return {
    courseId: paper.course_id,
    paperId: paper.id,
    passMark: PASS_MARK,
    questions: await loadSubmittedQuestionsInScope(questionIds, objectiveIds),
  };
}

export interface SectionGradingPool {
  courseId: string;
  /** The submitted questions that are servable AND belong to this section. */
  questions: Question[];
}

/**
 * The trusted grading set for a CHAPTER-exam submission: exactly the submitted
 * ids, scoped to this section's objectives — never the section's whole pool
 * (the grade route previously re-fetched it per submission via
 * loadSectionExamPool). Null only when the section topic does not exist.
 */
export async function loadSectionGradingPool(
  sectionId: string,
  questionIds: string[],
): Promise<SectionGradingPool | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = contentClient();
  const { data: sectionRow } = await supabase
    .from('topics')
    .select('id, course_id')
    .eq('id', sectionId)
    .maybeSingle();
  const section = sectionRow as { id: string; course_id: string } | null;
  if (!section) return null;

  const { data: objData } = await supabase
    .from('topics')
    .select('id')
    .eq('parent_topic_id', sectionId);
  const objectiveIds = new Set(((objData ?? []) as { id: string }[]).map((o) => o.id));

  return {
    courseId: section.course_id,
    questions: await loadSubmittedQuestionsInScope(questionIds, objectiveIds),
  };
}

export interface ObjectiveLessonView {
  objective: { id: string; title: string; sectionTitle: string };
  lesson: { title: string; summary: string | null; body: string | null } | null;
  questionCount: number;
}

/** The lesson + practice availability for one objective (content-gated). */
export async function loadObjectiveLesson(objectiveId: string): Promise<ObjectiveLessonView | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = contentClient();
  const { data: objRow } = await supabase.from('topics').select('*').eq('id', objectiveId).maybeSingle();
  const obj = objRow as TopicRow | null;
  if (!obj) return null;

  let sectionTitle = '';
  if (obj.parent_topic_id) {
    const { data: secRow } = await supabase
      .from('topics')
      .select('title')
      .eq('id', obj.parent_topic_id)
      .maybeSingle();
    sectionTitle = (secRow as { title: string } | null)?.title ?? '';
  }

  const gate = resolveContentGate();
  const { data: lessonRows } = await supabase
    .from('lessons')
    .select('title, summary, body, status')
    .eq('topic_id', objectiveId)
    .in('status', servableLessonStatuses(gate))
    .order('sort_order', { ascending: true })
    .limit(1);
  const lrow =
    ((lessonRows ?? []) as { title: string; summary: string | null; body: string | null }[])[0] ?? null;

  const qgate = servableQuestionFilter(gate);
  const { count } = await supabase
    .from('questions')
    .select('id', { count: 'exact', head: true })
    .eq('topic_id', objectiveId)
    .in('verification_status', qgate.verificationStatuses)
    .in('status', qgate.statuses);

  return {
    objective: { id: obj.id, title: obj.title, sectionTitle },
    lesson: lrow,
    questionCount: count ?? 0,
  };
}

export interface GuidedLessonView {
  objective: {
    id: string;
    title: string;
    sectionTitle: string;
    sectionId: string | null;
    paperCode: string | null;
    /** Paper + course ids for the lesson entitlement gate (null for an orphan objective). */
    paperId: string | null;
    courseId: string | null;
    /** Free-taste objective (topics.preview): viewable without a paid lesson entitlement. */
    preview: boolean;
  };
  hasLesson: boolean;
  /** The serving lessons row id, or null with no lesson — pins a saved resume position to this exact content (lesson-resume's forCurrentLesson) so a content swap can't skip a learner straight into practice/mastery on unseen material. */
  lessonId: string | null;
  flow: LessonFlow;
  questionsById: Record<string, Question>;
  isSample: boolean;
  /** Approximate exam marks for this objective (section marks ÷ objectives in section). null when not determinable. */
  examMarks: number | null;
}

/** The guided-lesson payload for the LessonRunner: the flow + full questions. */
export async function loadGuidedLesson(objectiveId: string): Promise<GuidedLessonView | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = contentClient();
  const { data: objRow } = await supabase.from('topics').select('*').eq('id', objectiveId).maybeSingle();
  const obj = objRow as TopicRow | null;
  if (!obj) return null;

  let sectionTitle = '';
  let paperCode: string | null = null;
  let paperId: string | null = null;
  let courseId: string | null = null;
  let objectivesInSection = 1;
  if (obj.parent_topic_id) {
    const [secResult, siblingsResult] = await Promise.all([
      supabase
        .from('topics')
        .select('title, paper_id')
        .eq('id', obj.parent_topic_id)
        .maybeSingle(),
      supabase
        .from('topics')
        .select('id', { count: 'exact', head: true })
        .eq('parent_topic_id', obj.parent_topic_id),
    ]);
    const secRow = secResult.data as { title: string; paper_id: string | null } | null;
    sectionTitle = secRow?.title ?? '';
    objectivesInSection = Math.max(1, siblingsResult.count ?? 1);
    if (secRow?.paper_id) {
      paperId = secRow.paper_id;
      const { data: paperRow } = await supabase
        .from('papers')
        .select('code, course_id')
        .eq('id', secRow.paper_id)
        .maybeSingle();
      const pr = paperRow as { code: string; course_id: string } | null;
      paperCode = pr?.code ?? null;
      courseId = pr?.course_id ?? null;
    }
  }

  const gate = resolveContentGate();
  const { data: lessonRows } = await supabase
    .from('lessons')
    .select('id, title, summary, body, status')
    .eq('topic_id', objectiveId)
    .in('status', servableLessonStatuses(gate))
    .order('sort_order', { ascending: true })
    .limit(1);
  const lrow =
    ((lessonRows ?? []) as { id: string; title: string; summary: string | null; body: string | null }[])[0] ?? null;

  const qgate = servableQuestionFilter(gate);
  const { data: qData } = await supabase
    .from('questions')
    .select(QUESTION_ROW_COLUMNS)
    .eq('topic_id', objectiveId)
    .in('verification_status', qgate.verificationStatuses)
    .in('status', qgate.statuses);
  const questions = ((qData ?? []) as unknown as Database['public']['Tables']['questions']['Row'][]).map(mapQuestionRow);
  const questionsById: Record<string, Question> = {};
  for (const q of questions) questionsById[q.id] = q;

  // Pass concept tags (for concept-matched check placement, audit S3) and the
  // authored learning outcome (lesson.summary) so ORIENT renders it (audit S4).
  const flow = buildLessonFlowFromMarkdown(
    lrow?.body ?? '',
    obj.title,
    questions.map((q) => ({ id: q.id, conceptTag: q.conceptTag ?? null, difficultyValue: q.difficultyValue ?? null })),
    { outcome: lrow?.summary ?? null },
  );

  // Compute approximate exam marks for this objective (section marks ÷ count).
  let examMarks: number | null = null;
  if (paperCode && sectionTitle) {
    const sectionKey = sectionKeyFromTitle(sectionTitle);
    const weighting = EXAM_WEIGHTINGS[paperCode];
    if (sectionKey && weighting?.sections[sectionKey] !== undefined) {
      const raw = weighting.sections[sectionKey] / objectivesInSection;
      examMarks = Math.max(1, Math.round(raw));
    }
  }

  return {
    objective: {
      id: obj.id,
      title: obj.title,
      sectionTitle,
      sectionId: obj.parent_topic_id,
      paperCode,
      paperId,
      courseId,
      preview: Boolean((obj as TopicRow & { preview?: boolean | null }).preview),
    },
    hasLesson: Boolean(lrow?.body),
    lessonId: lrow?.id ?? null,
    flow,
    questionsById,
    isSample: false,
    examMarks,
  };
}

export interface LearnerPapers {
  courseId: string;
  courseTitle: string;
  papers: { id: string; code: string; title: string }[];
}

/** The papers of the learner's target-class course (for the mock-exam picker). */
export async function loadLearnerPapers(): Promise<LearnerPapers | null> {
  if (!isSupabaseConfigured) return null;
  const user = await getCachedUser();
  if (!user) return null;
  const profile = await getProfile();
  const targetClass = (profile?.targetClass ?? '4th') as ClassLevel;
  const supabase = createClient();
  const course = await readPublishedCourse(targetClass);
  if (!course) return null;
  const { data } = await supabase
    .from('papers')
    .select('id, code, title')
    .eq('course_id', course.id)
    .order('sort_order', { ascending: true });
  const papers = ((data ?? []) as { id: string; code: string; title: string }[]).map((p) => ({
    id: p.id,
    code: p.code,
    title: p.title,
  }));
  return { courseId: course.id, courseTitle: course.title, papers };
}
