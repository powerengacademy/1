import Link from 'next/link';
import { SITE } from '@/contracts';

/**
 * Public footer — the engraved iron base plate the whole site sits on.
 * Three tiers: nameplate + the ONE quiet ask, the sitemap ledger, and the
 * sunk regulator strip. Pure server component — zero JS; hovers are CSS only.
 */

const LEDGER_COLUMNS = [
  {
    label: 'Study',
    links: [
      { href: '/courses', label: 'Courses' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/science', label: 'The Method' },
      { href: '/tools', label: 'Free tools' },
    ],
  },
  {
    label: 'Resources',
    links: [
      { href: '/blog', label: 'Blog' },
      { href: '/glossary', label: 'Glossary' },
    ],
  },
  {
    label: 'Account & legal',
    links: [
      { href: '/login', label: 'Log in' },
      { href: '/signup', label: 'Create an account' },
      { href: '/terms', label: 'Terms' },
      { href: '/privacy', label: 'Privacy' },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-border bg-iron text-on-iron">
      {/* Tier 1 — nameplate + the one quiet ask. */}
      <div className="mx-auto flex max-w-content flex-col gap-8 px-5 pb-8 pt-12 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <p className="inline-flex items-center gap-2 font-serif text-xl font-semibold text-on-iron">
            <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
            {SITE.name}
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
            {SITE.tagline}
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          {/* THE quiet ask — an on-iron outline, never a competing primary:
              every page's own closing band owns the solid CTA (audit law). */}
          <Link
            href="/onboarding"
            className="inline-flex min-h-[44px] items-center justify-center rounded-btn border border-on-iron/30 px-5 font-medium text-on-iron transition-colors hover:border-accent-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
          >
            Start free — no card
          </Link>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
            Your first lesson and the placement diagnostic are free.
          </p>
        </div>
      </div>

      {/* Tier 2 — the sitemap ledger. */}
      <div className="mx-auto max-w-content border-t border-on-iron/15 px-5 py-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {LEDGER_COLUMNS.map((col) => (
            <nav key={col.label} aria-label={col.label} className="flex flex-col gap-1">
              <p className="pb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                {col.label}
              </p>
              {col.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="inline-flex min-h-[44px] items-center text-[14px] text-on-iron/85 transition-colors hover:text-on-iron"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
      </div>

      {/* Tier 3 — the sunk regulator strip. */}
      <div className="border-t border-on-iron/15 bg-iron-800">
        <div className="mx-auto flex max-w-content flex-col gap-2 px-5 py-5">
          <p className="font-mono text-[12px] uppercase tracking-label text-on-iron/80">
            For SOPEEC-standardized sittings — ABSA · TSSA · Technical Safety BC · TSASK &amp; more
          </p>
          {/* Independence/transparency line — the trust-teal tick marks it as a
              credibility cue (competence colour on the dark ground, AA 7.65:1),
              never a warning. */}
          <p className="flex items-start gap-2 text-[13px] text-on-iron-muted">
            <span aria-hidden="true" className="mt-1.5 inline-block h-[3px] w-3.5 shrink-0 bg-trust-on-iron" />
            {SITE.notAffiliatedDisclaimer}
          </p>
          <p className="text-[13px] text-on-iron-muted">
            © {SITE.name} · {SITE.domain}
          </p>
        </div>
      </div>

      {/* The site ends on the heat base edge. */}
      <div aria-hidden="true" className="h-[3px] bg-iron-700">
        <div className="h-full w-full bg-accent opacity-80" />
      </div>
    </footer>
  );
}
