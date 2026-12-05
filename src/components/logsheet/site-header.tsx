import Link from 'next/link';
import { PRICES_CAD } from '@/contracts';
import { LsLink, LsMark } from './ls-link';
import { SiteMobileMenu } from './site-mobile-menu';
import { LS_NAV_ITEMS } from './nav-items';


/**
 * Logsheet site header: wordmark left in expanded caps, a ruled nav, and ONE action.
 * The action is the bank (the front-door product). Log in is a quiet link.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ls-ink bg-ls-paper/95 backdrop-blur-[2px] supports-[backdrop-filter]:bg-ls-paper/90">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-6 px-5 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 text-ls-ink" aria-label="Power Eng Academy, home">
          <LsMark />
          <span className="flex flex-col leading-none">
            <span className="plate text-[12px] tracking-[0.06em]">Power Eng</span>
            <span className="plate mt-[3px] text-[12px] tracking-[0.06em] text-ls-graphite">Academy</span>
          </span>
        </Link>
        <nav aria-label="Primary" className="ml-6 hidden h-full items-stretch md:flex">
          {LS_NAV_ITEMS.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              className="flex items-center border-l border-ls-rule px-5 text-[15px] font-medium text-ls-graphite transition-colors last:border-r hover:bg-ls-sheet hover:text-ls-ink"
            >
              {it.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-5">
          <Link href="/login" className="hidden text-[15px] font-medium text-ls-ink underline-offset-4 hover:underline sm:inline">
            Log in
          </Link>
          <LsLink href="/subscribe?plan=monthly" size="md" className="hidden sm:inline-flex" meta={`$${PRICES_CAD.PRACTICE_MONTHLY}/mo`}>
            Get the bank
          </LsLink>
          <SiteMobileMenu />
        </div>
      </div>
    </header>
  );
}
