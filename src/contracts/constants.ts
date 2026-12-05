/**
 * Cross-module domain constants — the single source of truth for shared magic
 * numbers and identifiers. Import from '@/contracts'. Must stay dependency-free
 * (only sibling contract types).
 */
import type { ClassLevel } from './enums';

/** SOPEEC pass mark — 65% (CLAUDE.md §5.5, §12). Used by the exam simulator + analytics. */
export const PASS_MARK = 0.65;

/**
 * Anti-scraping serving bounds — the MAX number of questions handed to the
 * client in a single page load. The server may hold the full RLS-gated set to
 * assemble from, but a learner never receives the whole bank at once, so one
 * paid account cannot exfiltrate the question IP in one request (§13).
 */
export const SERVE_LIMITS = {
  /** Assembled exam size (SOPEEC standard ~100), capped at what's available. */
  EXAM_DEFAULT: 100,
  /** Max questions sent to the adaptive practice runner per page load. */
  PRACTICE_POOL: 60,
} as const;

/**
 * Access-lifecycle bounds for the one-time passes (founder-confirmed 2026-06-28).
 * A pass grants a bounded window — not literally forever — so one payment can't
 * become indefinite access or a quiet shared login. Default 6 months, extended to
 * cover the learner's exam (exam date + grace), never below the 6-month floor,
 * never beyond the 9-month hard cap. On a failed result we reopen a fresh window
 * free ("we never charge you to fail"). See [[access-guarantee-model]].
 */
export const ACCESS = {
  windowMonths: 6,
  examGraceDays: 30,
  hardCapMonths: 9,
} as const;

/** Ordered class ladder: 5th -> 1st, then specialty tickets (CLAUDE.md §5.8). */
export const CLASS_LEVELS = [
  '5th',
  '4th',
  '3rd',
  '2nd',
  '1st',
  'refrigeration',
  'compressor',
  'special_boiler',
] as const;

/**
 * SOPEEC exam PAPERS within a class. Engineers think in papers, not classes
 * ("I'm writing my 3A1 in March"), so the funnel, pricing, and navigation are
 * paper-first. This is the canonical paper dimension. Paper subjects below are
 * public SOPEEC paper scopes; authed surfaces should prefer the DB `papers.title`
 * where it is available rather than these static labels.
 */
export const PAPER_CODES = ['4A', '4B', '3A1', '3A2', '3B1', '3B2'] as const;
export type PaperCode = (typeof PAPER_CODES)[number];

export interface PaperMeta {
  code: PaperCode;
  classLevel: ClassLevel;
  /** Short subject line (the SOPEEC paper's scope). */
  subject: string;
}

export const PAPER_META: Record<PaperCode, PaperMeta> = {
  '4A': { code: '4A', classLevel: '4th', subject: 'Applied Mechanics, Electrical & Boilers' },
  '4B': { code: '4B', classLevel: '4th', subject: 'Boiler Operations, Refrigeration & HVAC' },
  '3A1': { code: '3A1', classLevel: '3rd', subject: 'Mechanics & Thermodynamics' },
  '3A2': { code: '3A2', classLevel: '3rd', subject: 'Codes, Fuels, Piping & Electrical' },
  '3B1': { code: '3B1', classLevel: '3rd', subject: 'Boilers & Pressure Vessels' },
  '3B2': { code: '3B2', classLevel: '3rd', subject: 'Prime Movers, Compressors & Refrigeration' },
};

/** The class a paper belongs to — drives per-paper pricing. */
export const PAPER_TO_CLASS: Record<PaperCode, ClassLevel> = {
  '4A': '4th',
  '4B': '4th',
  '3A1': '3rd',
  '3A2': '3rd',
  '3B1': '3rd',
  '3B2': '3rd',
};

/** Papers grouped by class in exam order — for the paper-first funnel + nav. */
export const PAPERS_BY_CLASS: Partial<Record<ClassLevel, readonly PaperCode[]>> = {
  '4th': ['4A', '4B'],
  '3rd': ['3A1', '3A2', '3B1', '3B2'],
};

