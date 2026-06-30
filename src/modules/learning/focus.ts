/**
 * @module modules/learning/focus
 * Pure focused-paper helpers (Wave 2 #6). No I/O so getLearningOverview and the
 * unit tests share ONE definition of "which paper is effectively focused".
 */

/** A selectable paper in the learner's class, for the focus selector. */
export interface FocusOption {
  paperId: string;
  code: string;
  title: string;
}

export interface FocusOptions {
  options: FocusOption[];
  current: string | null;
}

/**
 * The EFFECTIVE focused paper: the learner's stored target_paper, but only when
 * it is one of the papers in their current class; otherwise null (= whole class).
 * Focus only scopes the view — it never widens access (RLS still gates content),
 * and switching it never touches another paper's progress.
 */
export function resolveFocusedPaper(
  targetPaper: string | null | undefined,
  paperIdsInClass: ReadonlySet<string>,
): string | null {
  if (targetPaper && paperIdsInClass.has(targetPaper)) return targetPaper;
  return null;
}
