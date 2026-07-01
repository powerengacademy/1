/**
 * The homepage fold's live question (CALIBRATED blueprint S1) — one real,
 * answerable SOPEEC-style item whose correct answer is CHECKABLE in our own
 * ungated steam tables at /tools (the "verification loop": don't trust us,
 * check it).
 *
 * Every value is cross-referenced against src/data/code-lookup-data.ts
 * (IAPWS-IF97 saturated-steam-by-pressure rows):
 *   500 kPa → 151.86 °C (correct; displayed 151.8 °C per IAPWS rounding)
 *   400 kPa → 143.63 °C (trap: read one row up)
 *   600 kPa → 158.85 °C (trap: gauge-vs-absolute — 500 kPa gauge ≈ 601.3 abs)
 *   200 kPa → 120.23 °C (trap: grabbed a far row / misread the column)
 *
 * ILLUSTRATIVE SAMPLE, needs_human_verification before being presented as
 * study material (CLAUDE.md §13) — same standing flag as funnel-questions.ts.
 * It is never written to the questions table.
 */

export interface HeroQuestion {
  header: string;
  stem: string;
  options: readonly string[];
  answerIndex: number;
  /** Per-option teaching — the product's signature move, one per distractor. */
  notes: readonly string[];
  /** Where the correct answer can be independently checked. */
  verifyHref: string;
  verifyLabel: string;
}

export const HERO_QUESTION: HeroQuestion = {
  header: 'QUESTION · 4TH CLASS · THERMODYNAMICS',
  stem: 'Dry saturated steam is measured at 500 kPa (absolute). What is its temperature?',
  options: ['143.6 °C', '151.8 °C', '158.8 °C', '120.2 °C'],
  answerIndex: 1,
  notes: [
    // A — 143.6 °C (the 400 kPa row)
    "That's the 400 kPa row. Reading one line off in a steam table is the quietest way to lose a mark — the exam gives you no partial credit for 'close'. Anchor your finger on the pressure column before you read across.",
    // B — correct
    'Correct — 151.8 °C. At 500 kPa absolute, saturated steam sits at 151.8 °C. Every answer key here is checkable the same way.',
    // C — 158.8 °C (gauge-vs-absolute trap)
    'You read 500 kPa as gauge pressure. Gauge + 101.3 = 601.3 kPa absolute — that table row gives 158.8 °C. SOPEEC steam tables are absolute. This exact misread fails real candidates.',
    // D — 120.2 °C (the 200 kPa row)
    "That's the 200 kPa row — a column-scan slip. Under exam pressure your eye jumps; the fix is mechanical, not mental: finger on the row, read across, say the pressure out loud once.",
  ],
  verifyHref: '/tools',
  verifyLabel: "Don't trust us. Check it in the free steam tables →",
} as const;
