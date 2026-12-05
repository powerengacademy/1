/**
 * @module lib/option-order
 * Deterministic, seedable option-order shuffle (Stage-1 engine fix; Pass-1 systemic
 * S1 / audit S-shuffle). The seed bank stores the correct option at index 1 ("B")
 * ~62% of the time and every runner used to render options in stored order — so
 * "always guess B" scored ~62% and corrupted the readiness metric. This permutes
 * the DISPLAY order only.
 *
 * CONTRACT: the permutation is over ORIGINAL option indices. Callers render options
 * in `order` (display order), label them A/B/C… by DISPLAY position, but keep the
 * learner's selection, the stored `answer_index`, and all correctness/grading in
 * ORIGINAL-index space. Grading is therefore unchanged (server still compares the
 * stored original index) — only what the eye sees moves.
 *
 * Determinism: a given `seed` always yields the same order (stable within a render
 * / SSR-safe, so no hydration mismatch). Vary the seed to vary the order across
 * attempts — the timed exam seeds with its attempt id (per-attempt variation where
 * gameability matters most); formative surfaces seed by question id (stable, bias
 * still removed in aggregate). The guided lesson's mastery-check RETRY passes an
 * `attemptNonce` (its retry counter) so a re-test never replays the order the
 * learner just saw the answer revealed in — nonce 0 (the first attempt) is
 * byte-identical to the plain id-seeded order, so SSR/hydration stay stable.
 */

/**
 * Options that refer to other options or to their own position ("All of the above",
 * "Both a and b", "None of these") break if shuffled, so questions containing one keep
 * their authored order.
 */
const POSITION_DEPENDENT =
  /\b(all|none|both|neither|either)\s+(of\s+)?(the\s+)?(above|below|these|those|preceding|following)\b|\b(both|neither|either|only)\s+\(?[a-f]\)?\s*(and|or|&|nor)\s*\(?[a-f]\)?(?![a-z])|^\s*\(?[a-f]\)?\s*(and|&|or|,)\s*\(?[a-f]\)?\s*(,|and|only|$)/i;

export function hasPositionDependentOptions(options: readonly string[]): boolean {
  return options.some((o) => POSITION_DEPENDENT.test(o));
}

/** xfnv1a string hash → 32-bit seed. */
function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32 PRNG — small, fast, deterministic. */
function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Permutation of [0..n-1] (original option indices) in the order they should be
 * displayed. Deterministic for a given (seed, n, attemptNonce). n ≤ 1 returns
 * identity. `attemptNonce` reshuffles per ATTEMPT while staying deterministic:
 * 0 (the default, a first attempt) leaves the seed untouched — existing callers
 * and server/client renders agree byte-for-byte — and each nonzero nonce derives
 * a distinct but stable order for that (seed, nonce) pair.
 */
export function optionDisplayOrder(
  seed: string,
  n: number,
  attemptNonce = 0,
  options?: readonly string[],
): number[] {
  const order = Array.from({ length: Math.max(0, n) }, (_, i) => i);
  if (n <= 1) return order;
  // "All of the above" / "Both a and b" only make sense in authored order.
  if (options && hasPositionDependentOptions(options)) return order;
  const rand = mulberry32(hashSeed(attemptNonce === 0 ? seed : `${seed}::attempt-${attemptNonce}`));
  // Fisher–Yates.
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }
  return order;
}

/**
 * Display order for one SERVING of a question. `serveKey` changes per page load /
 * attempt (minted server-side and passed down as a prop, so SSR and hydration agree),
 * which means the same question shows its options in a different order every time it
 * comes back. Position-dependent questions keep their authored order.
 */
export function servingOptionOrder(
  question: { id: string; options: readonly string[] },
  serveKey: string,
  attemptNonce = 0,
): number[] {
  return optionDisplayOrder(
    `${question.id}:${serveKey}`,
    question.options.length,
    attemptNonce,
    question.options,
  );
}

/** The display position (0-based) at which a given original index appears. */
export function displayPositionOf(order: number[], originalIndex: number): number {
  return order.indexOf(originalIndex);
}
