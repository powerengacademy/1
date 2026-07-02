import Link from 'next/link';
import { Button, GaugeDial } from '@/components/ui';
import { controlBandModel, type ControlBandInput } from '../control-band';

/**
 * ControlBand — the dashboard's cast-iron hero (Direction A "Full Heat",
 * founder-picked 2026-07-01). The room behind the marketing hero's door: the
 * signature gauge docked on iron, a narrative headline derived from real state,
 * the three load-bearing counts, and ONE unmissable action. Pure server
 * component; all copy comes from the tested controlBandModel.
 */

const ACTION_META: Record<ReturnType<typeof controlBandModel>['state'], string> = {
  fresh: 'A few minutes, untimed — every dial on this panel calibrates from it.',
  under: 'Built from your lowest gauges — weakest area first, then your due reviews.',
  above: 'Full-length and timed, no feedback until you submit — exactly like the real sitting.',
  ready: 'Reviews due today keep the needle from decaying while you wait for exam day.',
};

export interface ControlBandProps {
  input: ControlBandInput;
  /** e.g. "Paper 4A" — the band's eyebrow context. */
  paperLabel: string | null;
  counts: { mastery: number; mastered: number; total: number };
  strip: { streak: number; longest: number; questions: number; sims: number; best: number | null };
}

export function ControlBand({ input, paperLabel, counts, strip }: ControlBandProps) {
  const model = controlBandModel(input);
  const fresh = model.state === 'fresh';
  const readiness = Math.round(input.readiness);

  return (
    <section
      aria-labelledby="control-band-heading"
      className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
    >
      <div className="p-6 md:p-8">
        <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
          <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
          Control room{paperLabel ? ` — ${paperLabel}` : ''}
        </p>

        <div className="mt-6 grid items-center gap-8 lg:grid-cols-[auto_1fr] xl:grid-cols-[auto_1fr_320px]">
          {/* The signature instrument, docked on iron as a raised paper panel —
              the same instrument-card language as the marketing hero. */}
          <div className="mx-auto w-fit rounded-2xl bg-surface-1 px-6 pb-4 pt-5 text-text shadow-lg">
            <GaugeDial
              value={fresh ? 0 : readiness}
              size={176}
              zoneMode="readiness"
              aria-label={
                fresh ? 'Readiness: first reading pending' : `Readiness ${readiness} of 100 marks`
              }
            />
            <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary">
              {fresh ? 'First reading pending' : `${readiness} of 100 marks · readiness`}
            </p>
          </div>

          <div>
            <h2
              id="control-band-heading"
              className="max-w-[22ch] font-serif text-[30px] font-semibold leading-[1.08] tracking-tight text-on-iron sm:text-[36px] xl:text-[40px] [text-wrap:balance]"
            >
              {model.headline.lead}
              {model.headline.em && (
                <em className="not-italic text-accent-bright">{model.headline.em}</em>
              )}
              {model.headline.tail}
            </h2>
            <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
              {model.sub}
            </p>

            <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
              <div>
                <dd
                  className={`font-mono text-2xl font-semibold ${
                    input.daysUntilExam !== null ? 'text-accent-bright' : 'text-on-iron'
                  }`}
                >
                  {input.daysUntilExam !== null ? input.daysUntilExam : '—'}
                </dd>
                <dt className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                  Days to exam
                </dt>
              </div>
              <div>
                <dd className="font-mono text-2xl font-semibold">
                  {counts.mastery}
                  <span className="text-base text-on-iron-muted">%</span>
                </dd>
                <dt className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                  Overall mastery
                </dt>
              </div>
              <div>
                <dd className="font-mono text-2xl font-semibold">
                  {counts.mastered}
                  <span className="text-base text-on-iron-muted">/{counts.total}</span>
                </dd>
                <dt className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                  Objectives
                </dt>
              </div>
            </dl>

            {model.showSetDate && (
              <Link
                href="/account"
                className="mt-4 inline-flex min-h-11 items-center font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron"
              >
                Set your exam date →
              </Link>
            )}
          </div>

          {/* The steering wheel — one action, unmissable. */}
          <div className="rounded-xl border border-on-iron/15 bg-on-iron/5 p-5">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-on-iron-muted">
              Next best action
            </h3>
            <Button asChild size="lg" fullWidth className="mt-3">
              <Link href={model.cta.href}>{model.cta.label}</Link>
            </Button>
            <p className="mt-3 font-mono text-xs leading-relaxed text-on-iron-muted">
              {ACTION_META[model.state]}
            </p>
          </div>
        </div>
      </div>

      {/* Engraved readout strip. */}
      <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 lg:grid-cols-4">
        <StripCell label="Streak">
          {strip.streak > 0 ? `${strip.streak} day${strip.streak === 1 ? '' : 's'}` : '—'}
          {strip.longest > strip.streak ? (
            <span className="text-on-iron-muted"> · best {strip.longest}</span>
          ) : null}
        </StripCell>
        <StripCell label="Questions answered">{strip.questions.toLocaleString('en-CA')}</StripCell>
        <StripCell label="Exam simulations">{strip.sims}</StripCell>
        <StripCell label="Best sim">{strip.best === null ? '—' : `${strip.best}%`}</StripCell>
      </dl>

      {/* The band's bottom edge is a linear readiness readout — heat fills as
          the needle climbs. Decorative (the gauge above is the reading). */}
      <div aria-hidden="true" className="h-[3px] bg-iron-700">
        <div
          className="h-full bg-accent-bright"
          style={{ width: `${Math.min(100, Math.max(0, fresh ? 0 : readiness))}%` }}
        />
      </div>
    </section>
  );
}

function StripCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-on-iron/10 px-6 py-3.5 first:border-t-0 lg:border-t-0 lg:[&+&]:border-l lg:[&+&]:border-on-iron/10">
      <dt className="sr-only">{label}</dt>
      <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
        {label} <span className="font-semibold normal-case tracking-normal text-on-iron">{children}</span>
      </dd>
    </div>
  );
}
