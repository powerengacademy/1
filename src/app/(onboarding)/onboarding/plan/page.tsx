import { redirect } from 'next/navigation';

/**
 * Legacy journey step — the standalone plan/paywall page is retired. The live
 * funnel is the anonymous-first /onboarding flow, which carries the plan + pricing
 * inline (reveal → price). Anything still pointing here (e.g. the legacy diagnostic
 * redirect) folds back into /onboarding so there is one consistent 7-step model and
 * no reference to removed plans (the old page looked up the removed `all_access`
 * Career Pass and crashed at render).
 */
export default function PlanStepPage() {
  redirect('/onboarding');
}
