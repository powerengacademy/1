import 'server-only';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { contentClient } from '@/lib/supabase/content';
import { buildLessonFlowFromMarkdown, type LessonFlow } from './lesson-flow';
import { isSupabaseConfigured } from '@/lib/env';
import { PASS_MARK, type ClassLevel, type Question } from '@/contracts';
import { getProfile } from '@/modules/auth';
import { dayDiff, resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';
import { mapQuestionRow } from '@/modules/practice/data/questions';
import type { Database } from '@/lib/supabase/database.types';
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
import { planTodaySession, planWeek, type CoachObjective, type SessionPlan, type WeeklyPlan } from './coach';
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
  today: SessionPlan;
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
  return {
    configured: isSupabaseConfigured,
    course: null,
    focusedPaperCode: null,
    gateIncludesDraft: resolveContentGate().includeDraft,
    path: EMPTY_PATH,
    readiness: computeReadiness({ objectives: [], mocks: [] }),
    // No profile in the empty paths — UTC keeps the pre-timezone behavior.
    today: planTodaySession({
      today: todayInTimeZone('UTC'),
      examDate: null,
      daysUntilExam: null,
      objectives: [],
      srsDueTotal: 0,
      resume: null,
      qualifyingMocks: 0,
    }),
    week: planWeek({
      today: todayInTimeZone('UTC'),
      examDate: null,
      daysUntilExam: null,
      objectives: [],
      srsDueTotal: 0,
      resume: null,
      qualifyingMocks: 0,
    }),
  };
}

/** Resolve the published course for the learner's target class. */
async function resolveCourse(
  supabase: ReturnType<typeof createClient>,
  targetClass: ClassLevel,
): Promise<{ id: string; slug: string; classLevel: ClassLevel; title: string } | null> {
  const { data } = await supabase
    .from('courses')
    .select('*')
    .eq('class_level', targetClass)
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .limit(1)
    .maybeSingle();
  const row = data as { id: string; slug: string; class_level: ClassLevel; title: string } | null;
  return row ? { id: row.id, slug: row.slug, classLevel: row.class_level, title: row.title } : null;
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
  const [{ data: topicData }, { data: paperData }] = await Promise.all([
    supabase.from('topics').select('*').eq('course_id', courseId).order('sort_order', { ascending: true }),
    supabase.from('papers').select('*').eq('course_id', courseId).order('sort_order', { ascending: true }),
  ]);
  const topics = (topicData ?? []) as TopicRow[];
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
    const { data, error } = await supabase
      .from('questions')
      .select('id, topic_id, verification_status, status')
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
  const course = await resolveCourse(supabase, targetClass);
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

  const [{ data: lessonData }, qIndex, { data: masteryData }, { data: srsData }, { data: examData }] =
    await Promise.all([
      objectiveIds.length
        ? content.from('lessons').select('topic_id, status').in('topic_id', objectiveIds).in('status', lessonStatuses)
        : Promise.resolve({ data: [] as { topic_id: string; status: string }[] }),
      loadServableQuestionIndex(content, course.id),
      supabase.from('mastery').select('topic_id, score, attempts_count').eq('user_id', user.id),
      supabase.from('srs_cards').select('question_id, due_date').eq('user_id', user.id),
      supabase
        .from('exam_attempts')
        .select('paper_id, score, duration_seconds, status')
        .eq('user_id', user.id)
        .eq('status', 'submitted'),
    ]);

  const lessonObjectiveIds = new Set((lessonData ?? []).map((l) => (l as { topic_id: string }).topic_id));
  const masteryByObjective = new Map<string, { score: number; attempts: number }>();
  for (const m of (masteryData ?? []) as { topic_id: string; score: number; attempts_count: number }[]) {
    masteryByObjective.set(m.topic_id, { score: m.score, attempts: m.attempts_count });
  }

  // Map SRS cards to objectives via question->topic; tally due/overdue + max overdue days.
  const dueByObjective = new Map<string, number>();
  const overdueByObjective = new Map<string, number>();
  const maxOverdueByObjective = new Map<string, number>();
  for (const card of (srsData ?? []) as { question_id: string; due_date: string }[]) {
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
  const mocks: MockRecord[] = ((examData ?? []) as {
    paper_id: string | null;
    score: number | null;
    duration_seconds: number | null;
  }[])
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
    today: planTodaySession(coachInput),
    week: planWeek(coachInput),
  };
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
    .select('*')
    .eq('id', sectionId)
    .maybeSingle();
  const section = sectionRow as TopicRow | null;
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
    .select('*')
    .in('topic_id', objectiveIds)
    .in('verification_status', gate.verificationStatuses)
    .in('status', gate.statuses);
  const questions = ((qData ?? []) as Database['public']['Tables']['questions']['Row'][]).map(mapQuestionRow);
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
  const { data: paperRow } = await supabase.from('papers').select('*').eq('id', paperId).maybeSingle();
  const paper = paperRow as PaperRow | null;
  if (!paper) return null;

  const { data: sectionData } = await supabase
    .from('topics')
    .select('*')
    .eq('paper_id', paperId)
    .is('parent_topic_id', null)
    .order('sort_order', { ascending: true });
  const sections = (sectionData ?? []) as TopicRow[];

  const gate = servableQuestionFilter(resolveContentGate());
  const pools: MockPaperPools['pools'] = [];
  for (const s of sections) {
    const { data: objData } = await supabase.from('topics').select('id').eq('parent_topic_id', s.id);
    const objectiveIds = ((objData ?? []) as { id: string }[]).map((o) => o.id);
    if (objectiveIds.length === 0) continue;
    const { data: qData } = await supabase
      .from('questions')
      .select('*')
      .in('topic_id', objectiveIds)
      .in('verification_status', gate.verificationStatuses)
      .in('status', gate.statuses);
    const questions = ((qData ?? []) as Database['public']['Tables']['questions']['Row'][]).map(mapQuestionRow);
    if (questions.length === 0) continue;
    const sectionKey = sectionKeyFromTitle(s.title);
    const frac = paper.code && sectionKey ? sectionWeightFraction(paper.code, sectionKey) : null;
    pools.push({
      sectionKey: sectionKey ?? s.id,
      weight: frac ?? 1 / Math.max(1, sections.length),
      questions,
    });
  }

  return {
    courseId: paper.course_id,
    paperId: paper.id,
    paperCode: paper.code,
    passMark: PASS_MARK,
    pools,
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
    .select('*')
    .eq('topic_id', objectiveId)
    .in('verification_status', qgate.verificationStatuses)
    .in('status', qgate.statuses);
  const questions = ((qData ?? []) as Database['public']['Tables']['questions']['Row'][]).map(mapQuestionRow);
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
  const course = await resolveCourse(supabase, targetClass);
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
