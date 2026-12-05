import Link from 'next/link';
import { SITE } from '@/contracts';

/**
 * Public footer: the iron base plate the whole site sits on. Three tiers:
 * wordmark + the one quiet ask, the sitemap, and the regulator strip. Pure server
 * component, zero JS; hovers are CSS only.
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
    <footer className="border-t-2 border-text bg-iron text-on-iron">
      {/* Tier 1: wordmark + the one quiet ask. */}
      <div className="mx-auto flex max-w-content flex-col gap-8 px-5 pb-8 pt-12 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <p className="inline-flex items-center gap-2.5 font-serif text-2xl font-bold text-on-iron">
            <span
              aria-hidden="true"
              className="inline-block h-[18px] w-[18px] rounded-xs border-2 border-on-iron bg-hivis"
            />
            {SITE.name}
          </p>
          <p className="text-[14px] text-on-iron-muted">{SITE.tagline}</p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          {/* The quiet ask: an on-iron outline, never a competing primary. Each
              page's own closing band owns the solid yellow CTA. */}
          <Link
            href="/onboarding"
            className="inline-flex min-h-[44px] items-center justify-center rounded-btn border border-on-iron/40 px-5 font-semibold text-on-iron transition-colors hover:border-hivis hover:text-hivis focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-hivis focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
          >
            Take the free check
          </Link>
          <p className="text-[13px] text-on-iron-muted">No card. The placement check and your first lesson are free.</p>
        </div>
      </div>

      {/* Tier 2: the sitemap. */}
      <div className="mx-auto max-w-content border-t border-on-iron/15 px-5 py-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {LEDGER_COLUMNS.map((col) => (
            <nav key={col.label} aria-label={col.label} className="flex flex-col gap-1">
              <p className="pb-1.5 text-[13px] font-semibold text-on-iron-muted">{col.label}</p>
              {col.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="inline-flex min-h-[44px] items-center text-[15px] text-on-iron transition-colors hover:text-hivis hover:underline"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
      </div>

      {/* Tier 3: the regulator strip. */}
      <div className="border-t border-on-iron/15 bg-iron-800">
        <div className="mx-auto flex max-w-content flex-col gap-2 px-5 py-5">
          <p className="text-[13px] text-on-iron">
            For SOPEEC-standardized sittings: ABSA, TSSA, Technical Safety BC, TSASK and more.
          </p>
          <p className="text-[13px] text-on-iron-muted">{SITE.notAffiliatedDisclaimer}</p>
          <p className="text-[13px] text-on-iron-muted">
            © {SITE.name} · {SITE.domain}
          </p>
        </div>
      </div>

      <div aria-hidden="true" className="h-1 bg-hivis" />
    </footer>
  );
}
