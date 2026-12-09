import 'server-only';
/**
 * @module coach-app/access-server
 * Resolves a learner's {@link PaperAccess} for one paper from their plan (modules/payments).
 * A Paper or Class Pass, All-Access or a corporate seat opens the course and the bank;
 * an Exam Bank subscription for the paper opens the bank only.
 *
 * When the plan can't be read (an outage, not "no plan"), the result is 'unknown': the app
 * shows nothing as locked and the text route answers 503 so it retries. A read failure
 * never paywalls a learner who may have paid (modules/payments/data, failure contract).
 */
import { cache } from 'react';
import { getPublishedCourseByClass, listPapersForCourse } from '@/modules/catalog/data';
import { loadEntitlementState } from '@/modules/payments/data';
import { resolveAccess } from '@/modules/payments/access-resolver';
import { paperInfo } from '@/modules/papers';
import { FREE_ACCESS, FULL_ACCESS, type PaperAccess } from './access';

/** A development-only stand-in plan, to see the free and bank-only app locally. */
function devOverride(): PaperAccess | null {
  if (process.env.NODE_ENV !== 'development') return null;
  const v = process.env.PEA_DEV_ACCESS;
  return v === 'free' ? FREE_ACCESS : v === 'bank' ? { course: false, bank: true } : v === 'full' ? FULL_ACCESS : null;
}

export const loadPaperAccess = cache(async (paperId: string): Promise<PaperAccess | 'unknown'> => {
  const dev = devOverride();
  if (dev) return dev;
  const info = paperInfo(paperId);
  if (!info) return FREE_ACCESS;
  const [state, course] = await Promise.all([loadEntitlementState(), getPublishedCourseByClass(info.classLevel)]);
  if (state.status === 'unknown') return 'unknown';
  // Plans that cover everything don't need the catalog row.
  if (state.set.allAccess && (state.set.tier === 'all_access' || state.set.tier === 'corporate')) return FULL_ACCESS;
  if (!course) return FREE_ACCESS;
  const paper = (await listPapersForCourse(course.id)).find((p) => p.code === info.code);
  if (!paper) return FREE_ACCESS;
  const lessons = resolveAccess(state.set, course.id, paper.id, { excludePractice: true }).hasAccess;
  const bank = lessons || resolveAccess(state.set, course.id, paper.id).hasAccess;
  return { course: lessons, bank };
});
