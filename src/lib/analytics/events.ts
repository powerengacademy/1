/**
 * @module lib/analytics/events
 * The canonical analytics event taxonomy — the single source of truth for every
 * product/funnel/learning event name. Both the client tracker and the server
 * capture validate against this list so the founder dashboard reads a clean,
 * known vocabulary (no typo'd or rogue event names polluting conversion math).
 *
 * Dependency-free so it is safe to import from client, server, and contracts.
 */

export const ANALYTICS_EVENTS = [
  // ---- Acquisition funnel (mostly pre-auth; attributed by anon_id) ----
  'funnel_started', // landed in the onboarding funnel
  'funnel_paper_selected', // picked a paper (4A/3A1/...)
  'funnel_hook_answered', // answered the intrigue hook question
  'funnel_diagnostic_completed', // finished the placement diagnostic
  'funnel_path_revealed', // saw their study path (no readiness number shown here)
  'funnel_pace_set', // committed to a study pace
  'funnel_price_viewed', // reached the price step
  'funnel_account_created', // created an account at the end of the funnel

  // ---- Auth ----
  'signup_completed',
  'signin_completed',

  // ---- Commerce (the revenue funnel) ----
  'checkout_started', // hit Stripe checkout (carries priceKey)
  'checkout_succeeded', // webhook-confirmed purchase
  'checkout_cancelled', // returned from Stripe without buying

  // ---- Learning (activation + engagement → the pass-rate flywheel) ----
  'lesson_started',
  'lesson_completed',
  'mastery_passed', // an objective crossed the mastery gate
  'practice_answered',
  'exam_started',
  'exam_submitted',
  'review_completed',
  'readiness_changed', // the readiness number moved
  'exam_ready_reached', // the honest exam-ready gate fired

  // ---- Tutor ----
  'tutor_message_sent',
  'tutor_cap_reached',

  // ---- Retention ----
  'session_return', // a returning learner opened the app after >1 day

  // ---- Outcomes (the north star) ----
  'pass_reported', // a learner self-reported a real exam result
] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

const EVENT_SET: ReadonlySet<string> = new Set(ANALYTICS_EVENTS);

/** Type guard: is this string a known analytics event? Rejects rogue names. */
export function isAnalyticsEvent(value: unknown): value is AnalyticsEvent {
  return typeof value === 'string' && EVENT_SET.has(value);
}
