'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/ui';
import { reportError } from '@/lib/monitoring/report';

/**
 * Error boundary for the authenticated app. Renders inside the AppShell (nav
 * stays), reports to monitoring, and offers a retry that re-renders the segment.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { boundary: 'app/error', digest: error.digest });
  }, [error]);

  return (
    <div className="grid min-h-[60vh] place-items-center">
      <ErrorState
        description="We couldn't load this part of your workspace. Your progress is safe — try again."
        onRetry={reset}
      />
    </div>
  );
}
