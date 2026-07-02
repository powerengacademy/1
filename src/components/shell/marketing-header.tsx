import Link from 'next/link';
import { Button } from '@/components/ui';
import { MARKETING_NAV } from './nav-config';
import { MobileNav } from './mobile-nav';
import { HeaderScrollFX } from './header-scroll-fx';

/**
 * Public marketing header — the EXPRESSIVE, brand-forward chrome (V2 §5.2/§5.3).
 * Deliberately distinct from the app's calm, tool-like NavBar: a taller bar, a
 * larger serif wordmark with more air, and a BOLD indigo "Start free" CTA carrying
 * the indigo glow shadow. Entering the authed app should feel like stepping into a
 * different, focused environment — so this surface leans into the brand instead.
 *
 * Layout: logo · centered nav · (Log in + Start free). Like the app NavBar it uses a
 * `[1fr_auto_1fr]` grid so the nav stays optically centred and never lopsided.
 */
export function MarketingHeader() {
  return (
    // Scrolled state (data-scrolled via HeaderScrollFX): opacity/shadow-only
    // deltas, no height change — zero CLS. At rest this is pixel-identical to
    // the founder-approved chrome.
    <header
      id="marketing-header"
      className="sticky top-0 z-40 border-b border-border bg-[rgba(253,252,250,0.85)] backdrop-blur-nav transition-[background-color,box-shadow] duration-200 data-[scrolled=true]:bg-[rgba(253,252,250,0.96)] data-[scrolled=true]:shadow-card motion-reduce:transition-none"
    >
      <HeaderScrollFX />
      <div className="relative mx-auto grid h-16 max-w-content grid-cols-[1fr_auto] items-center gap-4 px-5 md:grid-cols-[1fr_auto_1fr]">
        {/* Brand wordmark — bigger, serif, more presence than the app logo. Sized
            down + non-wrapping on mobile: at the full text-2xl the wordmark didn't
            fit the narrow mobile column and wrapped to 2 lines, blowing out the
            fixed h-16 header. */}
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 justify-self-start whitespace-nowrap font-serif text-lg font-semibold tracking-logo text-text transition-opacity duration-fast hover:opacity-80 sm:gap-2.5 sm:text-2xl"
        >
          <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-accent sm:h-2.5 sm:w-2.5" aria-hidden="true" />
          Power Eng Academy
        </Link>

        {/* Centered nav — more generous spacing than the app bar. */}
        <nav aria-label="Primary" className="hidden items-center gap-1.5 justify-self-center md:flex">
          {MARKETING_NAV.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              className="rounded-pill px-3.5 py-2 text-sm font-medium text-text-secondary transition-colors duration-fast hover:text-text"
            >
              {it.label}
            </Link>
          ))}
        </nav>

        {/* Auth actions — ALWAYS the acquisition CTAs on the public site. No
            auth-aware swap: the marketing front door is for sign-up, and once you're
            logged in the APP is Home. (The earlier swap caused a "Go to app" /
            "Log in" flicker on load.) */}
        <div className="hidden items-center gap-3 justify-self-end md:flex">
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild size="md" className="shadow-accent">
            <Link href="/onboarding">Start free</Link>
          </Button>
        </div>

        {/* Mobile: a visible "Start free" alongside the menu. */}
        <div className="flex items-center gap-2 justify-self-end md:hidden">
          <Button asChild size="sm" className="shadow-accent">
            <Link href="/onboarding">Start free</Link>
          </Button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
