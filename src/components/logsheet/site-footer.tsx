import Link from 'next/link';
import { SITE } from '@/contracts';
import { LsMark } from './ls-link';

const COLUMNS = [
  {
    label: 'Question bank',
    links: [
      { href: '/#bank', label: "What's in it" },
      { href: '/pricing', label: 'Pricing' },
      { href: '/subscribe?plan=monthly', label: 'Get the bank' },
      { href: '/onboarding', label: 'Free placement check' },
    ],
  },
  {
    label: 'Academy',
    links: [
      { href: '/courses', label: 'Guided courses' },
      { href: '/science', label: 'How we teach' },
      { href: '/tools', label: 'Free tools' },
    ],
  },
  {
    label: 'Reading',
    links: [
      { href: '/blog', label: 'Blog' },
      { href: '/glossary', label: 'Glossary' },
    ],
  },
  {
    label: 'Account',
    links: [
      { href: '/login', label: 'Log in' },
      { href: '/terms', label: 'Terms' },
      { href: '/privacy', label: 'Privacy' },
    ],
  },
] as const;

/** The base of the sheet: a dark ledger of links and the regulator line. */
export function SiteFooter() {
  return (
    <footer className="on-night border-t border-ls-ink bg-ls-night text-ls-paper">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-5 py-14 lg:grid-cols-[1.1fr_2fr] lg:px-8">
        <div className="flex flex-col gap-4">
          <p className="flex items-center gap-3 text-ls-paper">
            <LsMark night />
            <span className="plate text-[13px]">Power Eng Academy</span>
          </p>
          <p className="max-w-[34ch] text-[15px] leading-relaxed text-ls-dim">
            A question bank and academy for Canadian power engineers, built by a working,
            certificated power engineer.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4">
          {COLUMNS.map((col) => (
            <div key={col.label}>
              <p className="plate border-b border-ls-night-rule pb-3 text-ls-dim">{col.label}</p>
              <ul className="mt-3 flex flex-col">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="flex min-h-10 items-center text-[15px] text-ls-paper/90 hover:text-ls-mark"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-ls-night-rule">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-1.5 px-5 py-5 text-[13px] text-ls-dim lg:px-8">
          <p>Prepares you for SOPEEC-standardized exams sat with ABSA, TSSA, Technical Safety BC, TSASK and others.</p>
          <p>{SITE.notAffiliatedDisclaimer}</p>
          <p className="readout text-[12px]">
            © {new Date().getFullYear()} {SITE.name} · {SITE.domain}
          </p>
        </div>
      </div>
    </footer>
  );
}
