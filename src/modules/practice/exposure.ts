/**
 * @module modules/practice/exposure
 * "Cold Read" exposure model (docs/ANTI_GAMING_DIRECTION.md). PURE: everything here
 * is deterministic given its inputs (time and randomness are injected), so it runs
 * on the server or in tests without I/O.
 *
 * Three ideas:
 *  1. FRESHNESS — what this learner has already seen, and how long ago, decides
 *     what they see next. Never-seen first; a question seen in the last few days
 *     only comes back when nothing fresher is left.
 *  2. COLD READS — a correct answer only counts as full evidence of mastery when
 *     the question was never seen, or was last seen long enough ago that memory
 *     has faded.
 *  3. THE MOCK RESERVE — a stable, per-learner slice of each bank that practice
 *     never serves, so mocks are made of questions the learner has never seen.
 *     Each learner's slice differs, so across learners the whole bank is used.
 */

export const EXPOSURE_RULES = {
  /** Seen within this many days = "recent": served last, and only when nothing fresher remains. */
  RECENT_DAYS: 3,
  /** Seen at least this many days ago = "faded": counts as a cold read again. */
  FADED_DAYS: 30,
  /** Share of a bank held back from practice for this learner's mocks. */
  RESERVE_FRACTION: 0.2,
  /** Only hold a reserve back when the bank is big enough that practice won't feel thin. */
  MIN_BANK_FOR_RESERVE: 300,
  /** Mastery weight of a CORRECT answer on a question seen recently (not a cold read). */
  WARM_CORRECT_WEIGHT: 0.25,
} as const;

const DAY_MS = 86_400_000;

/** What one learner has done with one question. */
export interface ExposureEntry {
  /** Times answered (any surface). */
  seen: number;
  /** Most recent answer time, epoch ms. */
  lastSeenMs: number;
  /** Whether the most recent answer was correct (null when unknown, e.g. unanswered in a mock). */
  lastCorrect: boolean | null;
  /** Ever appeared in a submitted mock / timed exam. */
  inMock: boolean;
}

export type ExposureMap = ReadonlyMap<string, ExposureEntry>;

/** One raw sighting, from the attempts table or a submitted exam's answers. */
export interface Sighting {
  questionId: string;
  atMs: number;
  correct: boolean | null;
  mock: boolean;
}

/** Fold raw sightings into an ExposureMap (latest sighting wins for lastSeen/lastCorrect). */
export function buildExposureMap(sightings: Iterable<Sighting>): Map<string, ExposureEntry> {
  const map = new Map<string, ExposureEntry>();
  for (const s of sightings) {
    if (!s.questionId || !Number.isFinite(s.atMs)) continue;
    const prev = map.get(s.questionId);
    if (!prev) {
      map.set(s.questionId, { seen: 1, lastSeenMs: s.atMs, lastCorrect: s.correct, inMock: s.mock });
      continue;
    }
    const newer = s.atMs >= prev.lastSeenMs;
    map.set(s.questionId, {
      seen: prev.seen + 1,
      lastSeenMs: newer ? s.atMs : prev.lastSeenMs,
      lastCorrect: newer ? s.correct : prev.lastCorrect,
      inMock: prev.inMock || s.mock,
    });
  }
  return map;
}

/**
 * Freshness tier, lower = fresher:
 *  0 never seen · 1 faded (≥ FADED_DAYS) · 2 seen between RECENT and FADED · 3 recent (< RECENT_DAYS).
 */
export type FreshnessTier = 0 | 1 | 2 | 3;

export function freshnessTier(entry: ExposureEntry | undefined, nowMs: number): FreshnessTier {
  if (!entry) return 0;
  const ageDays = (nowMs - entry.lastSeenMs) / DAY_MS;
  if (ageDays >= EXPOSURE_RULES.FADED_DAYS) return 1;
  if (ageDays >= EXPOSURE_RULES.RECENT_DAYS) return 2;
  return 3;
}

/** A cold read: never seen, or seen long enough ago that it's a fair test again. */
export function isColdRead(entry: ExposureEntry | undefined, nowMs: number): boolean {
  return freshnessTier(entry, nowMs) <= 1;
}

/**
 * How much one answer should move mastery. A miss is always full evidence. A correct
 * answer on a question the learner saw recently may be memory, so it counts for less.
 */
export function masteryEvidenceWeight(
  entry: ExposureEntry | undefined,
  correct: boolean,
  nowMs: number,
): number {
  if (!correct) return 1;
  return isColdRead(entry, nowMs) ? 1 : EXPOSURE_RULES.WARM_CORRECT_WEIGHT;
}

