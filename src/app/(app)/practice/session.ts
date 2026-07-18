/**
 * Practice session container — the PURE sizing/completion logic behind the
 * bounded practice set (UX loop-closure: practice was a bottomless loop, so a
 * plan step like "Drill · 12m" could literally never complete).
 *
 * Entry rules (mirrors how the rest of the app links into /practice today):
 *  - An explicit `?session=N` always opens a bounded PLAN set of N (clamped).
 *  - A scoped drill entry (`?topic=…` from the plan / coach / dashboard
 *    "drill this", or `?focus=weak` from the coach's Start Drill) opens a PLAN
 *    set of the default size — those links carry no session hint today and
 *    their sources (modules/learning/coach.ts, SessionPlanCard) are outside
 *    this route's ownership, so the default is derived here instead.
 *  - A standalone visit stays ENDLESS, but pauses at a lightweight
 *    "Set complete — keep going?" checkpoint every set (the review runner's
 *    set-checkpoint pattern, echoed).
 */

/** Default questions per set (~the plan's "Drill · 12m" step, one question/min). */
export const DEFAULT_SET_SIZE = 12;
/** Clamp bounds for a caller-supplied ?session=N (guards nonsense URLs). */
export const MIN_SET_SIZE = 4;
export const MAX_SET_SIZE = 50;

export type PracticeSessionMode = 'plan' | 'endless';

export interface PracticeSessionConfig {
  /**
   * 'plan'    — entered from a plan/coach/drill link: the first finished set
   *             shows a full completion screen ("Done" back to the plan).
   * 'endless' — a standalone visit: sets pause at a lightweight checkpoint.
   */
  mode: PracticeSessionMode;
  /** Questions per set (before clamping to the served pool). */
  setSize: number;
}

/** Clamp a requested set size into the sane URL range (truncates fractions). */
export function clampSetSize(n: number): number {
  return Math.min(MAX_SET_SIZE, Math.max(MIN_SET_SIZE, Math.trunc(n)));
}

/**
 * Resolve the session container for this page load.
 * `scopedEntry` is true when a drill scope actually applied (?topic matched a
 * servable objective, or ?focus=weak found weak spots) — an unknown scope
 * silently falls back to the whole pool and is treated as a standalone visit.
 */
export function resolveSessionConfig(input: {
  sessionParam?: string;
  scopedEntry?: boolean;
}): PracticeSessionConfig {
  const parsed =
    typeof input.sessionParam === 'string' ? Number.parseInt(input.sessionParam, 10) : Number.NaN;
  if (Number.isFinite(parsed) && parsed > 0) {
    return { mode: 'plan', setSize: clampSetSize(parsed) };
  }
  if (input.scopedEntry) return { mode: 'plan', setSize: DEFAULT_SET_SIZE };
  return { mode: 'endless', setSize: DEFAULT_SET_SIZE };
}

/**
 * The set size actually served: never larger than the pool (a thin objective
 * with 8 questions runs as an honest set of 8, not a set of 12 with repeats),
 * never below 1 (a degenerate pool must not divide by zero).
 */
export function effectiveSetSize(setSize: number, poolSize: number): number {
  if (poolSize <= 0) return Math.max(1, setSize);
  return Math.max(1, Math.min(setSize, poolSize));
}

export interface SetProgress {
  /** Answered within the current set (equals setSize exactly at a boundary). */
  inSet: number;
  /** True at the moment a set has just been fully answered (checkpoint due). */
  atBoundary: boolean;
  /** Fully answered sets so far. */
  setsCompleted: number;
}

/** Where `answeredTotal` graded answers land relative to sets of `setSize`. */
export function setProgress(answeredTotal: number, setSize: number): SetProgress {
  const size = Math.max(1, setSize);
  const raw = answeredTotal % size;
  const atBoundary = answeredTotal > 0 && raw === 0;
  return {
    inSet: atBoundary ? size : raw,
    atBoundary,
    setsCompleted: Math.floor(answeredTotal / size),
  };
}

/**
 * Net mastery movement across every topic touched this session (rounded), or
 * null when no graded answer has produced a mastery reading yet — the
 * completion screen only claims movement when the data is actually at hand.
 */
