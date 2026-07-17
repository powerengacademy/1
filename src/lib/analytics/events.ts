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
  'funnel_plan_selected', // chose free vs paid on the price step (intent, pre-account)
  'funnel_email_captured', // left an email at the reveal (pre-account lead)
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

/**
 * SERVER-AUTHORITATIVE events (audit P1 + the engagement-forgery follow-up).
 * These represent facts only trusted server code can know — revenue
 * (checkout_*), identity (signup/signin), the metered tutor, server-derived
 * readiness, the north-star outcome, AND the core engagement facts the server
 * already persists as rows (practice answers, lesson mastery-gate passes, exam
 * submissions). They are emitted ONLY from server code via captureServerEvent
 * (Stripe webhook, checkout route, auth/growth actions, tutor route, the
 * practice persistence actions, persistExamSubmission) and must NEVER be
 * accepted from the public /api/analytics bridge — otherwise anyone could POST
 * {event:'checkout_succeeded'} (or script lesson_completed / mastery_passed /
 * exam_submitted / practice_answered) and forge the founder's revenue,
 * activation, and retention math.
 *
 * Everything NOT in this set is client-emittable telemetry the server has no
 * row for (funnel_*, lesson_started, exam_started, review_completed,
 * session_return). The events test asserts these two groups exhaustively
 * partition ANALYTICS_EVENTS, so a newly-added event must be consciously
 * classified rather than silently trusted.
 */
export const SERVER_AUTHORITATIVE_EVENTS = [
  'signup_completed',
  'signin_completed',
  'checkout_started',
  'checkout_succeeded',
  'checkout_cancelled',
  'lesson_completed',
  'mastery_passed',
  'practice_answered',
  'exam_submitted',
  'tutor_message_sent',
  'tutor_cap_reached',
  'readiness_changed',
  'exam_ready_reached',
  'pass_reported',
] as const;

const SERVER_AUTHORITATIVE_SET: ReadonlySet<string> = new Set(SERVER_AUTHORITATIVE_EVENTS);

/** True for events that only trusted server code may emit (reject from the client bridge). */
export function isServerAuthoritativeEvent(value: unknown): boolean {
  return typeof value === 'string' && SERVER_AUTHORITATIVE_SET.has(value);
}
