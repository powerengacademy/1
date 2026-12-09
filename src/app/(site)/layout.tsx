import '@/styles/coach.css';
import '@/styles/site.css';
import { SkipLink } from '@/components/shell';
import { CX_FONTS, THEME_SCRIPT } from '@/modules/coach-app/fonts';
import { SiteFooter, SiteHeader } from '@/modules/site/components/chrome';

/**
 * The public site in the Control Room theme (spec 2026-12-08 §5): Home, Courses, each
 * paper's page, Pricing. Day or night shift follows the learner's choice in the app.
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div id="cx-root" className={`cx ${CX_FONTS}`} data-theme="light" suppressHydrationWarning style={{ display: 'flex', flexDirection: 'column' }}>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <SkipLink />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="site-main" style={{ flex: 1 }}>{children}</main>
      <SiteFooter />
    </div>
  );
}
