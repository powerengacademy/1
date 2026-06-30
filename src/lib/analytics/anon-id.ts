'use client';

/**
 * @module lib/analytics/anon-id (client)
 * A stable per-browser anonymous id so pre-signup funnel events can be stitched
 * to the eventual account (the /api/analytics route + dashboard join on it).
 * Persisted in localStorage; no PII, no fingerprinting.
 */
export const ANON_ID_KEY = 'peu_anon_id';

export function getOrCreateAnonId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const existing = window.localStorage.getItem(ANON_ID_KEY);
    if (existing) return existing;
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `anon_${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`;
    window.localStorage.setItem(ANON_ID_KEY, id);
    return id;
  } catch {
    return undefined; // private mode / storage disabled — analytics degrades silently
  }
}
