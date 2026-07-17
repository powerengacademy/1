import 'server-only';
import { NextResponse } from 'next/server';
import type { AccessCheck } from '@/contracts';
import { coveredPapers, hasAnyAccess, resolveAccess } from './access-resolver';
import { loadEntitlementSet, loadEntitlementState } from './data';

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

// ---- Gate variants (audit: entitlement unknown-state) -----------------------
// A 402/paywall decision must distinguish "genuinely free" from "the entitlement
// read FAILED". The tolerant loaders above degrade 'unknown' to free — fine for
// display, but a route gate using them would 402 a paying learner mid-exam on a
// transient blip. These variants surface 'unknown' so routes can 503-and-retry
// (entitlementsUnavailableResponse) instead.

/** {@link loadAnyAccess} for GATES: 'unknown' = the read failed — never treat as free. */
export async function loadAnyAccessGate(): Promise<boolean | 'unknown'> {
  const state = await loadEntitlementState();
  return state.status === 'ok' ? hasAnyAccess(state.set) : 'unknown';
}

/** {@link loadAccessForPaper} for GATES — see loadAnyAccessGate. */
export async function loadPaperAccessGate(
  courseId: string,
  paperId: string,
): Promise<AccessCheck | 'unknown'> {
  const state = await loadEntitlementState();
  return state.status === 'ok' ? resolveAccess(state.set, courseId, paperId) : 'unknown';
}

/** {@link loadLessonAccess} for GATES — see loadAnyAccessGate. */
export async function loadLessonAccessGate(
  courseId: string,
  paperId?: string | null,
): Promise<AccessCheck | 'unknown'> {
  const state = await loadEntitlementState();
  return state.status === 'ok'
    ? resolveAccess(state.set, courseId, paperId, { excludePractice: true })
    : 'unknown';
}

/**
 * The route-layer response when entitlements are 'unknown': 503 + retry
 * guidance (the failure was already reported at the read). Deliberately NOT
 * 402 — a read outage must never paywall a possibly-paying learner.
 */
export function entitlementsUnavailableResponse(): NextResponse {
  return NextResponse.json(
    {
      error: 'entitlements_unavailable',
      message:
        'We could not confirm your plan just now — nothing was lost. Please retry in a moment.',
    },
    { status: 503, headers: { 'Retry-After': '5' } },
  );
}
