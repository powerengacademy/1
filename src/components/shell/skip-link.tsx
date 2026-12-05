import Link from 'next/link';

/**
 * "Skip to main content" link (WCAG 2.4.1 Bypass Blocks). Rendered as the FIRST
 * focusable element on nav-bearing pages: visually hidden until it receives
 * keyboard focus, then it appears top-left so a keyboard/screen-reader user can
 * jump straight past the header/nav to the page's <main id="main"> landmark.
 *
 * The target <main> carries tabIndex={-1} so focus moves there programmatically
 * on activation (anchors only scroll otherwise).
 */
export function SkipLink({ href = '#main' }: { href?: string }) {
  return (
    <Link
      href={href}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:border focus:border-text focus:bg-hivis focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-text focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-bg"
    >
      Skip to main content
    </Link>
  );
}
