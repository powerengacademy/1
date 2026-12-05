import type { Metadata } from 'next';
import {
  chunkIntoSets,
  loadDueForecast,
  loadDueQueue,
  REVIEW_SET_SIZE,
} from '@/modules/practice/data/srs';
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
  // The forecast loads in parallel and is fail-soft (null on any hiccup) — the
  // queue never waits on it beyond this Promise.all, and it never errors render.
  const [{ cards, topicTitles, isSample, loadError }, forecast] = await Promise.all([
    loadDueQueue(),
    loadDueForecast(),
  ]);
  // The queue arrives priority-ordered (weakest cards first); serve it in sets
  // with a checkpoint between them so a backlog never lands as one giant run.
  const sets = chunkIntoSets(cards, REVIEW_SET_SIZE);

  return (
    <div className="flex flex-col gap-6">
      {/* The runner owns all visuals (shift briefing + flow chamber). */}
      <h1 className="sr-only">Review — due today</h1>
      <ReviewRunner
        sets={sets}
        topicTitles={topicTitles}
        isSample={isSample}
        loadError={loadError}
        forecast={forecast}
        serveKey={globalThis.crypto.randomUUID()}
      />
    </div>
  );
}
