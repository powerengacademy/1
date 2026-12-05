import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireUser, getProfile } from '@/modules/auth';
import { loadEntitlementSet } from '@/modules/payments/data';
import { hasAnyAccess } from '@/modules/payments/access-resolver';
import { classHomeHref, getMyAcademy, resolveAcademyLanding } from '@/modules/academy';
import { AcademyHome } from '@/modules/academy/components/academy-home';

export const metadata: Metadata = { title: 'My Academy' };
// Per-user, RLS-scoped enrollment read — never statically cached.
export const dynamic = 'force-dynamic';

/**
 * My Academy — the enrolled-classes home and the post-login landing. Single-class
 * learners pass straight through to their class home (no extra click); learners
 * with two or more classes see the academy list to pick one. The learning space is
 * organized around enrolled class(es).
 */
export default async function AcademyPage() {
  await requireUser('/academy');
  const { classes } = await getMyAcademy();
  const landing = resolveAcademyLanding(classes, classHomeHref);

  // 'choose' = no paid ENROLLMENT. NEVER bounce to /onboarding (that caused an
  // /academy <-> /onboarding infinite loop and force-funnelled everyone).
  if (landing.kind === 'choose') {
    const profile = await getProfile();
    const set = await loadEntitlementSet();
    // A Practice subscriber's product is the question bank + simulator, NOT the guided
    // lesson path — send them to /practice (their home), not /learn (a wall of locked
    // lessons for them).
    // Question Bank subscribers live in the bank console, not the paper platform.
    if (set.tier === 'practice') redirect('/bank');
    // Finished the funnel (has a class) OR holds a guided-learning plan -> the class home.
    if (profile?.targetClass || hasAnyAccess(set)) redirect('/learn');
    // Just an account, no class, no plan: the platform doesn't know what they want yet —
    // show the pricing choice (Practice subscription, Start free, or a Pass).
    redirect('/pricing');
  }
  if (landing.kind === 'enter') redirect(landing.href);

  return <AcademyHome classes={classes} />;
}
