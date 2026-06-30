import type { PublicQuestion } from '@/contracts';

/**
 * @module learning-exam-resume
 * In-progress persistence for the shared CHAPTER/MOCK runner (LearningExamRunner).
 * Unlike the standalone /exam runner, this one ASSEMBLES its paper from an API on
 * mount — so a refresh used to mint a brand-new (different) paper and reset the
 * clock, silently destroying every answer on a paper that can run ~3 hours.
 *
 * The snapshot stores the assembled paper (examAttemptId + the SAME questions),
 * the answers, and an ABSOLUTE start time so the timer survives a reload. FAIL-SAFE:
 * a snapshot is restored only when it is well-formed AND the clock has not run out;
 * otherwise the runner assembles fresh (today's behavior) so persistence can never
 * make the exam worse. Keyed per exam instance (assembleUrl + body) and cleared on
 * submit.
 */

interface ExamConfigShape {
  courseId: string;
  paperId: string | null;
  questionCount: number;
  durationSeconds: number;
  passMark: number;
}

export interface LearningExamSnapshot {
  v: 1;
  examAttemptId: string;
  config: ExamConfigShape;
  questions: PublicQuestion[];
  /** questionId -> selected ORIGINAL option index. */
  answers: Record<string, number>;
  /** Flagged-for-review question ids — must survive a refresh like the standalone runner. */
  flagged: string[];
  /** Absolute wall-clock start (ms) — the timer derives remaining from this. */
  startedAtMs: number;
}

/** Stable sessionStorage key for one exam instance (this paper / this chapter). */
export function learningExamKey(assembleUrl: string, assembleBody: Record<string, unknown>): string {
  return `pep:learnexam:v1:${assembleUrl}:${JSON.stringify(assembleBody)}`;
}

/** Seconds left from the absolute start time (clamped >= 0). Survives reloads. */
export function remainingFromSnapshot(
  snap: Pick<LearningExamSnapshot, 'startedAtMs' | 'config'>,
  nowMs: number,
): number {
  const elapsed = Math.floor((nowMs - snap.startedAtMs) / 1000);
  return Math.max(0, snap.config.durationSeconds - elapsed);
}

export function parseSnapshot(raw: string | null): LearningExamSnapshot | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<LearningExamSnapshot>;
    if (
      o &&
      o.v === 1 &&
      typeof o.examAttemptId === 'string' &&
      o.config &&
      typeof o.config.durationSeconds === 'number' &&
      Array.isArray(o.questions) &&
      o.answers &&
      typeof o.startedAtMs === 'number'
    ) {
      // `flagged` was added later — default older snapshots to empty so they still resume.
      return { ...o, flagged: Array.isArray(o.flagged) ? o.flagged : [] } as LearningExamSnapshot;
    }
    return null;
  } catch {
    return null;
  }
}

/** Resumable when well-formed and the clock has not run out. */
export function isResumable(snap: LearningExamSnapshot | null, nowMs: number): snap is LearningExamSnapshot {
  if (!snap) return false;
  if (!snap.examAttemptId || snap.questions.length === 0) return false;
  if (!Number.isFinite(snap.startedAtMs)) return false;
  return remainingFromSnapshot(snap, nowMs) > 0;
}

export function readLearningExamSnapshot(key: string): LearningExamSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseSnapshot(window.sessionStorage.getItem(key));
  } catch {
    return null;
  }
}

export function writeLearningExamSnapshot(key: string, snap: LearningExamSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(snap));
  } catch {
    // quota / private mode — persistence is best-effort.
  }
}

export function clearLearningExamSnapshot(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}
