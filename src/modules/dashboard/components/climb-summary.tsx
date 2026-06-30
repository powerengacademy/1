import { Card, CardHeader, CardTitle, CardDescription, GaugeDial } from '@/components/ui';
import type { ClimbFraming } from '../climb';

const SEGMENTS = [
  { key: 'mastered', label: 'Mastered', className: 'bg-success' },
  { key: 'inProgress', label: 'In progress', className: 'bg-accent' },
  { key: 'notStarted', label: 'Not started', className: 'bg-surface-2' },
] as const;

/**
 * ClimbSummary — the progress view's hero (cold-user audit: climb, not cliff).
 * Replaces the wall of ~107 mostly-red gauges with ONE signature pressure dial
 * (overall mastery) + a persona-tuned headline and a stacked distribution that
 * leads with what's been CLIMBED. Per-objective detail lives on the Class Home
 * curriculum map, so nothing is lost. Pure server component.
 */
export function ClimbSummary({
  climb,
  averageMastery,
}: {
  climb: ClimbFraming;
  averageMastery: number;
}) {
  const counts: Record<(typeof SEGMENTS)[number]['key'], number> = {
    mastered: climb.mastered,
    inProgress: climb.inProgress,
    notStarted: climb.notStarted,
  };
  const denom = Math.max(1, climb.total);

  return (
    <Card as="section" aria-labelledby="climb-heading" className="flex flex-col gap-6">
      <CardHeader>
        <CardTitle id="climb-heading">Your climb</CardTitle>
        <CardDescription>{climb.message}</CardDescription>
      </CardHeader>

      {climb.total === 0 ? (
        <p className="text-sub text-text-secondary">
          Your mastery fills in here as your course content arrives and you start practicing.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-6">
            <GaugeDial value={averageMastery} label="Overall mastery" size={120} />
            <div className="flex flex-col gap-1">
              <p className="font-serif text-h3 font-semibold text-text">{climb.headline}</p>
              <p className="text-body text-text-secondary">
                <span className="font-semibold text-text">{climb.mastered}</span> of {climb.total}{' '}
                objectives mastered
              </p>
              {climb.nextMilestone && (
                <p className="font-mono text-label uppercase tracking-label text-text-muted">
                  Next: {climb.nextMilestone.label} — {climb.nextMilestone.remaining} to go
                </p>
              )}
            </div>
          </div>

          {/* Distribution — leads with the climbed segment, not a wall of red. */}
          <div className="flex flex-col gap-3">
            <div
              className="flex h-3 overflow-hidden rounded-full bg-surface-2"
              role="img"
              aria-label={`${climb.mastered} mastered, ${climb.inProgress} in progress, ${climb.notStarted} not started, of ${climb.total} objectives`}
            >
              {SEGMENTS.map((seg) => {
                const n = counts[seg.key];
                if (n <= 0) return null;
                return (
                  <div
                    key={seg.key}
                    className={seg.className}
                    style={{ width: `${(n / denom) * 100}%` }}
                  />
                );
              })}
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {SEGMENTS.map((seg) => (
                <li
                  key={seg.key}
                  className="flex items-center gap-2 text-label text-text-secondary"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${seg.className}`}
                    aria-hidden="true"
                  />
                  {seg.label}
                  <span className="font-mono text-text">{counts[seg.key]}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </Card>
  );
}
