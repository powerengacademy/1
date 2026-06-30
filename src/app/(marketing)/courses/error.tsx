'use client';

import { useEffect } from 'react';
import { Container, ErrorState } from '@/components/ui';
import { ReportProblem } from '@/components/feedback/report-problem';
import { reportError } from '@/lib/monitoring/report';

/**
 * Error boundary for the course catalog + course/lesson detail routes. A failed
 * Supabase read or a malformed course row lands here instead of a white screen.
 * Reports to monitoring, offers a retry, and a way to flag broken content.
 */
export default function CoursesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { boundary: 'courses/error', digest: error.digest });
  }, [error]);

  return (
    <Container as="section" className="py-12">
      <ErrorState
        title="We couldn't load the catalog"
        description="Something went wrong fetching this course content. It's on our side — please try again."
        onRetry={reset}
      >
        <div className="mt-3">
          <ReportProblem kind="other" />
        </div>
      </ErrorState>
    </Container>
  );
}
