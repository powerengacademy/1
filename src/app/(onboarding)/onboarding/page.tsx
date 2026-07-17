import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getProfile, isOnboarded } from '@/modules/auth';
import { isPersona, type Persona } from '@/modules/onboarding';
import { OnboardingFlow } from '@/modules/onboarding/components/onboarding-flow';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';
import { PRICING_PLANS } from '@/modules/payments/pricing';

export const metadata: Metadata = {
  title: 'Your path to your ticket',
  robots: { index: false, follow: true },
};

/**
 * The redesigned onboarding journey — ANONYMOUS-FIRST. The whole arc (welcome →
 * persona → class+date → calibrate → analyzing → reveal) runs with NO account;
 * answers are held in CLIENT state and the reveal is computed CLIENT-SIDE from the
 * diagnostic. The account is created at the END (right after the reveal, at peak
 * investment) by createAccountFromFunnel.
 *
 * This route is PUBLIC (removed from middleware's PROTECTED_PREFIXES). The only
 * server work here is: forward an already-onboarded returning learner straight to
 * the app, and (for an authed-not-onboarded learner who revisits) seed their saved
 * funnel answers so they don't re-enter everything. Anonymous visitors get a clean,
 * empty funnel.
 */
export default async function OnboardingPage() {
  // No requireUser — anonymous visitors may walk the entire funnel. getProfile
  // returns null when anonymous (no session), so this never gates entry.
  const profile = await getProfile();

  // A returning, fully-onboarded learner who lands here goes straight to the app.
  if (profile && isOnboarded(profile)) redirect('/learn');

  // Paper Pass is the primary hero; Class Pass is the all-papers option.
  // Career Pass (all_access) was removed; corporate is B2B only.
  const consumerPlans = PRICING_PLANS.filter((p) =>
    ['free', 'paper_pass', 'class_pass'].includes(p.id),
  );

  return (
    <OnboardingFlow
      initial={{
        firstName: profile?.firstName ?? '',
        persona: isPersona(profile?.persona) ? (profile!.persona as Persona) : null,
        targetClass: profile?.targetClass ?? null,
        targetDate: profile?.examDate ?? '',
      }}
      today={todayInTimeZone(resolveUserTimeZone(profile?.timezone))}
      plans={consumerPlans}
    />
  );
}
