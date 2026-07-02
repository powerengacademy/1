import type { ReactNode } from 'react';
import { Container } from '@/components/ui';
import { SectionLedger, type LedgerSection } from './section-ledger';

/**
 * Shared chrome for the Terms and Privacy pages: a certificate-plate
 * "Last updated" stamp, an optional anchored section ledger (sticky on lg+,
 * zero-JS details/summary on mobile), and Tailwind-Typography `prose` styling
 * tuned to the tokens. ZERO changes to the legally-tuned body text — trust
 * surfaces render instantly with nothing scroll-gated.
 */
export function LegalPage({
  title,
  intro,
  lastUpdated,
  sections,
  children,
}: {
  title: string;
  intro: string;
  lastUpdated: string;
  /** Anchor ids + headings for the on-page ledger (targets need matching ids). */
  sections?: LedgerSection[];
  children: ReactNode;
}) {
  const prose = (
    <div className="prose mt-8 max-w-none prose-headings:font-serif prose-headings:text-text prose-h2:mt-8 prose-h2:text-h4 prose-p:text-text-secondary prose-li:text-text-secondary prose-a:text-accent prose-strong:text-text">
      {children}
    </div>
  );

  return (
    <Container as="div" className="py-12 md:py-16">
      <div className={sections ? 'lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12' : undefined}>
        {sections && (
          <aside className="hidden lg:block">
            <div className="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto">
              <p className="pb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
                On this page
              </p>
              <SectionLedger sections={sections} />
            </div>
          </aside>
        )}

        <div className={sections ? 'mx-auto max-w-prose lg:mx-0' : 'mx-auto max-w-prose'}>
          {/* Certificate-plate stamp. */}
          <p className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-1 px-3 py-1.5 font-mono text-label uppercase tracking-label text-text-muted">
            <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
            Last updated {lastUpdated}
          </p>
          <h1 className="mt-4 font-serif text-display-2 font-semibold leading-tight text-text">
            {title}
          </h1>
          <p className="mt-3 text-sub text-text-secondary">{intro}</p>

          {/* Mobile contents — zero-JS. */}
          {sections && (
            <details className="mt-6 rounded-xl border border-border bg-surface-1 lg:hidden">
              <summary className="cursor-pointer px-4 py-3 font-mono text-label uppercase tracking-label text-text-muted">
                On this page
              </summary>
              <div className="flex flex-col gap-1 px-4 pb-4">
                {sections.map((s, i) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="inline-flex min-h-[36px] items-baseline gap-2 text-[13px] text-text-secondary hover:text-text"
                  >
                    <span className="font-mono text-micro text-text-muted">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    {s.heading}
                  </a>
                ))}
              </div>
            </details>
          )}

          {prose}
        </div>
      </div>
    </Container>
  );
}
