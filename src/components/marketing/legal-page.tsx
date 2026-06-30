import type { ReactNode } from 'react';
import { Container } from '@/components/ui';

/**
 * Shared chrome for the Terms and Privacy pages: a centered, readable measure
 * with a "Last updated" stamp and Tailwind-Typography `prose` styling tuned to
 * the V2 tokens. Server component (no interactivity).
 */
export function LegalPage({
  title,
  intro,
  lastUpdated,
  children,
}: {
  title: string;
  intro: string;
  lastUpdated: string;
  children: ReactNode;
}) {
  return (
    <Container as="div" className="py-12 md:py-16">
      <div className="mx-auto max-w-prose">
        <p className="font-mono text-label uppercase tracking-label text-text-muted">
          Last updated {lastUpdated}
        </p>
        <h1 className="mt-2 font-serif text-display-2 font-semibold leading-tight text-text">
          {title}
        </h1>
        <p className="mt-3 text-sub text-text-secondary">{intro}</p>
        <div className="prose mt-8 max-w-none prose-headings:font-serif prose-headings:text-text prose-h2:mt-8 prose-h2:text-h4 prose-p:text-text-secondary prose-li:text-text-secondary prose-a:text-accent prose-strong:text-text">
          {children}
        </div>
      </div>
    </Container>
  );
}