/**
 * Mastery is a 0-100 score. ONE set of decision lines everywhere (audit C3c):
 *   weak  < 65  (the SOPEEC PASS_MARK line — a readiness "hole")
 *   solid >= 80 (advance / mastered)
 * MID is the amber↔green gauge transition — it MUST be the same 65 line the
 * bands (modules/learning/bands READINESS_TARGET) and the course-map %-colours
 * (MasteryPct: <=65 red, 65-80 amber, >=80 green) draw, so a 55% topic reads
 * amber on the mini-gauge AND red on the map is impossible. (Was 45 — that made
 * a below-pass topic show a "mid/amber" tone the map painted red.)
 */
export const MASTERY_MIN = 0;
export const MASTERY_MAX = 100;
export const MASTERY_THRESHOLD = { GOOD: 80, MID: 65 } as const;

/** Average topic mastery at/above this means "exam ready" (§6 flow engine). */
export const EXAM_READY_MASTERY = 80;

/**
 * The ONE "weak" line (audit C3c): a topic below this is a readiness "hole" and
 * is drilled first when an exam looms (§6). Standardized on the SOPEEC pass mark
 * (PASS_MARK * 100 = 65), so it agrees with the bands (READINESS_TARGET) and the
 * course-map %-colours. This replaces the old WEAK_TOPIC_MASTERY=50, which called
 * a 55% topic "not weak" while the map painted it red.
 */
export const WEAK_MASTERY = PASS_MARK * 100;

/**
 * Embedding vector dimension for pgvector kb_chunks.embedding. MUST match the
 * configured EMBEDDING_MODEL. Changing it requires a DB migration (pgvector
 * columns are fixed-dimension). 1536 = a common default; confirm in Phase 3.
 */
export const EMBEDDING_DIM = 1536;

/** SM-2 spaced-repetition defaults (§5.6). */
export const SM2 = {
  MIN_EASE: 1.3,
  DEFAULT_EASE: 2.5,
  FIRST_INTERVAL_DAYS: 1,
  SECOND_INTERVAL_DAYS: 6,
  PASS_GRADE: 3,
} as const;

/**
 * Stripe price lookup keys (actual IDs live in env; see .env.example). The
 * founder creates Stripe Prices whose `lookup_key` matches these values; the
 * code resolves the live price by lookup_key at checkout time (see
 * docs/STRIPE_SETUP.md + scripts/stripe/setup-bank-prices.mjs).
 *
 * Pricing model (2026-12, docs/BUSINESS_PLAN.md): the FRONT DOOR is the Question
 * Bank (the `practice` tier), sold monthly or per 3-month "exam season". The
 * guided course (the Academy: Paper Pass / Class Pass) is the upsell. All-Access
 * is grandfathered for existing subscribers and no longer sold.
 */
export const PRICE_KEYS = {
  /** Question Bank — monthly, one paper at a time, switch papers free. */
  PRACTICE_MONTHLY: 'practice_monthly',
  /** Question Bank — "Exam Season": billed every 3 months, same access as monthly. */
  PRACTICE_QUARTERLY: 'practice_quarterly',
  /** Academy Paper Pass — one-time, a single paper. Priced by class tier. */
  PAPER_PASS_4TH: 'paper_pass_4th',
  PAPER_PASS_3RD: 'paper_pass_3rd',
  /** Academy Class Pass — one-time, the whole class. Priced per class. */
  CLASS_PASS_4TH: 'class_pass_4th',
  CLASS_PASS_3RD: 'class_pass_3rd',
  CORPORATE_SEAT: 'corporate_seat',
  /** GRANDFATHERED: All-Access ($109/mo). Existing subscribers only; not sold. */
  ALL_ACCESS_MONTHLY: 'all_access_monthly',
  /** RETIRED: the old $49 paper switch. Switching is now free (switchPracticePaper);
   *  the key stays so historical webhook events still map to a no-op tier. */
  PRACTICE_PAPER_SWITCH: 'practice_paper_switch',
} as const;

/**
 * Published list prices (CAD), display + checkout amount assertion (§2, §5.13).
 * Stripe is the source of truth for the charge; checkout REFUSES to charge if the
 * live Stripe price differs from these numbers.
 */
