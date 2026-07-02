import 'server-only';
import type { AccessCheck } from '@/contracts';
import { coveredPapers, hasAnyAccess, resolveAccess } from './access-resolver';
import { loadEntitlementSet } from './data';

/**
 * @module modules/payments/access (server)
 * The server-side paywall boundary: loads the current user's EntitlementSet
 * (RLS-scoped) and answers access questions via the pure resolver. Used by the
 * paid surfaces (exam simulator, mock exams) and their API routes so a free
 * account never receives paid content. Chapter exams stay free (formative,
 * in-flow); mocks + the exam simulator are the paid summative instruments.
 */

/** Does the user hold ANY active paid entitlement? (gates the generic exam sim) */
export async function loadAnyAccess(): Promise<boolean> {
  return hasAnyAccess(await loadEntitlementSet());
}

/** Access to a specific course — any paper (gates the generic course surfaces). */
export async function loadAccessForCourse(courseId: string): Promise<AccessCheck> {
  return resolveAccess(await loadEntitlementSet(), courseId);
}

/**
 * Access to GUIDED LESSONS for a course/paper. Unlike {@link loadAccessForCourse},
 * this EXCLUDES the Practice tier — practice covers the question bank + simulator but
 * not the teaching (mirrors the RLS `has_topic_access` predicate). Free-preview
 * objectives are allowed separately at the page (a free taste). A learner without a
 * covering Paper/Class Pass or an all-access subscription gets hasAccess:false.
 */
export async function loadLessonAccess(
  courseId: string,
  paperId?: string | null,
): Promise<AccessCheck> {
  return resolveAccess(await loadEntitlementSet(), courseId, paperId, { excludePractice: true });
}

/**
 * Access to a specific PAPER within a course (gates per-paper mocks). A Paper
 * Pass for a different paper, or a lapsed pass, returns hasAccess:false. A
 * whole-class Class Pass or an all-access subscription covers every paper.
 */
export async function loadAccessForPaper(
  courseId: string,
  paperId: string,
): Promise<AccessCheck> {
  return resolveAccess(await loadEntitlementSet(), courseId, paperId);
}

/**
 * Which of a course's papers the current user's plan covers: 'all' for
 * class-wide access, otherwise the owned subset (possibly empty). Surfaces
 * that list per-paper content (exam picker, practice bank, tutor targeting,
 * the learn path) gate through this — a Paper Pass shows only its paper.
 */
export async function loadCoveredPaperIds(
  courseId: string,
  paperIds: string[],
): Promise<'all' | Set<string>> {
  return coveredPapers(await loadEntitlementSet(), courseId, paperIds);
}
