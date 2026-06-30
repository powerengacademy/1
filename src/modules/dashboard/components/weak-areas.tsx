import Link from 'next/link';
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
              <div className="flex items-center justify-between gap-3">
                <Link
                  href={`/practice?topic=${t.topicId}`}
                  className="text-label font-medium text-text hover:text-accent focus-visible:outline-none focus-visible:underline"
                >
                  {t.title}
                </Link>
                <Badge tone={TONE_BADGE[masteryTone(t.score)]} mono>
                  {Math.round(t.score)}%
                </Badge>
              </div>
              <ProgressBar value={t.score} label={`${t.title} mastery`} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