export function masteryMovement(
  startByTopic: Record<string, number>,
  currentByTopic: Record<string, number>,
): number | null {
  const touched = Object.keys(startByTopic);
  if (touched.length === 0) return null;
  let sum = 0;
  for (const topicId of touched) {
    const current = currentByTopic[topicId];
    if (typeof current === 'number') sum += current - (startByTopic[topicId] ?? 0);
  }
  return Math.round(sum);
}

export interface MasteryDrop {
  topicId: string;
  /** Rounded per-topic movement — always negative here (e.g. -8). */
  delta: number;
}

/**
 * The topics whose mastery moved DOWN this session, WORST FIRST. Backs the
 * completion card's re-teach reframe: a net negative movement is never served
 * as a bare "-24" instrument stat — it becomes a plain-language line linking
 * the worst-hit objective's lesson. Pure and non-mutating.
 */
export function masteryDrops(
  startByTopic: Record<string, number>,
  currentByTopic: Record<string, number>,
): MasteryDrop[] {
  const drops: MasteryDrop[] = [];
  for (const [topicId, start] of Object.entries(startByTopic)) {
    const current = currentByTopic[topicId];
    if (typeof current !== 'number') continue;
    const delta = Math.round(current - start);
    if (delta < 0) drops.push({ topicId, delta });
  }
  return drops.sort((a, b) => a.delta - b.delta);
}

// ---------------------------------------------------------------------------
// Exam → practice handoff ("Drill my weakest from this sitting")
//
// The exam verdict diagnoses per-objective and used to dead-end there. These
// helpers turn a sitting's breakdown into a multi-topic drill entry:
// the verdict picks the worst objectives (pickWorstObjectives), links to
// /practice?topics=a,b,c (drillTopicsHref), and the practice page validates
// that param server-side against its real servable objective ids
// (parseTopicsParam) before scoping the pool.
// ---------------------------------------------------------------------------

/** Most objectives one drill set can honestly rotate across (also the ?topics= cap). */
export const MAX_DRILL_TOPICS = 5;
/** Fewest objectives the verdict CTA targets when the sitting offers that many. */
export const MIN_DRILL_TOPICS = 3;
/** An objective with fewer sitting questions than this is noise, not a diagnosis. */
export const MIN_SITTING_QUESTIONS = 2;
/**
 * The mastery map's red band (≤65 = "needs work", mirroring the 65% SOPEEC pass
 * mark). Below this an objective/score counts as WEAK everywhere in this module.
 */
export const WEAK_MASTERY_SCORE = 65;

/** The slice of an exam's per-objective breakdown these helpers consume. */
export interface SittingObjective {
  topicId: string;
  title: string;
  /** Questions this objective had in the sitting. */
  total: number;
  correct: number;
  /** 0..1 mark on this objective in the sitting. */
  score: number;
}

/**
 * Pick the sitting's worst objectives for the drill CTA. Rules (audit spec):
 *  - objectives with fewer than MIN_SITTING_QUESTIONS questions are skipped
 *    (a 0/1 objective is noise, not a diagnosis);
 *  - below-65% objectives come first, worst mark leading;
 *  - take every below-65 objective up to MAX_DRILL_TOPICS; when fewer than
 *    MIN_DRILL_TOPICS sit below the line (or none do), top up with the lowest
 *    remaining marks anyway — a 96% sitting still has a weakest edge worth
 *    sharpening;
 *  - ties break toward the larger sample (more evidence), then topicId
 *    (deterministic).
 * Returns [] when nothing is eligible (the CTA simply doesn't render).
 */
export function pickWorstObjectives<T extends SittingObjective>(breakdown: readonly T[]): T[] {
  const eligible = breakdown
    .filter((b) => b.total >= MIN_SITTING_QUESTIONS)
    .slice()
    .sort(
      (a, b) =>
        a.score - b.score || b.total - a.total || (a.topicId < b.topicId ? -1 : 1),
    );
  if (eligible.length === 0) return [];
  const below = eligible.filter((b) => b.score < WEAK_MASTERY_SCORE / 100).length;
  const take = Math.min(
    eligible.length,
    Math.max(MIN_DRILL_TOPICS, Math.min(MAX_DRILL_TOPICS, below)),
  );
  return eligible.slice(0, take);
}

