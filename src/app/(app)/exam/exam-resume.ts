import type { PublicQuestion } from '@/contracts';

/**
 * @module exam-resume
 * In-progress persistence for the standalone /exam simulator (spec 8): a refresh
 * or accidental reload must NOT wipe answers/flags/timer or mint a new attempt.
 *
 * The snapshot is stored in sessionStorage and includes the QUESTION SET + the
 * attemptId, because /exam re-samples a different set on every server load — so a
 * true resume has to restore the same questions, not just the answers. The timer
 * is driven by the absolute start time (startedAtMs), so it stays correct across
 * a reload. FAIL-SAFE: a snapshot is only ever restored when it is well-formed
 * AND the clock has not run out; otherwise the runner starts fresh (today's
 * behavior), so persistence can never make the exam worse.
 */

const KEY = 'pep:exam:standalone:v1';

export interface ExamSnapshot {
  v: 1;
  attemptId: string;
  /** Paper the attempt was assembled for (null = whole-class mix). A snapshot
   *  from a DIFFERENT paper must never silently restore under the new paper's
   *  heading (sweep #9: pick 4B mid-4A-attempt → old 4A set, clock burning). */
  paperId?: string | null;
  /** Absolute wall-clock start (ms) — the timer derives remaining from this. */
  startedAtMs: number;
  durationSeconds: number;
  /** Answer-stripped question set (safe to store; never carries answer keys). */
  questions: PublicQuestion[];
  /** questionId -> selected option index (ORIGINAL-index space). */
  answers: Record<string, number>;
  /** Flagged questionIds. */
  flagged: string[];
  index: number;
}

/** Seconds left from the absolute start time (clamped >= 0). Survives reloads. */
export function remainingFromSnapshot(
  snap: Pick<ExamSnapshot, 'startedAtMs' | 'durationSeconds'>,
  nowMs: number,
): number {
  const elapsed = Math.floor((nowMs - snap.startedAtMs) / 1000);
  return Math.max(0, snap.durationSeconds - elapsed);
}

/** Shape-validate parsed JSON before trusting it (corrupt/old data -> null). */
export function parseSnapshot(raw: string | null): ExamSnapshot | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<ExamSnapshot>;
    if (
      o &&
      o.v === 1 &&
      typeof o.attemptId === 'string' &&
      typeof o.startedAtMs === 'number' &&
      typeof o.durationSeconds === 'number' &&
      Array.isArray(o.questions) &&
      o.answers &&
      Array.isArray(o.flagged) &&
      typeof o.index === 'number'
    ) {
      return o as ExamSnapshot;
    }
    return null;
  } catch {
    return null;
  }
}

/** A snapshot is resumable when it is well-formed and the clock has not run out. */
export function isResumable(snap: ExamSnapshot | null, nowMs: number): snap is ExamSnapshot {
  if (!snap) return false;
  if (!snap.attemptId || snap.questions.length === 0) return false;
  if (!Number.isFinite(snap.startedAtMs) || !Number.isFinite(snap.durationSeconds)) return false;
  return remainingFromSnapshot(snap, nowMs) > 0;
}

export function readExamSnapshot(): ExamSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseSnapshot(window.sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function writeExamSnapshot(snap: ExamSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(snap));
  } catch {
    // sessionStorage can throw (quota / private mode) — persistence is best-effort.
  }
}

export function clearExamSnapshot(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
