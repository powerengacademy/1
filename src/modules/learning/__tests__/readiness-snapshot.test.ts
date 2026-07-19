import { describe, expect, it, vi } from 'vitest';

// readiness-snapshot.ts imports the 'server-only' marker, which throws under jsdom.
vi.mock('server-only', () => ({}));

import {
  buildSnapshotUpsert,
  recordReadinessSnapshot,
  SNAPSHOT_CONFLICT_TARGET,
} from '../readiness-snapshot';

describe('buildSnapshotUpsert — once-per-day snapshot shape (C2e)', () => {
  it('produces the exact (user_id, day, score) row', () => {
    expect(buildSnapshotUpsert('u1', '2026-07-18', 42)).toEqual({
      user_id: 'u1',
      day: '2026-07-18',
      score: 42,
    });
  });

  it('rounds and clamps the score to a 0-100 integer (satisfies the column CHECK)', () => {
    expect(buildSnapshotUpsert('u1', '2026-07-18', 42.6).score).toBe(43);
    expect(buildSnapshotUpsert('u1', '2026-07-18', -5).score).toBe(0);
    expect(buildSnapshotUpsert('u1', '2026-07-18', 150).score).toBe(100);
  });

  it('pins the conflict target to the (user_id, day) primary key — the once-per-day guard', () => {
    expect(SNAPSHOT_CONFLICT_TARGET).toBe('user_id,day');
  });
});

describe('recordReadinessSnapshot — fire-and-forget upsert', () => {
  it('upserts with onConflict user_id,day exactly once', () => {
    const upsert = vi.fn().mockReturnValue({ then: () => undefined });
    const from = vi.fn().mockReturnValue({ upsert });
    const supabase = { from } as unknown as Parameters<typeof recordReadinessSnapshot>[0];

    recordReadinessSnapshot(supabase, 'u1', '2026-07-18', 42);

    expect(from).toHaveBeenCalledWith('readiness_snapshots');
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledWith(
      { user_id: 'u1', day: '2026-07-18', score: 42 },
      { onConflict: 'user_id,day' },
    );
  });

  it('never throws even when the client itself throws (best-effort, page still renders)', () => {
    const supabase = {
      from: () => {
        throw new Error('db down');
      },
    } as unknown as Parameters<typeof recordReadinessSnapshot>[0];

    expect(() => recordReadinessSnapshot(supabase, 'u1', '2026-07-18', 42)).not.toThrow();
  });

  it('swallows a rejected upsert promise without an unhandled rejection', async () => {
    // The builder returns a thenable that rejects; recordReadinessSnapshot must
    // attach its own rejection handler so nothing bubbles.
    const upsert = vi.fn().mockReturnValue(Promise.reject(new Error('write failed')));
    const supabase = {
      from: () => ({ upsert }),
    } as unknown as Parameters<typeof recordReadinessSnapshot>[0];

    expect(() => recordReadinessSnapshot(supabase, 'u1', '2026-07-18', 42)).not.toThrow();
    // Let the microtask queue drain; no unhandled rejection should surface.
    await Promise.resolve();
  });
});