// ---------------------------------------------------------------------------
// The per-learner mock reserve
// ---------------------------------------------------------------------------

/** FNV-1a 32-bit hash → [0, 1). Stable across server/client and deploys. */
export function unitHash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 4294967296;
}

/** Whether a question sits in this learner's mock reserve. Stable per (learner, question). */
export function inMockReserve(
  userId: string,
  questionId: string,
  fraction: number = EXPOSURE_RULES.RESERVE_FRACTION,
): boolean {
  return unitHash(`reserve:${userId}:${questionId}`) < fraction;
}

/** Whether a bank of this size is big enough to hold a reserve back from practice. */
export function reserveApplies(bankSize: number): boolean {
  return bankSize >= EXPOSURE_RULES.MIN_BANK_FOR_RESERVE;
}

// ---------------------------------------------------------------------------
// Selection helpers
// ---------------------------------------------------------------------------

export type Rng = () => number;

/**
 * A seeded RNG (mulberry32 over unitHash) — for picks that must agree between the
 * server render and hydration, e.g. a runner's first question seeded by a per-visit key.
 */
export function seededRng(seed: string): Rng {
  let a = Math.floor(unitHash(seed) * 4294967296) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates copy-shuffle with an injectable RNG. */
export function shuffleWith<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

/**
 * Order items by a priority (lower first), random within a priority. Stale items
 * (tier 2/3) of equal priority come back least-recently-seen first when an exposure
 * map is given, so the oldest memories are retested before yesterday's.
 */
export function orderByPriority<T extends { id: string }>(
  items: readonly T[],
  priority: (item: T) => number,
  rng: Rng = Math.random,
  exposure?: ExposureMap,
): T[] {
  const keyed = shuffleWith(items, rng).map((item, i) => ({
    item,
    p: priority(item),
    last: exposure?.get(item.id)?.lastSeenMs ?? -Infinity,
    i,
  }));
  keyed.sort((a, b) => a.p - b.p || a.last - b.last || a.i - b.i);
  return keyed.map((k) => k.item);
}

/**
 * The practice candidate set for one page load: drop this learner's mock reserve
 * (when the bank is big enough), then keep the freshest tiers that still give at
 * least `need` items. Returns freshest-first, random within a tier, so a fixed-size
 * draw from the front is fresh-first and different on every visit.
 */
export function practiceCandidates<T extends { id: string }>(
  questions: readonly T[],
  opts: { userId: string | null; exposure: ExposureMap; nowMs: number; need: number; rng?: Rng },
): T[] {
  const { userId, exposure, nowMs, need, rng = Math.random } = opts;
  let pool: readonly T[] = questions;
  if (userId && reserveApplies(questions.length)) {
    const outside = questions.filter((q) => !inMockReserve(userId, q.id));
    // Never let the reserve starve a scoped drill below a usable size.
    if (outside.length >= Math.min(need, questions.length)) pool = outside;
  }
  const ordered = orderByPriority(pool, (q) => freshnessTier(exposure.get(q.id), nowMs), rng, exposure);
  // Keep whole tiers until we have enough, so composition logic downstream still has
  // room to balance objectives within the freshest material.
  const out: T[] = [];
  let tierCut: number | null = null;
  for (const q of ordered) {
    const tier = freshnessTier(exposure.get(q.id), nowMs);
    if (tierCut !== null && tier > tierCut) break;
    out.push(q);
    if (out.length >= need && tierCut === null) tierCut = tier;
  }
  return out;
}

/**
 * Mock / timed-exam priority (lower = preferred):
 *  0 in this learner's reserve and never seen · 1 never seen · 2 faded, never in a mock ·
 *  3 seen in practice, never in a mock · 4 seen in an earlier mock, faded · 5 everything else.
 */
export function mockPriority(
  userId: string | null,
  questionId: string,
  exposure: ExposureMap,
  nowMs: number,
): number {
  const entry = exposure.get(questionId);
  const tier = freshnessTier(entry, nowMs);
  if (!entry) return userId && inMockReserve(userId, questionId) ? 0 : 1;
  if (!entry.inMock) return tier <= 1 ? 2 : 3;
  return tier <= 1 ? 4 : 5;
}

/** Count of never-seen questions in a bank, for "fresh questions left" copy. */
export function freshRemaining(questionIds: Iterable<string>, exposure: ExposureMap): number {
  let n = 0;
  for (const id of questionIds) if (!exposure.has(id)) n++;
  return n;
}