export const PRICES_CAD = {
  /** Question Bank, monthly — one paper at a time, cancel anytime. */
  PRACTICE_MONTHLY: 39,
  /** Question Bank, Exam Season — billed every 3 months (vs $117 monthly). */
  PRACTICE_QUARTERLY: 99,
  /** Months covered by one Exam Season charge. */
  PRACTICE_QUARTERLY_MONTHS: 3,
  /** Switching the bank to a different paper is free (was $49). */
  PRACTICE_PAPER_SWITCH: 0,
  /** GRANDFATHERED All-Access monthly — existing subscribers only. */
  ALL_ACCESS_MONTHLY: 109,
  /**
   * Academy Paper Pass — one-time, a single paper, guided lessons + tutor + the
   * bank, until you pass. Priced by the class the paper belongs to.
   */
  PAPER_PASS: {
    '5th': 349,
    '4th': 399,
    '3rd': 449,
    '2nd': 549,
    '1st': 649,
  },
  /** Academy Class Pass — one-time, the whole class. (5th = one paper.) */
  LEVEL_PASS: {
    '5th': 349,
    '4th': 699,
    '3rd': 1499,
    '2nd': 1899,
    '1st': 2199,
  },
} as const;

/**
 * Question Bank → Academy upgrade credit: everything the learner paid for the bank
 * in the last WINDOW_DAYS comes off their first Academy purchase, capped at CAP_CAD.
 * The bank subscription the Academy covers is set to cancel at period end, so
 * nobody is ever billed for both.
 */
export const BANK_UPGRADE_CREDIT = {
  WINDOW_DAYS: 90,
  CAP_CAD: 117,
} as const;

/**
 * Per-tier tutor fair-use caps (daily message ceilings), enforced server-side
 * (§4.3, §13). The Practice Exam Subscription does NOT include the tutor, so its cap is 0.
 * FREE never reaches the cap at all — the tutor API route gates on lesson access first
 * (free = first lesson only; the tutor is a paid guided-learning surface). Paper/Class
 * Pass = level_pass. The `free` cap below is the fail-closed fallback for unknown tiers.
 */
export const TUTOR_FAIR_USE = {
  free: { dailyMessages: 10 },
  practice: { dailyMessages: 0 },
  level_pass: { dailyMessages: 60 },
  all_access: { dailyMessages: 400 },
  corporate: { dailyMessages: 600 },
} as const;

/**
 * Headline content facts — the SINGLE source of truth for the counts quoted in
 * marketing copy, SEO metadata, and the funnel. Never hardcode these in copy;
 * import from here so every surface agrees.
 *
 * Reconciliation: the marketing question number is the live count of served
 * (published + human_verified) question rows. Verified against production
 * 2026-07-17 after the July 4 bank swap — 5,647 rows (the prior 3,487 predated
 * the swap and undersold the bank by 38%). After any content promotion, run
 * `node scripts/content-coverage-report.mjs`; it fails loudly when this
 * constant drifts from the live count.
 */
export const CONTENT_FACTS = {
  /** Served, human-verified question rows — the marketing question count. */
  questionCount: 5647,
  /** Published guided lessons across the live classes (4th + 3rd). */
  lessonCount: 227,
  /** Wrong answer keys remaining after the independent audit. */
  wrongAnswerKeys: 0,
  /** Questions in a full SOPEEC-weighted mock exam. */
  examSimQuestions: 100,
} as const;

/** Format a content-fact count for display copy (en-CA thousands separators). */
export function formatCount(n: number): string {
  return n.toLocaleString('en-CA');
}

/** Brand identity (CLAUDE.md §2). */
export const SITE = {
  name: 'Power Eng Academy',
  domain: 'powerengacademy.com',
  url: 'https://powerengacademy.com',
  tagline: "Canada's power-engineering academy",
  notAffiliatedDisclaimer:
    'Power Eng Academy is independent and not affiliated with SOPEEC or any provincial authority.',
} as const;

/** The current Terms of Service version a user agrees to at checkout (clickwrap). Bump this
 *  whenever the Terms change so the recorded consent reflects exactly what was agreed. */
export const TERMS_VERSION = '2026-06-30';
