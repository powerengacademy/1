import Link from 'next/link';
import { SITE } from '@/contracts';

/** Public footer — links + the "not affiliated" transparency line (§2). */
export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-content flex-col gap-4 px-5 py-10 text-text-muted">
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-label">
          <Link href="/courses" className="inline-flex min-h-[44px] items-center hover:text-text">
            Courses
          </Link>
          <Link href="/pricing" className="inline-flex min-h-[44px] items-center hover:text-text">
            Pricing
          </Link>
          <Link href="/blog" className="inline-flex min-h-[44px] items-center hover:text-text">
            Blog
          </Link>
          <Link href="/science" className="inline-flex min-h-[44px] items-center hover:text-text">
            Science
          </Link>
          <Link href="/tools" className="inline-flex min-h-[44px] items-center hover:text-text">
            Tools
          </Link>
          <Link href="/glossary" className="inline-flex min-h-[44px] items-center hover:text-text">
            Glossary
          </Link>
          <Link href="/login" className="inline-flex min-h-[44px] items-center hover:text-text">
            Log in
          </Link>
          <Link href="/terms" className="inline-flex min-h-[44px] items-center hover:text-text">
            Terms
          </Link>
          <Link href="/privacy" className="inline-flex min-h-[44px] items-center hover:text-text">
            Privacy
          </Link>
        </div>
        <p className="text-[14px] text-text-secondary">{SITE.notAffiliatedDisclaimer}</p>
        <p className="text-[14px]">
          © {SITE.name} · {SITE.domain}
        </p>
      </div>
    </footer>
  );
}
