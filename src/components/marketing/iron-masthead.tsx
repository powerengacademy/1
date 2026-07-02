import * as React from 'react';
import { Container } from '@/components/ui';

/**
 * IronMasthead — the long-tail sibling of the ControlBand's iron language: a
 * slim cast-iron band (nameplate eyebrow + serif title + heat base edge) for
 * the blog index, glossary, and other reference surfaces. Server component;
 * the H1 here is the LCP candidate so nothing is animation-gated.
 */
export function IronMasthead({
  eyebrow,
  title,
  sub,
  as: Heading = 'h1',
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  sub?: React.ReactNode;
  as?: 'h1' | 'h2';
  children?: React.ReactNode;
}) {
  return (
    <section className="bg-iron text-on-iron">
      <Container className="flex flex-col gap-3 py-10 sm:py-14">
        <p className="flex items-center gap-2 font-mono text-label uppercase tracking-label text-on-iron-muted">
          <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
          {eyebrow}
        </p>
        {/* Explicit text-on-iron: globals paints headings in ink. */}
        <Heading className="font-serif text-display-2 font-semibold leading-tight text-on-iron [text-wrap:balance]">
          {title}
        </Heading>
        {sub && <p className="max-w-prose text-body text-on-iron-muted">{sub}</p>}
        {children}
      </Container>
      {/* Heat base edge. */}
      <div aria-hidden="true" className="h-[3px] bg-iron-700">
        <div className="h-full w-full bg-accent-bright opacity-70" />
      </div>
    </section>
  );
}
