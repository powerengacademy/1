import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardDescription, GaugeDial, Badge } from '@/components/ui';
import type { TopicMastery } from '../mastery';

/**
 * MasteryWall — the brand-signature gauge wall (CLAUDE.md §3, §5.7). One analog
 * pressure-gauge dial per topic, in syllabus order, each linking to drill that
 * topic. Pure server component. Empty content renders a graceful invitation.
 */
export function MasteryWall({ topics }: { topics: TopicMastery[] }) {
  return (
    <Card as="section" aria-labelledby="mastery-wall-heading">
      <CardHeader>
        <CardTitle id="mastery-wall-heading">Objective mastery</CardTitle>
        <CardDescription>
          Your pressure reading per objective. Tap a gauge to drill it with the instructor.
        </CardDescription>
      </CardHeader>

      {topics.length === 0 ? (
        <p className="text-sub text-text-secondary">
          No syllabus objectives yet. Once your course content is available, a mastery gauge for
          each objective appears here.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {topics.map((t) => (
            <li key={t.topicId}>
              <Link
                href={`/tutor?topic=${t.topicId}`}
                className="flex flex-col items-center gap-2 rounded-lg p-3 text-center transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <GaugeDial value={t.score} label={t.title} size={92} />
                <span className="line-clamp-2 text-label font-medium text-text">{t.title}</span>
                {!t.practiced && (
                  <Badge tone="neutral" mono>
                    Not started
                  </Badge>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
