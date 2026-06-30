import type { Metadata } from 'next';
import { SectionHeading } from '@/components/ui';
import { loadDueQueue } from '@/modules/practice/data/srs';
import { ReviewRunner } from './review-runner';
import { loadAnyAccess } from '@/modules/payments/access';
import { UpgradeWall } from '@/modules/payments/components/upgrade-wall';

export const metadata: Metadata = {
  title: 'Review',
  description:
    'Spaced-repetition review — work your due-today queue and let SM-2 scheduling lock knowledge into long-term memory.',
};

// Per-user due-today queue (reads the session) — render per request.
export const dynamic = 'force-dynamic';

/**
 * Spaced-repetition review (CLAUDE.md §5.6). Server component loads the due-today
 * SRS queue (real cards, or the demo fallback) and hands it to the review session
 * runner, which drives the SM-2 scheduler on each self-rating.
 */
export default async function ReviewPage() {
  // Paywall (free = first lesson only). Gate before loading the SRS queue.
  if (!(await loadAnyAccess())) {
    return (
      <UpgradeWall
        feature="Spaced-repetition review"
        reason="Your spaced-repetition review queue is part of a paid plan. Unlock a plan to lock knowledge into long-term memory with SM-2 scheduling."
      />
    );
  }
  const { cards, topicTitles, isSample } = await loadDueQueue();

  return (
    <div className="flex flex-col gap-8">
      <SectionHeading
        as="h1"
        eyebrow="Review"
        title="Due today"
        sub="Retrieval practice on a spaced schedule. Recall each card, rate how it went, and SM-2 sets the next interval."
      />
      <ReviewRunner cards={cards} topicTitles={topicTitles} isSample={isSample} />
    </div>
  );
}
