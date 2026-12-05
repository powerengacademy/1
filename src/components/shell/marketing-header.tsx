import Link from 'next/link';
import { Button } from '@/components/ui';
import { MARKETING_NAV } from './nav-config';
import { MobileNav } from './mobile-nav';
import { HeaderScrollFX } from './header-scroll-fx';

/**
 * Public marketing header (BRAND_V3 "Hi-Vis", marketing register): white bar, a
 * solid ink rule, a condensed wordmark with the hi-vis plate mark, and ONE yellow
 * action, "Take the free check" (Hick's Law: one primary per screen). "Log in" is
 * the quiet text link beside it.
 *
 * Layout: logo · centered nav · (Log in + CTA), on a `[1fr_auto_1fr]` grid so the
 * nav stays optically centred.
 */
export function MarketingHeader() {
  return (
    // Scrolled state (data-scrolled via HeaderScrollFX): background-only delta,
    // no height change, zero CLS.
    <header
      id="marketing-header"
      className="sticky top-0 z-40 border-b-2 border-text bg-surface-1 transition-[background-color] duration-200 data-[scrolled=true]:bg-surface-1 motion-reduce:transition-none"
    >
      <HeaderScrollFX />
      <div className="relative mx-auto grid h-16 max-w-content grid-cols-[1fr_auto] items-center gap-4 px-5 md:grid-cols-[1fr_auto_1fr]">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 justify-self-start whitespace-nowrap font-serif text-xl font-bold tracking-logo text-text sm:text-2xl"
        >
          {/* The plate mark: a hi-vis square on an ink edge. */}
          <span
            aria-hidden="true"
            className="inline-block h-4 w-4 shrink-0 rounded-xs border-2 border-text bg-hivis sm:h-[18px] sm:w-[18px]"
          />
          Power Eng Academy
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 justify-self-center md:flex">
          {MARKETING_NAV.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              className="rounded-sm px-3.5 py-2 text-[15px] font-medium text-text-secondary underline-offset-[6px] transition-colors duration-fast hover:text-text hover:underline hover:decoration-hivis hover:decoration-[3px]"
            >
              {it.label}
            </Link>
          ))}
        </nav>

        {/* Always the acquisition CTAs on the public site (no auth-aware swap; that
            caused a "Go to app" / "Log in" flicker on load). */}
        <div className="hidden items-center gap-4 justify-self-end md:flex">
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center rounded-sm px-2 text-[15px] font-medium text-text hover:text-accent hover:underline"
          >
            Log in
          </Link>
          <Button asChild size="sm">
            <Link href="/onboarding">Take the free check</Link>
          </Button>
        </div>

        {/* Mobile: the CTA stays visible alongside the menu. */}
        <div className="flex items-center gap-2 justify-self-end md:hidden">
          <Button asChild size="sm" className="px-3">
            <Link href="/onboarding">Free check</Link>
          </Button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
