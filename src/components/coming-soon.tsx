import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/**
 * ComingSoon — the canonical FORGE "IN THE FORGE — SOON" surface for roadmap features
 * that are laid into the IA now but developed later. A cast-iron panel + the honest
 * stamp + a plain description of what it will do + an honest interim path back. Never a
 * dead link, never vaporware — the product reads complete and deep on day one.
 */
export function ComingSoon({
  eyebrow,
  title,
  description,
  backHref = '/learn',
  backLabel = 'Back to your rounds',
}: {
  eyebrow: string;
  title: string;
  description: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <section className="py-8">
      <div className="relative overflow-hidden rounded-xl bg-iron px-6 py-16 text-center shadow-raised sm:px-12 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-16 h-[40vh] w-[40vh] rounded-full bg-accent/12 blur-[120px]"
        />
        <div className="relative mx-auto flex max-w-xl flex-col items-center gap-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 font-mono text-micro uppercase tracking-label text-accent-bright">
            <span className="inline-block h-2 w-2 rounded-full bg-accent-bright" aria-hidden="true" />
            In the forge — soon
          </span>
          <p className="font-mono text-micro uppercase tracking-label text-on-iron-muted">{eyebrow}</p>
          <h1 className="font-serif text-display-2 font-semibold leading-tight text-on-iron">{title}</h1>
          <p className="text-body-lg text-on-iron-muted">{description}</p>
          <Link
            href={backHref}
            className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-on-iron/30 px-5 font-semibold text-on-iron transition-colors duration-fast hover:border-on-iron/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
          >
            {backLabel}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
