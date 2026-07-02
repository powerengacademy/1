import Link from 'next/link';
import { SITE } from '@/contracts';

/**
 * Auth bench — the front door to a paid product. Was a bare form floating
 * directly on the page background (no card, no elevation, no brand cue) —
 * reads as an unstyled prototype. Now: a raised instrument-panel card (FACE
 * surface, hairline border, shadow-card) frames the form, with a quiet
 * wordmark ABOVE it (small, muted — subordinate to the form's own "Welcome
 * back" heading) plus a redline-tick accent matching the marketing hero's
 * nameplate language, so this reads as the same product, not a template.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-surface-2 p-6">
      <Link
        href="/"
        className="flex items-center gap-2 font-mono text-label uppercase tracking-label text-text-muted transition-opacity duration-fast hover:opacity-80"
      >
        <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
        {SITE.name}
      </Link>
      <div className="fx-rise w-full max-w-sm rounded-2xl border border-border bg-surface-1 p-8 shadow-lg ring-1 ring-border">
        {children}
      </div>
      {/* The quiet regulator note at the gate. */}
      <p className="max-w-sm text-center text-[12px] text-text-muted">
        {SITE.notAffiliatedDisclaimer}
      </p>
    </main>
  );
}
