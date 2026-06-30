import { describe, expect, it } from 'vitest';
import {
  assessAccount,
  deviceHash,
  INTEGRITY,
  type SessionRecord,
} from '../account-integrity-core';

const NOW = 1_700_000_000_000;
const s = (dh: string, country: string | null, ageMs = 0): SessionRecord => ({
  deviceHash: dh,
  country,
  lastSeenMs: NOW - ageMs,
});

describe('assessAccount', () => {
  it('flags nothing for a normal account (few devices, one country)', () => {
    const res = assessAccount([s('a', 'CA'), s('b', 'CA')], NOW);
    expect(res.flags).toHaveLength(0);
    expect(res.hold).toBe(false);
  });

  it('warns (no hold) when devices exceed the soft cap', () => {
    const sessions = Array.from({ length: INTEGRITY.softDeviceCap + 1 }, (_, i) =>
      s(`d${i}`, 'CA'),
    );
    const res = assessAccount(sessions, NOW);
    expect(res.hold).toBe(false);
    expect(res.flags).toHaveLength(1);
    expect(res.flags[0]).toMatchObject({ type: 'concurrent_devices', severity: 'warn' });
  });

  it('HOLDS when devices exceed the hard cap', () => {
    const sessions = Array.from({ length: INTEGRITY.hardDeviceCap + 1 }, (_, i) =>
      s(`d${i}`, 'CA'),
    );
    const res = assessAccount(sessions, NOW);
    expect(res.hold).toBe(true);
    expect(
      res.flags.some((f) => f.type === 'concurrent_devices' && f.severity === 'block'),
    ).toBe(true);
  });

  it('HOLDS when too many distinct countries appear', () => {
    const countries = ['CA', 'US', 'GB', 'IN', 'AU'].slice(0, INTEGRITY.maxCountries + 1);
    const res = assessAccount(
      countries.map((c, i) => s(`d${i}`, c)),
      NOW,
    );
    expect(res.hold).toBe(true);
    expect(res.flags.some((f) => f.type === 'many_locations' && f.severity === 'block')).toBe(
      true,
    );
  });

  it('ignores sessions older than the rolling window', () => {
    const old = INTEGRITY.windowHours * 3_600_000 + 1;
    const sessions = Array.from({ length: INTEGRITY.hardDeviceCap + 5 }, (_, i) =>
      s(`d${i}`, 'CA', old),
    );
    const res = assessAccount(sessions, NOW);
    expect(res.hold).toBe(false);
    expect(res.flags).toHaveLength(0);
  });

  it('dedupes by device hash and ignores null countries in the country count', () => {
    const res = assessAccount([s('a', 'CA'), s('a', 'CA'), s('b', null), s('c', null)], NOW);
    expect(res.hold).toBe(false);
    expect(res.flags).toHaveLength(0); // 3 distinct devices == soft cap, 1 country
  });
});

describe('deviceHash', () => {
  it('is stable, sha256 hex, and distinct per input', () => {
    const h = deviceHash('device-xyz');
    expect(h).toBe(deviceHash('device-xyz'));
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(deviceHash('other')).not.toBe(h);
  });
});
