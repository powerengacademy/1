/**
 * @module modules/learning/lesson-resume
 * Cross-device resume for the guided lesson runner (LessonRunner). The runner's
 * position lives in TWO places: a per-tab sessionStorage snapshot (survives a
 * mid-lesson re-auth round-trip) and a per-user `lesson_progress` row (follows
 * the account to other devices). This is the PURE decision layer — parsing /
 * validating snapshots and choosing which one to resume from — with no React or
 * Supabase, so it is unit-testable.
 */

export type LessonPhase = 'orient' | 'teach' | 'practice' | 'mastery' | 'done';

/** The runner's full resumable state (mirrors the lesson_progress columns). */
export interface PersistedPhase {
  phase: LessonPhase;
  stepIndex: number;
  practiceIndex: number;
  masteryIndex: number;
  masteryCorrect: number;
  lessonCorrect: number;
  lessonAnswered: number;
  /**
   * The lessons row this position was recorded against, or null for a
   * snapshot saved before this field existed. A content promotion publishes
   * a NEW lessons row for the same objective (the old one is retired, never
   * mutated in place); a mismatch here means the saved phase/step refers to
   * content that is no longer being served, so it must not be honored.
   */
  lessonId: string | null;
}

const PHASES: readonly string[] = ['orient', 'teach', 'practice', 'mastery', 'done'];

const COUNTERS = [
  'stepIndex',
  'practiceIndex',
  'masteryIndex',
  'masteryCorrect',
  'lessonCorrect',
  'lessonAnswered',
] as const;

/**
 * FAIL-SAFE validation: a malformed snapshot (corrupt storage, forged client
 * payload, schema drift) resumes as null — a fresh start, never a crash and
 * never a DB CHECK-constraint violation.
 */
export function sanitizeLessonPosition(value: unknown): PersistedPhase | null {
  if (typeof value !== 'object' || value === null) return null;
  const o = value as Record<string, unknown>;
  if (typeof o.phase !== 'string' || !PHASES.includes(o.phase)) return null;
  for (const key of COUNTERS) {
    const n = o[key];
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) return null;
  }
  // Missing lessonId (a snapshot saved before this field existed) is valid —
  // it just means the position can never match a current lesson and is
  // therefore always treated as stale by forCurrentLesson below.
  if (o.lessonId !== undefined && o.lessonId !== null && typeof o.lessonId !== 'string') return null;
  return {
    phase: o.phase as LessonPhase,
    stepIndex: o.stepIndex as number,
    practiceIndex: o.practiceIndex as number,
    masteryIndex: o.masteryIndex as number,
    masteryCorrect: o.masteryCorrect as number,
    lessonCorrect: o.lessonCorrect as number,
    lessonAnswered: o.lessonAnswered as number,
    lessonId: (o.lessonId as string | null | undefined) ?? null,
  };
}

