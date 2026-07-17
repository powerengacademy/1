import { classifyObjective, effectiveMastery, needsWork, type Band } from './bands';

/**
 * @module modules/learning/path
 * The per-user, per-class sequenced journey (CLAUDE.md §5.1–§5.2, §6). Pure: it
 * turns the catalog tree + the learner's mastery/SRS state into an ordered path
 * of objectives, each as lesson -> practice -> mastery-check, with:
 *  - COMPRESSION: solid objectives collapse; a strong diagnostic ("confirm")
 *    skips the full lesson for a short confirmation set.
 *  - DWELL: weak objectives get extended practice.
 *  - SRS interleave markers + DECAY: resume PRIORITY runs on effective mastery
 *    (raw decayed by overdue reviews) so a neglected topic resurfaces — the same
 *    signal the coach and readiness use. Every DISPLAY value (band, status,
 *    steps, solid counts, section/chapter rollups) runs on RAW mastery so the
 *    map can never contradict its own green checks; decay stays visible as the
 *    due-review pip and the readiness instruments.
 *  - RESUME: the single next objective to work, skipping anything not yet
 *    servable (no verified content) so the path never dead-ends.
 */

export type NodeStatus = 'locked' | 'available' | 'in_progress' | 'mastered' | 'in_preparation';
export type StepKind = 'lesson' | 'confirm' | 'practice' | 'mastery_check' | 'review';

export interface PathStep {
  kind: StepKind;
  label: string;
  href: string;
  done: boolean;
}

export interface ObjectiveInput {
  objectiveId: string;
  title: string;
  sectionId: string;
  sortOrder: number;
  hasLesson: boolean;
  /** Servable questions for this objective (already content-gated by the caller). */
  questionCount: number;
  mastery: number; // 0-100 (raw EMA)
  attempts: number;
  dueReviewCount: number;
  overdueReviewCount: number;
  maxOverdueDays: number;
}

export interface SectionInput {
  sectionId: string;
  title: string;
  paperId: string | null;
  paperCode: string | null;
  sortOrder: number;
  objectives: ObjectiveInput[];
}

export interface ObjectiveNode {
  objectiveId: string;
  title: string;
  sectionId: string;
  /** RAW-mastery band — every display surface (node color, grids, tallies) agrees with it. */
  band: Band;
  status: NodeStatus;
  mastery: number; // raw, for display
  effectiveMastery: number; // post-decay; drives resume priority + coach/readiness
  attempts: number;
  questionCount: number;
  hasLesson: boolean;
  dueReviewCount: number;
  servable: boolean;
  compressed: boolean;
  dwell: boolean;
  isResume: boolean;
  steps: PathStep[];
}

export interface SectionNode {
  sectionId: string;
  title: string;
  paperId: string | null;
  paperCode: string | null;
  status: NodeStatus;
  objectives: ObjectiveNode[];
  total: number;
  /** Raw-band solid count — matches the green checks rendered under this header. */
  solidCount: number;
  /** Soft-gate: true only when every objective is solid (a poor chapter exam undoes it). */
  chapterComplete: boolean;
  chapterExamHref: string;
  /** True when the section has any servable question (a chapter exam can be taken). */
  chapterExamReady: boolean;
}

export interface ResumePointer {
  objectiveId: string;
  title: string;
  href: string;
  reason: string;
}

export interface LearningPath {
  sections: SectionNode[];
  resume: ResumePointer | null;
  totalObjectives: number;
  /** Raw-band counts — always match the map's node display (decay shows via pips/readiness). */
  solidObjectives: number;
  weakObjectives: number;
  servableObjectives: number;
  /** True when no objective has servable content yet (draft phase / not verified). */
  awaitingContent: boolean;
}

export interface BuildPathInput {
  sections: SectionInput[];
}

function objectiveHref(id: string): string {
  return `/learn/${id}`;
}
function practiceHref(id: string): string {
  return `/practice?topic=${id}`;
}

function buildSteps(o: ObjectiveInput, band: Band, servable: boolean, mastery: number): PathStep[] {
  if (!servable) return [];
  const steps: PathStep[] = [];
  const review = (): void => {
    if (o.dueReviewCount > 0)
      steps.push({ kind: 'review', label: `Review (${o.dueReviewCount} due)`, href: '/review', done: false });
  };

  if (band === 'solid') {
    review();
    return steps;
  }

  if (band === 'confirm') {
    steps.push({ kind: 'confirm', label: 'Confirm mastery (short set)', href: practiceHref(o.objectiveId), done: o.attempts >= 5 });
    steps.push({ kind: 'mastery_check', label: 'Mastery check', href: practiceHref(o.objectiveId), done: false });
    review();
    return steps;
  }

  if (o.hasLesson) {
    steps.push({ kind: 'lesson', label: 'Study the lesson', href: objectiveHref(o.objectiveId), done: mastery >= 65 });
  }
  if (o.questionCount > 0) {
    steps.push({
      kind: 'practice',
      label: band === 'weak' ? 'Practice until it clicks' : 'Practice',
      href: practiceHref(o.objectiveId),
      done: o.attempts >= 5,
    });
    steps.push({ kind: 'mastery_check', label: 'Mastery check', href: practiceHref(o.objectiveId), done: false });
  }
  review();
  return steps;
}

/**
 * Display status comes from the RAW-mastery band, not the decayed one: a
 * learner who demonstrated mastery stays "mastered" (green) on the map even
 * while SRS reviews are due — the due reviews surface as the review pip, and
 * the DECAYED band still drives everything mechanical (focus rotation, alarms,
 * resume priority), so neglecting reviews still costs readiness.
 * Before this, finishing an objective at solid could flip back to an orange
 * "in progress" dot the next day purely from review decay (live report:
 * "elementary algebra and trig is done but not showing done").
 */
