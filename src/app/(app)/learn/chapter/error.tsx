'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/ui';
import { reportError } from '@/lib/monitoring/report';

/**
 * Error boundary for the chapter-exam route. If the page shell fails to render,
 * the learner gets a recoverable state instead of a white screen. (Exam
 * assembly itself is handled client-side by the exam runner with its own
 * loading/error/empty states.)
 */
export default function ChapterExamError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { boundary: 'learn/chapter/error', digest: error.digest });
  }, [error]);

  return (
    <section className="py-12">
      <ErrorState
        title="We couldn't load this chapter exam"
        description="Something went wrong on our side. Your progress is safe — please try again."
        onRetry={reset}
      />
    </section>
  );
}