/** The /practice deep link for a multi-objective drill (comma-separated ?topics=). */
export function drillTopicsHref(topicIds: readonly string[]): string {
  return `/practice?topics=${topicIds.map((id) => encodeURIComponent(id)).join(',')}`;
}

/**
 * Server-side validation of a raw `?topics=` param: split on commas, keep only
 * ids that exist in `validTopicIds` (the page's real servable objective ids),
 * dedupe, cap at MAX_DRILL_TOPICS. Garbage in → [] out (the page treats an
 * empty result as an unscoped visit with its honest fallback callout).
 */
export function parseTopicsParam(
  raw: string | undefined,
  validTopicIds: ReadonlySet<string>,
): string[] {
  if (typeof raw !== 'string' || raw.length === 0) return [];
  const picked: string[] = [];
  for (const piece of raw.split(',')) {
    const id = piece.trim();
    if (!id || !validTopicIds.has(id) || picked.includes(id)) continue;
    picked.push(id);
    if (picked.length >= MAX_DRILL_TOPICS) break;
  }
  return picked;
}

// ---------------------------------------------------------------------------
// Path-aware composition (practice as a coach, not a database)
//
// "Touched" = the learner has a mastery row for the objective (a row is only
// ever written by a graded attempt, so row-present ⇔ attempts > 0). Touched
// splits into WEAK (score below the map's red band) and SOLID; an objective
// with no row is a COLD READ — deliberate probing, not malfunction.
// ---------------------------------------------------------------------------

export type TopicStanding = 'weak' | 'solid' | 'cold';

/** Where an objective stands for this learner (see banding note above). */
export function topicStanding(
  topicId: string,
  masteryByTopic: Record<string, number>,
): TopicStanding {
  const score = masteryByTopic[topicId];
  if (typeof score !== 'number') return 'cold';
  return score < WEAK_MASTERY_SCORE ? 'weak' : 'solid';
}

/** True when the learner has never attempted this objective (no mastery row). */
export function isColdRead(topicId: string, masteryByTopic: Record<string, number>): boolean {
  return topicStanding(topicId, masteryByTopic) === 'cold';
}

/**
 * The set-level frame: ONE honest mono line naming what the served questions
 * are made of, e.g. "This set: Thermodynamics ×8 · your weak spots ×3 · 1 cold
 * read". A bucket that is a single objective is named; a mixed bucket stays
 * plain ("covered ground" / "your weak spots"). The adaptive runner draws its
 * set FROM the served pool rather than pre-dealing it, so when the pool is
 * larger than one set the line says "draws from" — never claiming exact counts
 * it can't promise. Null for an empty pool.
 */
export function setFrameLine(
  questions: readonly { topicId: string }[],
  setSize: number,
  masteryByTopic: Record<string, number>,
  topicTitles: Record<string, string>,
): string | null {
  if (questions.length === 0) return null;
  const tally: Record<TopicStanding, Map<string, number>> = {
    weak: new Map(),
    solid: new Map(),
    cold: new Map(),
  };
  for (const q of questions) {
    const bucket = tally[topicStanding(q.topicId, masteryByTopic)];
    bucket.set(q.topicId, (bucket.get(q.topicId) ?? 0) + 1);
  }
  const countOf = (m: Map<string, number>) => [...m.values()].reduce((s, n) => s + n, 0);
  const soleTitle = (m: Map<string, number>) =>
    m.size === 1 ? topicTitles[[...m.keys()][0]!] : undefined;

  const parts: string[] = [];
  const solidN = countOf(tally.solid);
  if (solidN > 0) parts.push(`${soleTitle(tally.solid) ?? 'covered ground'} ×${solidN}`);
  const weakN = countOf(tally.weak);
  if (weakN > 0) {
    const title = soleTitle(tally.weak);
    parts.push(title ? `your weak ${title} ×${weakN}` : `your weak spots ×${weakN}`);
  }
  const coldN = countOf(tally.cold);
  if (coldN > 0) parts.push(coldN === 1 ? '1 cold read' : `${coldN} cold reads`);

  const prefix =
    questions.length <= Math.max(1, setSize) ? 'This set:' : 'This set draws from:';
  return `${prefix} ${parts.join(' · ')}`;
}

