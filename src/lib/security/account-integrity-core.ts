import { createHash } from 'node:crypto';

/**
 * @module lib/security/account-integrity-core
 * The PURE, testable core of account-integrity (no I/O, no `server-only`, no
 * next/headers) so the detection logic can be unit-tested. The server module
 * (./account-integrity) re-exports these alongside its DB/cookie I/O.
 */

/** Conservative, founder-tunable thresholds. */
export const INTEGRITY = {
  windowHours: 72,
  /** > this many distinct devices in the window → warn (logged, no pause). */
  softDeviceCap: 3,
  /** > this many distinct devices in the window → HOLD (pause). */
  hardDeviceCap: 6,
  /** > this many distinct countries in the window → HOLD (can't study from that many). */
  maxCountries: 3,
  /**
   * After a learner self-clears a hold ("this was me"), don't re-HOLD for this
   * many hours (warns still log). Without this, the same still-recent sessions
   * re-trip the hold on the very next login — stranding a real multi-device or
   * travelling customer on every sign-in. (Repeat abuse is meant to escalate to
   * admin review — a future increment; this only stops the false-positive loop.)
   */
  selfClearCooldownHours: 72,
} as const;

export interface SessionRecord {
  deviceHash: string;
  country: string | null;
  lastSeenMs: number;
}

export interface FlagDraft {
  type: 'concurrent_devices' | 'many_locations';
  severity: 'info' | 'warn' | 'block';
  /** Numeric evidence (counts) — kept JSON-serializable for the jsonb column. */
  detail: Record<string, number>;
}

/**
 * Decide which integrity flags a set of recent sessions warrants, and whether
 * the account should be held. Pure — no I/O.
 */
export function assessAccount(
  sessions: SessionRecord[],
  nowMs: number,
): { flags: FlagDraft[]; hold: boolean } {
  const windowMs = INTEGRITY.windowHours * 3_600_000;
  const recent = sessions.filter((s) => nowMs - s.lastSeenMs <= windowMs);
  const devices = new Set(recent.map((s) => s.deviceHash));
  const countries = new Set(
    recent.map((s) => s.country).filter((c): c is string => Boolean(c)),
  );

  const flags: FlagDraft[] = [];
  let hold = false;

  if (devices.size > INTEGRITY.hardDeviceCap) {
    flags.push({
      type: 'concurrent_devices',
      severity: 'block',
      detail: { devices: devices.size, windowHours: INTEGRITY.windowHours },
    });
    hold = true;
  } else if (devices.size > INTEGRITY.softDeviceCap) {
    flags.push({
      type: 'concurrent_devices',
      severity: 'warn',
      detail: { devices: devices.size, windowHours: INTEGRITY.windowHours },
    });
  }

  if (countries.size > INTEGRITY.maxCountries) {
    flags.push({
      type: 'many_locations',
      severity: 'block',
      detail: { countries: countries.size, windowHours: INTEGRITY.windowHours },
    });
    hold = true;
  }

  return { flags, hold };
}

/** Stable hash of the device cookie (we never store the raw cookie value). */
export function deviceHash(deviceId: string): string {
  return createHash('sha256').update(deviceId).digest('hex');
}
