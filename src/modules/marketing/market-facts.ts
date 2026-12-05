/**
 * @module modules/marketing/market-facts
 * Third-party facts the marketing copy is allowed to cite, in ONE place, each with
 * the date it was checked against the public source (BRAND_V3 §4: honest
 * anchoring, never misstate a competitor). Re-check against the source before
 * changing a number, and update `checkedOn` when you do. These are not our prices.
 */
export const MARKET_FACTS = {
  /** ISO date the figures below were last checked on the providers' own sites. */
  checkedOn: '2026-12-05',
  /** Human form of checkedOn for copy ("checked 5 Dec 2026"). */
  checkedLabel: '5 Dec 2026',
  pe101: {
    name: 'Power Engineering 101',
    /** Practice-exam subscription, per paper, per month (CAD). */
    practiceMonthlyPerPaperCad: 75,
  },
  freeBank: {
    name: 'Open Exam Prep',
    /** Roughly this many free questions per class. Always say "about". */
    questionsPerClassApprox: 100,
  },
} as const;

/** "checked 5 Dec 2026" — the suffix every competitor figure carries in copy. */
export const CHECKED_SUFFIX = `checked ${MARKET_FACTS.checkedLabel}`;