export function parseLessonSnapshot(raw: string | null): PersistedPhase | null {
  if (!raw) return null;
  try {
    return sanitizeLessonPosition(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** sessionStorage read — SSR-safe and quota/private-mode-safe. */
export function readLessonSnapshot(key: string): PersistedPhase | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseLessonSnapshot(window.sessionStorage.getItem(key));
  } catch {
    return null;
  }
}

/** Map a `lesson_progress` DB row (snake_case) to a validated snapshot. */
export function lessonPositionFromRow(
  row:
    | {
        phase: string;
        step_index: number;
        practice_index: number;
        mastery_index: number;
        mastery_correct: number;
        lesson_correct: number;
        lesson_answered: number;
        lesson_id?: string | null;
      }
    | null
    | undefined,
): PersistedPhase | null {
  if (!row) return null;
  return sanitizeLessonPosition({
    phase: row.phase,
    stepIndex: row.step_index,
    practiceIndex: row.practice_index,
    masteryIndex: row.mastery_index,
    masteryCorrect: row.mastery_correct,
    lessonCorrect: row.lesson_correct,
    lessonAnswered: row.lesson_answered,
    lessonId: row.lesson_id ?? null,
  });
}

/**
 * Discard a saved position if it was recorded against a DIFFERENT lesson than
 * the one currently being served for this objective. A content promotion
 * publishes a new lessons row and retires the old one rather than mutating it
 * in place, so a phase/step recorded before the swap describes content the
 * learner is no longer looking at — resuming into it (often straight to
 * 'practice'/'mastery') would skip the new teach content and drop them
 * straight into questions. `currentLessonId` null (no lesson) never matches.
 */
export function forCurrentLesson(
  position: PersistedPhase | null,
  currentLessonId: string | null,
): PersistedPhase | null {
  if (!position) return null;
  return position.lessonId === currentLessonId ? position : null;
}

/** The minimal shape of a computed LessonFlow that resume validity needs. */
export interface ResumableFlowShape {
  steps: readonly { type: 'teach' | 'check' }[];
  practiceCount: number;
  masteryCount: number;
}

/**
 * A step_index/practice_index/mastery_index can be silently invalidated by a
 * content edit that changes the computed flow's SHAPE without changing
 * lessonId — e.g. adding a concept tag moves a check to a different beat, or
 * a positional check shifts when another question near it gets tagged. Same
 * lesson row, different steps array. forCurrentLesson only catches a lesson
 * row SWAP (content promotion); it can't catch this, because nothing about
 * lessonId changes. Without this check a stale 'teach'-phase stepIndex can
 * resolve to a 'check' step in the current flow, dropping the learner
 * straight into a question with no preceding teach card — the exact bug
 * reported live: "it didn't teach me anything and starts asking me a
 * question." Validate the position still points at a phase-appropriate slot
 * in the CURRENT flow before trusting it.
 */
export function matchesCurrentFlow(position: PersistedPhase, flow: ResumableFlowShape): boolean {
  switch (position.phase) {
    case 'teach':
      return flow.steps[position.stepIndex]?.type === 'teach';
    case 'practice':
      return position.practiceIndex < flow.practiceCount;
    case 'mastery':
      return position.masteryIndex < flow.masteryCount;
    default:
      return true;
  }
}

/**
 * The general pool clamp: an index into an EMPTIED pool is meaningless and
 * clamps to 0; an index past the end of a SHRUNK pool clamps to the last
 * slot; an in-range index is preserved. Every cursor a repair carries across
 * phases goes through this — never a special case per pool.
 */
function clampIndex(index: number, count: number): number {
  return count > 0 ? Math.min(index, count - 1) : 0;
}

/**
 * Invariant on any repair that touches the MASTERY phase: a run can never carry
 * more mastery-correct credit than mastery answers it has actually graded
 * (`masteryCorrect <= masteryIndex`, the answered-so-far cursor). Without this,
 * a saved 2-of-3-answered position whose set shrank to 2 keeps masteryCorrect 2
 * against a clamped cursor — and the runner's pass check (correct / CURRENT set
 * size) grades it as a 2/2 pass the learner never earned.
 */
function clampMasteryCorrect(position: PersistedPhase): PersistedPhase {
  if (position.masteryCorrect <= position.masteryIndex) return position;
  return { ...position, masteryCorrect: position.masteryIndex };
}

/**
 * Product decision after a live incident (a content edit reset a learner
 * mid-lesson): a saved position must NEVER be thrown away outright. When
 * `matchesCurrentFlow` says the phase-appropriate slot no longer exists,
 * clamp to the nearest still-valid slot in the current flow instead of
 * falling back to orient/step 0 — the learner stays roughly where they were,
 * they're just never dropped into a check with no preceding teach content.
 * Returns the position unchanged when it already matches. Only a lesson with
 * literally zero teach steps (no content at all) falls back to orient.
 *
 * Cursor invariants on a repaired result: any question cursor pointing into
 * an emptied pool clamps to 0 (never a stale value the runner would index
 * with); a phase-moving repair starts the ENTERED phase's cursor clean at 0;
 * a completed earlier phase's cursor is clamped into the CURRENT pool so
 * already-earned progress survives without ever pointing out of range.
 */
export function repairToCurrentFlow(
  position: PersistedPhase,
  flow: ResumableFlowShape,
): PersistedPhase {
  switch (position.phase) {
    case 'teach': {
      if (flow.steps[position.stepIndex]?.type === 'teach') return position;
      const teachIdxs = flow.steps.reduce<number[]>((acc, s, i) => {
        if (s.type === 'teach') acc.push(i);
        return acc;
      }, []);
      if (teachIdxs.length === 0) return { ...position, phase: 'orient' };
      const forward = teachIdxs.find((i) => i >= position.stepIndex);
      return { ...position, stepIndex: forward ?? teachIdxs[teachIdxs.length - 1]! };
    }
    case 'practice': {
      if (position.practiceIndex < flow.practiceCount) return position;
      if (flow.practiceCount > 0) return { ...position, practiceIndex: flow.practiceCount - 1 };
      // The practice pool is EMPTY — its cursor clamps to 0, and the entered
      // phase's own cursor starts clean rather than carrying anything stale
      // (including masteryCorrect, which can never exceed the zeroed cursor).
      if (flow.masteryCount > 0) {
        return clampMasteryCorrect({ ...position, phase: 'mastery', practiceIndex: 0, masteryIndex: 0 });
      }
      // Both pools empty — every question cursor clamps to 0.
      return repairToCurrentFlow(
        clampMasteryCorrect({
          ...position,
          phase: 'teach',
          practiceIndex: 0,
          masteryIndex: 0,
          stepIndex: flow.steps.length - 1,
        }),
        flow,
      );
    }
    case 'mastery': {
      if (position.masteryIndex < flow.masteryCount) return position;
      if (flow.masteryCount > 0) {
        return clampMasteryCorrect({ ...position, masteryIndex: flow.masteryCount - 1 });
      }
      // The mastery pool is EMPTY — its cursor clamps to 0. The practice
      // cursor is already-earned progress: clamp it into the CURRENT pool
      // (the runner indexes practiceQs with it if the learner re-advances;
      // an out-of-range stale value would silently skip practice entirely).
      return repairToCurrentFlow(
        clampMasteryCorrect({
          ...position,
          phase: 'teach',
          masteryIndex: 0,
          practiceIndex: clampIndex(position.practiceIndex, flow.practiceCount),
          stepIndex: flow.steps.length - 1,
        }),
        flow,
      );
    }
    default:
      return position;
  }
}

const PHASE_RANK: Record<LessonPhase, number> = {
  orient: 0,
  teach: 1,
  practice: 2,
  mastery: 3,
  done: 4,
};

/** The cursor that defines "further along" WITHIN one phase (orient/done have none). */
function phaseCursor(p: PersistedPhase): number {
  switch (p.phase) {
    case 'teach':
      return p.stepIndex;
    case 'practice':
      return p.practiceIndex;
    case 'mastery':
      return p.masteryIndex;
    default:
      return 0;
  }
}

/** True when `a` is STRICTLY further into the lesson than `b`. */
export function isAhead(a: PersistedPhase, b: PersistedPhase): boolean {
  if (a.phase !== b.phase) return PHASE_RANK[a.phase] > PHASE_RANK[b.phase];
  return phaseCursor(a) > phaseCursor(b);
}

/**
 * The resume decision. Local (this tab's sessionStorage) is the tab's source of
 * truth; the server row wins only when STRICTLY ahead, so an in-flight tab is
 * never yanked backwards by a stale server write still catching up (position
 * saves are debounced/best-effort). A 'done' snapshot on either side means that
 * copy finished the lesson — nothing to resume; a completed lesson restarts fresh.
 */
export function chooseResumePosition(
  local: PersistedPhase | null,
  server: PersistedPhase | null,
): PersistedPhase | null {
  const l = local && local.phase !== 'done' ? local : null;
  const s = server && server.phase !== 'done' ? server : null;
  if (!l) return s;
  if (!s) return l;
  return isAhead(s, l) ? s : l;
}
