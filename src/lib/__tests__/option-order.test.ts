import { describe, expect, it } from 'vitest';
import { optionDisplayOrder, displayPositionOf } from '../option-order';

describe('optionDisplayOrder', () => {
  it('returns a valid permutation of [0..n-1]', () => {
    for (const n of [2, 3, 4, 5, 6]) {
      const order = optionDisplayOrder(`seed-${n}`, n);
      expect(order.length).toBe(n);
      expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
    }
  });

  it('is deterministic for the same seed (SSR-safe: no hydration drift)', () => {
    expect(optionDisplayOrder('q123:attempt-9', 4)).toEqual(optionDisplayOrder('q123:attempt-9', 4));
  });

  it('varies across seeds (per-attempt variation when the seed changes)', () => {
    const a = optionDisplayOrder('q123:attempt-1', 4).join(',');
    const b = optionDisplayOrder('q123:attempt-2', 4).join(',');
    // Not a hard guarantee for a single pair, but across these two it differs.
    expect(a).not.toBe(b);
  });

  it('returns identity for n <= 1', () => {
    expect(optionDisplayOrder('x', 0)).toEqual([]);
    expect(optionDisplayOrder('x', 1)).toEqual([0]);
  });

  it('GRADING ROUND-TRIPS: selecting the displayed-correct maps back to the original answerIndex', () => {
    // For many questions, the correct option lives at original index `answerIndex`.
    // The runner finds its DISPLAY position, the learner clicks it, and the runner
    // stores the ORIGINAL index — which the server grades. Assert that round-trip.
    for (let qi = 0; qi < 200; qi++) {
      const n = 4;
      const answerIndex = qi % n;
      const order = optionDisplayOrder(`q-${qi}:attempt-A`, n);
      const displayPos = displayPositionOf(order, answerIndex);
      expect(displayPos).toBeGreaterThanOrEqual(0);
      // The original index sitting at that display position is the answer.
      expect(order[displayPos]).toBe(answerIndex);
    }
  });

  it('ATTEMPT NONCE: nonce 0 (the default) is byte-identical to the plain seed — SSR/hydration stable', () => {
    for (const seed of ['q-a', 'q-b', 'q-c']) {
      expect(optionDisplayOrder(seed, 4, 0)).toEqual(optionDisplayOrder(seed, 4));
    }
  });

  it('ATTEMPT NONCE: a retry (nonzero nonce) reshuffles — a re-test never replays the just-revealed order', () => {
    // Deterministic, so distinctness per (seed, nonce) pair is a stable fact,
    // not a probabilistic one. Across a handful of nonces the orders must vary.
    for (const seed of ['q-retry-1', 'q-retry-2', 'q-retry-3']) {
      const orders = new Set([0, 1, 2, 3].map((nonce) => optionDisplayOrder(seed, 4, nonce).join(',')));
      expect(orders.size).toBeGreaterThan(1);
      // Every nonce still yields a valid permutation.
      for (const nonce of [1, 2, 3]) {
        expect([...optionDisplayOrder(seed, 4, nonce)].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
      }
    }
  });

  it('ATTEMPT NONCE: deterministic per (seed, nonce) pair', () => {
    expect(optionDisplayOrder('q9', 5, 3)).toEqual(optionDisplayOrder('q9', 5, 3));
  });

  it('AGGREGATE DEBIAS: the correct option is ~uniform across display positions (no "always B")', () => {
    // Mimic the bank: correct option originally at index 1 ("B") 62% of the time.
    // After shuffling per question, the DISPLAYED position of the correct option
    // must be ~uniform, killing the "always guess B" exploit.
    const n = 4;
    const counts = [0, 0, 0, 0];
    const N = 4000;
    for (let qi = 0; qi < N; qi++) {
      const answerIndex = qi % 100 < 62 ? 1 : qi % n; // 62% at original index 1
      const order = optionDisplayOrder(`bank-q-${qi}`, n);
      counts[displayPositionOf(order, answerIndex)]!++;
    }
    // Each display position should hold roughly N/4 (=1000); allow a generous band.
    for (const c of counts) {
      expect(c).toBeGreaterThan(N / n - N * 0.06);
      expect(c).toBeLessThan(N / n + N * 0.06);
    }
  });
});
