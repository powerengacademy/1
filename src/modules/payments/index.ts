/**
 * @module modules/payments
 * Public surface of the payments / entitlement module (CLAUDE.md §5.13).
 *
 * This barrel re-exports ONLY the pure, client-safe pieces (pricing catalog,
 * access resolver, entitlement builder, webhook interpretation). Server-only
 * pieces that touch secrets or the DB (stripe.ts, checkout.ts, data.ts,
 * fulfillment.ts) are imported directly by their server consumers so a client
 * bundle can never pull in `server-only` code through this barrel.
 */
export * from './pricing';
export * from './access-resolver';
export * from './entitlements';
export * from './webhook-logic';
