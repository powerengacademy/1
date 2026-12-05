import '@/styles/logsheet.css';
import { SkipLink } from '@/components/shell';
import { SiteHeader } from '@/components/logsheet/site-header';
import { SiteFooter } from '@/components/logsheet/site-footer';
import { LS_ROOT } from '@/lib/fonts/logsheet';

/**
 * Public site — LOGSHEET design language (docs/DESIGN_LOGSHEET.md). The `.ls` root
 * scopes its tokens and type so the signed-in paper app keeps its own look.
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${LS_ROOT} flex min-h-dvh flex-col`}>
      {/* WCAG 2.4.1 — the FIRST focusable element: skip straight to <main>. */}
      <SkipLink />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
