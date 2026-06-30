'use client';

import { useEffect } from 'react';
import { initPostHog } from '@/lib/analytics';

/** Initializes client analytics once on mount. No-ops without keys. */
export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    initPostHog();
  }, []);
  return <>{children}</>;
}
