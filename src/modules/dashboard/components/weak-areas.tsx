import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, ProgressBar, Badge } from '@/components/ui';
import { masteryTone } from '@/contracts';
import type { TopicMastery } from '../mastery';

const TONE_BADGE = {
  good: 'live',
  mid: 'amber',
  low: 'amber',
  empty: 'neutral',
} as const;

/**
 * WeakAreas — weakest-topic shortcuts (CLAUDE.md §5.7, §6). Lists the lowest-
 * mastery topics with a quick "drill" link so the learner can act on the gap.
 * Pure server component.
 */
export function WeakAreas({ topics }: { topics: TopicMastery[] }) {
  return (
    <Card as="section" aria-labelledby="weak-areas-heading">
      <CardHeader>
        <CardTitle id="weak-areas-heading">Weak areas</CardTitle>
        <CardDescription>Your lowest gauges — close these first.</CardDescription>
      </CardHeader>

      {topics.length === 0 ? (
        <p className="text-sub text-text-secondary">
          No objectives to chart yet. Take the diagnostic to find your weak areas.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {topics.map((t) => (
            <li key={t.topicId} className="flex flex-col gap-1.5">
              <Link
                href={`/practice?topic=${t.topicId}`}
                className="group flex min-h-11 items-center justify-between gap-3 py-2 text-body font-medium text-text hover:text-accent focus-visible:outline-none focus-visible:underline"
              >
                <span>{t.title}</span>
                <span className="flex shrink-0 items-center gap-2.5">
                  <Badge tone={TONE_BADGE[masteryTone(t.score)]} mono>
                    {Math.round(t.score)}%
                  </Badge>
                  {/* Visible steering affordance — these rows are the dashboard's
                      whole point (insight → action), so they must READ clickable,
                      not just be clickable on hover. */}
                  <span className="inline-flex items-center gap-1 font-sans text-label font-semibold uppercase tracking-wide text-accent">
                    Drill
                    <ArrowRight
                      size={13}
                      aria-hidden="true"
                      className="transition-transform duration-fast group-hover:translate-x-0.5"
                    />
                  </span>
                </span>
              </Link>
              <ProgressBar value={t.score} label={`${t.title} mastery`} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
