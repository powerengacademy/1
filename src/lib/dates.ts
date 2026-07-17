/**
 * @module lib/dates
 * THE single source of truth for day boundaries (YYYY-MM-DD "today") and
 * day-string arithmetic. Every server-side "today" that feeds study_days,
 * streaks, SRS due dates, or daily targets MUST derive from the learner's
 * stored IANA timezone via these helpers — never from the server clock's own
 * calendar (Vercel runs UTC, so "server local" silently meant UTC and a
 * Vancouver learner's evening session landed on tomorrow's date).
 *
 * Pure + dependency-free so it imports cleanly into server code, client
 * components, and unit tests alike. No helper defining a day boundary may live
 * outside this module.
 */

/** Per-timezone Intl formatter cache — practice answers resolve "today" often. */
const dtfCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(tz: string): Intl.DateTimeFormat {
  let dtf = dtfCache.get(tz);
  if (!dtf) {
    dtf = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    dtfCache.set(tz, dtf);
  }
  return dtf;
}

/**
 * True when `tz` is a timezone identifier Intl can resolve (e.g. an IANA name
 * like 'America/Toronto'). Length-capped so a hostile client can't stuff an
 * arbitrary blob into the profiles column via the sync action.
 */
export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || tz.length === 0 || tz.length > 64) return false;
  try {
    formatterFor(tz);
    return true;
  } catch {
    dtfCache.delete(tz);
    return false;
  }
}

/**
 * Resolve a profile's stored timezone to a usable one: a validated identifier
 * passes through; null/undefined/invalid falls back to 'UTC'. The UTC fallback
 * PRESERVES the pre-timezone behavior exactly (the server always computed UTC
 * days), so existing rows see no cliff — correctness kicks in per user as
 * clients sync their real zone.
 */
export function resolveUserTimeZone(profileTz: string | null | undefined): string {
  return isValidTimeZone(profileTz) ? profileTz : 'UTC';
}

/**
 * "Today" as YYYY-MM-DD in the given timezone (DST-correct via Intl — the
 * formatter applies the zone's real offset for `now`, including half-hour zones
 * like America/St_Johns). An invalid `tz` falls back to UTC rather than
 * throwing — a bad stored value must never break an answer save.
 */
export function todayInTimeZone(tz: string, now: Date = new Date()): string {
  const zone = isValidTimeZone(tz) ? tz : 'UTC';
  const parts = formatterFor(zone).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPart['type']): string =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

const MS_PER_DAY = 86_400_000;

/** Parse a YYYY-MM-DD date into a UTC-midnight epoch (pure day arithmetic — the
 *  strings are already in the user's calendar, so no zone math belongs here). */
function dayEpoch(day: string): number {
  return Date.parse(`${day}T00:00:00Z`);
}

/** Whole-day difference (b - a) between two YYYY-MM-DD strings. */
export function dayDiff(a: string, b: string): number {
  return Math.round((dayEpoch(b) - dayEpoch(a)) / MS_PER_DAY);
}

/**
 * Add `days` to a YYYY-MM-DD date, returning YYYY-MM-DD. Clamps `days` at 0 —
 * SRS scheduling (its only producer-side caller) must never move a due date
 * BEFORE the reference day. (Moved verbatim from practice/persistence-db.)
 */
export function addDaysIso(today: string, days: number): string {
  const d = new Date(`${today}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(days)));
  return d.toISOString().slice(0, 10);
}
