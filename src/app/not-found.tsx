import Link from 'next/link';
import { Button, GaugeDial } from '@/components/ui';
import { SITE } from '@/contracts';
import { getCachedUser } from '@/lib/supabase/server';

/**
 * App-wide 404 — the signature instrument moment: an iron room, a gauge with
 * no reading, and an auth-aware way back. A signed-in learner is returned to
 * their learning hub (/learn), never dumped onto the marketing acquisition
 * funnel; only anonymous visitors get the marketing recovery ledger. Server
 * component — the entrance beat is CSS-only (reduced-motion gated).
 */

const RECOVERY_LINKS = [
  { href: '/courses', label: 'Courses' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/blog', label: 'Blog' },
  { href: '/glossary', label: 'Glossary' },
] as const;

export default async function NotFound() {
  let signedIn = false;
  try {
    signedIn = (await getCachedUser()) !== null;
  } catch {
    signedIn = false;
  }
  const href = signedIn ? '/learn' : '/';
  const label = signedIn ? 'Back to your learning' : 'Back to safety';

  return (
    <main className="relative grid min-h-dvh place-items-center bg-iron px-6 py-16 text-on-iron">
      {/* Wordmark nameplate — the way home. */}
      <Link
        href="/"
        className="absolute left-6 top-6 inline-flex items-center gap-2 font-mono text-label uppercase tracking-label text-on-iron-muted transition-colors hover:text-on-iron"
      >
        <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
        {SITE.name}
      </Link>

      <div className="fx-rise flex max-w-md flex-col items-center gap-6 text-center">
        {/* The instrument — no reading at this address. */}
        <div className="mx-auto w-fit rounded-2xl bg-surface-1 px-6 pb-4 pt-5 text-text shadow-lg">
          <GaugeDial value={0} size={160} showValue={false} aria-label="No reading" />
          <p
            aria-hidden="true"
            className="mt-2 flex items-center justify-center gap-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary"
          >
            <span className="fx-annunciate inline-block h-[3px] w-3.5 bg-danger" />
            No reading at this address
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <p aria-hidden="true" className="font-mono text-[15px] tracking-[0.3em] text-on-iron-muted">
            404
          </p>
          <h1 className="font-serif text-display-2 font-semibold text-on-iron">
            We can&apos;t find that page
          </h1>
          <p className="text-body text-on-iron-muted">
            The page you&apos;re after may have moved or never existed. Let&apos;s get you back on
            track.
          </p>
        </div>

        <Button asChild className="min-h-[44px]">
          <Link href={href}>{label}</Link>
        </Button>

        {/* Recovery ledger — anon only; never funnel a learner out of the app. */}
        {!signedIn && (
          <nav
            aria-label="Popular destinations"
            className="mt-2 flex w-full flex-wrap items-center justify-center gap-x-6 gap-y-1 border-t border-on-iron/15 pt-5"
          >
            {RECOVERY_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex min-h-[44px] items-center font-mono text-[12px] uppercase tracking-label text-on-iron/85 transition-colors hover:text-on-iron"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </main>
  );
}
