'use client';

import { useEffect } from 'react';
import { reportError } from '@/lib/monitoring/report';

/**
 * Last-resort error boundary: catches failures in the ROOT layout itself, where
 * the design system / globals.css may not be available. Deliberately self-
 * contained with inline styles so it can NEVER render a white screen, and reports
 * to monitoring. (Segment-level error.tsx boundaries handle everything below.)
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { boundary: 'global-error', digest: error.digest });
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#f7f8fb', color: '#16181d' }}>
        <main
          role="alert"
          style={{
            minHeight: '100dvh',
            display: 'grid',
            placeItems: 'center',
            padding: '2rem',
          }}
        >
          <div style={{ maxWidth: '30rem', textAlign: 'center' }}>
            <h1 style={{ fontSize: '1.5rem', margin: '0 0 0.5rem' }}>Something went wrong</h1>
            <p style={{ color: '#44495a', margin: '0 0 1.5rem', lineHeight: 1.5 }}>
              We hit an unexpected problem. It&apos;s on our side — please try again, and if it keeps
              happening, reload the page.
            </p>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                minHeight: 44,
                padding: '0 1.25rem',
                borderRadius: 8,
                border: 'none',
                background: '#4f46e5',
                color: '#fff',
                fontSize: '1rem',
                cursor: 'pointer',
              }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
