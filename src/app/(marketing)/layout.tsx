import { Footer, MarketingHeader, SkipLink } from '@/components/shell';
import { SiteSplash } from '@/components/marketing/site-splash';

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Branded front-door splash — once per session, dismissible, hard-capped (#27). */}
      <SiteSplash />
      {/* WCAG 2.4.1 — the FIRST focusable element: skip straight to <main>. */}
      <SkipLink />
      <MarketingHeader />
      {/* The layout owns the single <main> landmark so the skip link always has a
          stable target; pages render their content (no nested <main>). */}
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Footer />
    </div>
  );
}
