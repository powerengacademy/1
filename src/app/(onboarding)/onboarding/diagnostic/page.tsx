import { redirect } from 'next/navigation';

/**
 * Legacy journey route. The redesigned onboarding runs the diagnostic in-flow at
 * /onboarding, so this resume target forwards there. Kept as a route so
 * JOURNEY_ROUTE.diagnostic and bookmarked links still resolve coherently.
 */
export default function DiagnosticStepRedirect() {
  redirect('/onboarding');
}
