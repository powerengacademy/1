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
    "Power Eng Academy is briefly offline for scheduled maintenance. We'll be back shortly — thanks for your patience.";

  return (
    <main className="flex min-h-dvh flex-col bg-iron text-on-iron">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
          <span className="font-mono text-label uppercase tracking-widest text-on-iron-muted">
            Power Eng Academy
          </span>
        </div>
        {/* Annunciator chip — decorative status; gentle pulse, reduced-motion gated. */}
        <p
          aria-hidden="true"
          className="inline-flex items-center gap-2 rounded-pill border border-on-iron/25 px-3 py-1 font-mono text-micro uppercase tracking-label text-on-iron-muted"
        >
          <span className="fx-annunciate inline-block h-1.5 w-1.5 rounded-full bg-warning" />
          Off-line for maintenance
        </p>
        <h1 className="font-serif text-display-2 font-semibold text-on-iron">
          We&apos;ll be right back
        </h1>
        <p className="max-w-md text-body text-on-iron-muted">{message}</p>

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
              className="h-11 rounded-lg border border-on-iron/25 bg-on-iron/5 px-4 text-body text-on-iron placeholder:text-on-iron-muted outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
            />
            <button
              type="submit"
              className="h-11 rounded-lg bg-accent px-4 font-semibold text-text-on-accent transition-colors hover:bg-accent-hover"
            >
              Enter
            </button>
          </form>
        )}
      </div>
      {/* The heat base edge. */}
      <div aria-hidden="true" className="h-[3px] bg-iron-700">
        <div className="h-full w-full bg-accent-bright opacity-70" />
      </div>
    </main>
  );
}
