'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/ui';
import { ReportProblem } from '@/components/feedback/report-problem';
import { reportError } from '@/lib/monitoring/report';

/**
 * Error boundary for a single guided lesson. If the lesson fails to load (failed
 * content read, malformed flow), the learner sees a recoverable state instead of
 * a blank page — with a retry and a way to flag the broken lesson.
 */
export default function LessonError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { boundary: 'learn/objective/error', digest: error.digest });
  }, [error]);

  return (
    <section className="py-12">
      <ErrorState
        title="We couldn't load this lesson"
        description="Something went wrong loading this objective. Your progress is safe — please try again."
        onRetry={reset}
      >
        <div className="mt-3">
          <ReportProblem kind="lesson" />
        </div>
      </ErrorState>
    </section>
  );
}
