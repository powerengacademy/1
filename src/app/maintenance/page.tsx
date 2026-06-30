import type { Metadata } from 'next';
import { getSitePublicStatus } from '@/lib/site-lock';

export const metadata: Metadata = {
  title: "We'll be right back",
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

/**
 * The lockdown / maintenance page (0028). Served by the middleware (via rewrite,
 * HTTP 503) to the public whenever an admin takes the site offline. Standalone —
 * uses only the root layout, no app/marketing chrome, no auth. When a bypass
 * password is configured it shows a single password field that posts to the
 * unlock route (the "password wall" mode).
 */
export default async function MaintenancePage() {
  const lock = await getSitePublicStatus();
  const message =
    lock.maintenanceMessage?.trim() ||
    "Power Engineer Pro is briefly offline for scheduled maintenance. We'll be back shortly — thanks for your patience.";

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-bg px-6 text-center">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-full bg-accent" aria-hidden="true" />
        <span className="font-mono text-label uppercase tracking-widest text-text-secondary">
          Power Engineer Pro
        </span>
      </div>
      <h1 className="font-serif text-display-2 font-semibold text-text">We&apos;ll be right back</h1>
      <p className="max-w-md text-body text-text-secondary">{message}</p>

      {lock.hasBypass && (
        <form action="/api/site/unlock" method="post" className="mt-2 flex w-full max-w-xs flex-col gap-3">
          <label htmlFor="password" className="sr-only">
            Access password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Access password"
            className="h-11 rounded-lg border border-border bg-surface-1 px-4 text-body text-text outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
          <button
            type="submit"
            className="h-11 rounded-lg bg-accent px-4 font-semibold text-text-on-accent transition-colors hover:bg-accent-hover"
          >
            Enter
          </button>
        </form>
      )}
    </main>
  );
}
