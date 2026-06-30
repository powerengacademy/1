import type { ClassLevel } from '@/contracts';

/**
 * @module modules/auth/journey
 * The guided-journey state machine (CLAUDE.md §6 flow engine). ONE pure source
 * of truth for "where is this learner in onboarding", consumed by the post-signup
 * redirect, the /onboarding resume entry, and the (app) resume gate — so a learner
 * always lands on the right step and is never stranded on a dead end.
 *
 * Sequence: signup -> class selection -> diagnostic placement -> plan + paywall
 * -> curriculum. The plan step is a first-run screen reached on diagnostic
 * completion; once the diagnostic is done, RESUME sends the learner to the
 * curriculum (the plan + pricing stay reachable from the dashboard), so there is
 * no flag to persist and no way to get stuck.
 */
export type JourneyStep = 'signup' | 'class' | 'diagnostic' | 'plan' | 'curriculum';

export interface JourneyState {
  /** A signed-in session exists. */
  hasUser: boolean;
  /** profiles.target_class — null until the class-selection step is saved. */
  targetClass: ClassLevel | null;
  /** profiles.onboarded_at is set — the diagnostic step has been completed. */
  hasCompletedDiagnostic: boolean;
}

export const JOURNEY_ROUTE: Record<JourneyStep, string> = {
  signup: '/signup',
  class: '/onboarding/class',
  diagnostic: '/onboarding/diagnostic',
  plan: '/onboarding/plan',
  // Onboarding complete -> My Academy (the enrolled-classes home). Single-class
  // learners pass straight through to their class home, so this is transparent.
  curriculum: '/academy',
};

export interface JourneyResolution {
  step: JourneyStep;
  href: string;
  /** True once onboarding is finished and app routes should render normally. */
  onboardingComplete: boolean;
}

/** Resolve the learner's current resume step from their persisted state. */
export function resolveJourneyStep(state: JourneyState): JourneyResolution {
  const make = (step: JourneyStep): JourneyResolution => ({
    step,
    href: JOURNEY_ROUTE[step],
    onboardingComplete: step === 'curriculum',
  });
  if (!state.hasUser) return make('signup');
  if (!state.targetClass) return make('class');
  if (!state.hasCompletedDiagnostic) return make('diagnostic');
  return make('curriculum');
}
