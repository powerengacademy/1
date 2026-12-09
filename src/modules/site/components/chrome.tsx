/**
 * The public site's header and footer, in the Control Room theme (spec 2026-12-08 §5).
 * Server components: the header knows whether you're signed in, so it offers the app or a start.
 */
import Link from 'next/link';
import { getCachedUser } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { Mark } from '@/modules/coach-app/ui';

export const START_FREE = '/coach/sign-in?mode=create&next=/app';

export async function SiteHeader() {
  const user = isSupabaseConfigured ? await getCachedUser().catch(() => null) : null;
  return (
    <header className="site-head">
      <div className="site-wrap site-head-in">
        <Link href="/" className="site-brand" aria-label="Power Eng Academy, home">
          <Mark size={28} />
          <span>Power Eng Academy</span>
        </Link>
        <nav aria-label="Site" className="site-nav">
          <Link href="/courses">Courses</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/blog" className="wide-only">Blog</Link>
        </nav>
        <div className="site-acts">
          {user ? (
            <Link href="/app" className="btn btn-primary btn-sm">Open the app</Link>
          ) : (
            <>
              <Link href="/coach/sign-in" className="btn btn-text btn-sm wide-only">Sign in</Link>
              <Link href={START_FREE} className="btn btn-primary btn-sm">Start free</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const cols: [string, [string, string][]][] = [
    ['Study', [['Courses', '/courses'], ['Pricing', '/pricing'], ['Sign in', '/coach/sign-in']]],
    ['Read', [['Blog', '/blog'], ['Glossary', '/glossary'], ['Tools', '/tools'], ['How we teach', '/science']]],
    ['Legal', [['Terms', '/terms'], ['Privacy', '/privacy']]],
  ];
  return (
    <footer className="site-foot">
      <div className="site-wrap">
        <div className="site-foot-grid">
          <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
            <span className="site-brand"><Mark size={24} /><span>Power Eng Academy</span></span>
            <p className="t-small">Exam bank and courses for Canadian power engineering certificates.</p>
          </div>
          {cols.map(([h, links]) => (
            <nav key={h} aria-label={h} className="site-foot-col">
              <p className="t-label">{h}</p>
              {links.map(([t, href]) => <Link key={href} href={href}>{t}</Link>)}
            </nav>
          ))}
        </div>
        <p className="t-small site-legal">
          Power Eng Academy is independent. It is not affiliated with SOPEEC, ABSA or any provincial authority.
          Lessons and questions are drafts until a certified power engineer reviews them. © {new Date().getFullYear()} Power Eng Academy.
        </p>
      </div>
    </footer>
  );
}
