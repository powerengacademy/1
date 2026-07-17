'use client';

import * as React from 'react';
import { syncClientTimeZone } from '@/modules/auth/actions';

/**
 * TimezoneSync — invisible one-shot effect in the authed app shell. Reads the
 * device's IANA timezone (Intl) and stores it on the profile via
 * syncClientTimeZone when it differs from the stored value, so server-side day
 * boundaries (streaks, study_days, SRS due, daily targets — lib/dates) track
 * the learner's real calendar instead of UTC.
 *
 * Fire-and-forget and throttled: at most one action call per full page load
 * (module-level guard — also strict-mode double-mount safe), skipped entirely
 * when the stored zone already matches. Must never block or error the UI.
 */

let syncedThisPageLoad = false;

export function TimezoneSync({ storedTimeZone }: { storedTimeZone: string | null }) {
  React.useEffect(() => {
    if (syncedThisPageLoad) return;
    syncedThisPageLoad = true;
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!tz || tz === storedTimeZone) return;
      void Promise.resolve(syncClientTimeZone(tz)).catch(() => {
        /* non-critical — retried on the next page load */
      });
    } catch {
      /* Intl unavailable — the server keeps its UTC fallback */
    }
  }, [storedTimeZone]);
  return null;
}
