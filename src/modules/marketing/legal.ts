/**
 * @module modules/marketing/legal
 * Legal/identity constants shared by the Terms and Privacy pages. These are the
 * few business-specific values a founder/lawyer must confirm before launch —
 * kept here so every legal surface stays in sync.
 *
 * FOUNDER TO CONFIRM before relying on these pages (none are guessable from code):
 *   - entityName    : the registered legal entity once incorporated (we operate
 *                     under the brand name until then).
 *   - jurisdiction  : the governing-law province (defaulted to Alberta, since the
 *                     product anchors on ABSA fees — confirm your province).
 *   - refundWindowDays + the policy wording in terms/page.tsx.
 *   - effectiveDate : bump whenever the terms materially change.
 *
 * These pages are good-faith drafts that cover the PIPEDA + Stripe + CASL bases;
 * have them reviewed by a lawyer before launch.
 */
export const LEGAL = {
  /** Registered legal entity. Until incorporation, the operating brand name. */
  entityName: 'Power Engineer Pro',
  brand: 'Power Engineer Pro',
  /** Governing-law jurisdiction. */
  jurisdiction: 'Alberta, Canada',
  governingProvince: 'Alberta',
  /** Contact addresses (create these inboxes before launch). */
  contactEmail: 'support@powerengineerpro.ca',
  privacyEmail: 'privacy@powerengineerpro.ca',
  /** Shown as "Last updated" on both pages. Kept in sync with TERMS_VERSION (2026-06-30). */
  effectiveDate: 'June 30, 2026',
  /** Satisfaction-refund window for one-time passes (calendar days). */
  refundWindowDays: 14,
} as const;
