import { redirect } from 'next/navigation';

/**
 * Legacy journey route. The redesigned onboarding is ONE continuous flow hosted
 * at /onboarding (class selection happens in-flow), so this resume target now
 * forwards there. Kept as a route so JOURNEY_ROUTE.class and any bookmarked link
 * still resolve coherently instead of 404-ing.
 */
export default function ClassStepRedirect() {
  redirect('/onboarding');
}