function statusFor(rawBand: Band, servable: boolean, attempts: number): NodeStatus {
  if (!servable) return 'in_preparation';
  if (rawBand === 'solid') return 'mastered';
  if (attempts > 0 || rawBand === 'confirm') return 'in_progress';
  return 'available';
}

/**
 * Reason copy routes through the RAW (display) band, so it can never call a node
 * the same screen labels Mastered a "weak spot". A display-mastered objective is
 * only ever selected because review decay demoted its effective band — say so.
 */
function resumeReason(band: Band): string {
  switch (band) {
    case 'weak':
      return 'This is a weak spot — closing it lifts your readiness the most.';
    case 'shaky':
      return 'You are close here. A bit more practice locks it in.';
    case 'confirm':
      return 'Your diagnostic was strong — confirm it holds, then move on.';
    case 'untouched':
      return 'Next in your path. Start with the lesson, then practice.';
    case 'solid':
      return 'Mastered — reviews due. A quick review keeps it locked in.';
    default:
      return 'Continue your path.';
  }
}

export function buildLearningPath(input: BuildPathInput): LearningPath {
  // Each PAPER's sections have their own independent sortOrder sequence starting
  // at 0 (paper 4A: A=0,B=1,C=2...; paper 4B: B1=0,B2=1,B3=2... — separate papers,
  // separate numbering). A whole-class view combines sections from every paper the
  // learner owns, so sorting by sortOrder alone interleaved them paper-over-paper
  // (A, B1, B, B2, C, B3...) instead of keeping each paper's syllabus contiguous.
  // Group by paper FIRST (papers themselves in their natural code order, e.g. "4A"
  // before "4B"), THEN by sortOrder within that paper.
  const sortedSections = [...input.sections].sort((a, b) => {
    const paperCompare = (a.paperCode ?? '').localeCompare(b.paperCode ?? '');
    if (paperCompare !== 0) return paperCompare;
    return a.sortOrder - b.sortOrder;
  });
  const sectionNodes: SectionNode[] = [];

  let totalObjectives = 0;
  let solidObjectives = 0;
  let weakObjectives = 0;
  let servableObjectives = 0;
  let resume: ResumePointer | null = null;

  for (const section of sortedSections) {
    const objectives = [...section.objectives].sort((a, b) => a.sortOrder - b.sortOrder);
    const nodes: ObjectiveNode[] = [];
    let solidCount = 0;
    let sectionHasQuestions = false;

    for (const o of objectives) {
      const eff = effectiveMastery(o.mastery, o.overdueReviewCount, o.maxOverdueDays);
      // DECAYED band: resume PRIORITY only — a neglected topic still resurfaces first.
      const effBand = classifyObjective(eff, o.attempts);
      // RAW band: every display value (status, band, steps, counts, rollups). The
      // map must agree with its own green checks — decay shows as the due-review
      // pip and the readiness instruments, never as a same-screen contradiction
      // (fc0b776 split node COLOR to raw; this finishes the split for the rest).
      const rawBand = classifyObjective(o.mastery, o.attempts);
      const servable = o.hasLesson || o.questionCount > 0;
      if (o.questionCount > 0) sectionHasQuestions = true;
      const status = statusFor(rawBand, servable, o.attempts);
      const steps = buildSteps(o, rawBand, servable, o.mastery);

      totalObjectives += 1;
      if (rawBand === 'solid') {
        solidCount += 1;
        solidObjectives += 1;
      }
      if (rawBand === 'weak') weakObjectives += 1;
      if (servable) servableObjectives += 1;

      const isResume = resume === null && servable && needsWork(effBand);
      if (isResume) {
        resume = {
          objectiveId: o.objectiveId,
          title: o.title,
          // Route matches the node's own step list: a display-mastered node
          // (selected only via decay) has exactly one step — its due reviews.
          href:
            rawBand === 'solid'
              ? '/review'
              : rawBand === 'confirm' || !o.hasLesson
                ? practiceHref(o.objectiveId)
                : objectiveHref(o.objectiveId),
          reason: resumeReason(rawBand),
        };
      }

      nodes.push({
        objectiveId: o.objectiveId,
        title: o.title,
        sectionId: o.sectionId,
        band: rawBand,
        status,
        mastery: Math.round(o.mastery),
        effectiveMastery: Math.round(eff),
        attempts: o.attempts,
        questionCount: o.questionCount,
        hasLesson: o.hasLesson,
        dueReviewCount: o.dueReviewCount,
        servable,
        compressed: rawBand === 'solid' || rawBand === 'confirm',
        dwell: rawBand === 'weak',
        isResume,
        steps,
      });
    }

    const total = nodes.length;
    const allSolid = total > 0 && solidCount === total;
    const anyServable = nodes.some((n) => n.servable);
    const anyStarted = nodes.some((n) => n.attempts > 0);
    const sectionStatus: NodeStatus = !anyServable
      ? 'in_preparation'
      : allSolid
        ? 'mastered'
        : anyStarted
          ? 'in_progress'
          : 'available';

    sectionNodes.push({
      sectionId: section.sectionId,
      title: section.title,
      paperId: section.paperId,
      paperCode: section.paperCode,
      status: sectionStatus,
      objectives: nodes,
      total,
      solidCount,
      chapterComplete: allSolid,
      chapterExamHref: `/learn/chapter/${section.sectionId}`,
      chapterExamReady: sectionHasQuestions,
    });
  }

  return {
    sections: sectionNodes,
    resume,
    totalObjectives,
    solidObjectives,
    weakObjectives,
    servableObjectives,
    awaitingContent: servableObjectives === 0,
  };
}