// ---------------------------------------------------------------------------
// Composition bias for UNSCOPED practice entries (~70% where the learner has
// been, ~30% everything else)
// ---------------------------------------------------------------------------

/** Share of an unscoped pool drawn from objectives the learner has touched. */
export const TOUCHED_POOL_SHARE = 0.7;
/** Within the touched share, the portion weighted toward weak-band objectives. */
export const WEAK_TOUCHED_SHARE = 2 / 3;

export interface BiasAllocation {
  weak: number;
  solid: number;
  cold: number;
}

/**
 * How many questions each standing bucket contributes to a pool of `max` —
 * PURE and fully deterministic given the available counts (the randomness of
 * WHICH members fill each slot stays in the existing shuffle, exactly like
 * boundedPracticePool). Targets TOUCHED_POOL_SHARE touched / the rest cold,
 * with the touched share weighted WEAK_TOUCHED_SHARE toward weak bands; any
 * bucket that can't fill its share spills the remainder to the others, so the
 * result always sums to min(max, available).
 */
export function allocateBiasedCounts(
  avail: { weak: number; solid: number; cold: number },
  max: number,
): BiasAllocation {
  const weakAvail = Math.max(0, avail.weak);
  const solidAvail = Math.max(0, avail.solid);
  const coldAvail = Math.max(0, avail.cold);
  const cap = Math.max(0, Math.trunc(max));
  if (weakAvail + solidAvail + coldAvail <= cap) {
    return { weak: weakAvail, solid: solidAvail, cold: coldAvail };
  }
  const touchedAvail = weakAvail + solidAvail;
  let touched = Math.round(cap * TOUCHED_POOL_SHARE);
  let cold = cap - touched;
  // Spill shortfalls across the 70/30 line (total > cap guarantees the other
  // side can absorb them, so the sum stays exactly cap).
  if (touchedAvail < touched) {
    cold += touched - touchedAvail;
    touched = touchedAvail;
  }
  if (coldAvail < cold) {
    touched += cold - coldAvail;
    cold = coldAvail;
  }
  // Split the touched share weak-first, spilling to solid availability.
  let weak = Math.min(weakAvail, Math.round(touched * WEAK_TOUCHED_SHARE));
  let solid = touched - weak;
  if (solidAvail < solid) {
    weak += solid - solidAvail;
    solid = solidAvail;
  }
  return { weak, solid, cold };
}

/** Fisher–Yates copy-shuffle (the same approach as modules/practice/sampling). */
function shuffleCopy<T>(items: readonly T[]): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

/**
 * The biased bounded pool for an UNSCOPED practice entry: partition the bank by
 * the learner's standing per objective, take each bucket's deterministic
 * allocation (allocateBiasedCounts), fill the slots with the existing shuffle.
 * A learner with no mastery rows degrades to a plain bounded sample (everything
 * is a cold read); a pool that already fits `max` is returned unchanged —
 * mirroring boundedPracticePool exactly.
 */
export function composeBiasedPool<T extends { topicId: string }>(
  questions: readonly T[],
  masteryByTopic: Record<string, number>,
  max: number,
): T[] {
  if (questions.length <= max) return [...questions];
  const buckets: Record<TopicStanding, T[]> = { weak: [], solid: [], cold: [] };
  for (const q of questions) buckets[topicStanding(q.topicId, masteryByTopic)].push(q);
  const alloc = allocateBiasedCounts(
    { weak: buckets.weak.length, solid: buckets.solid.length, cold: buckets.cold.length },
    max,
  );
  return shuffleCopy([
    ...shuffleCopy(buckets.weak).slice(0, alloc.weak),
    ...shuffleCopy(buckets.solid).slice(0, alloc.solid),
    ...shuffleCopy(buckets.cold).slice(0, alloc.cold),
  ]);
}
