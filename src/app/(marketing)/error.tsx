'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/ui';
import { reportError } from '@/lib/monitoring/report';

/** Error boundary for public marketing pages — reports + offers a retry. */
export default function MarketingError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { boundary: 'marketing/error', digest: error.digest });
  }, [error]);

  return (
    <div className="grid min-h-[60vh] place-items-center">
      <ErrorState onRetry={reset} />
    </div>
  );
}
