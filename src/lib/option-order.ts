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
 * still removed in aggregate).
 */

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
 * displayed. Deterministic for a given (seed, n). n ≤ 1 returns identity.
 */
export function optionDisplayOrder(seed: string, n: number): number[] {
  const order = Array.from({ length: Math.max(0, n) }, (_, i) => i);
  if (n <= 1) return order;
  const rand = mulberry32(hashSeed(seed));
  // Fisher–Yates.
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }
  return order;
}

/** The display position (0-based) at which a given original index appears. */
export function displayPositionOf(order: number[], originalIndex: number): number {
  return order.indexOf(originalIndex);
}
