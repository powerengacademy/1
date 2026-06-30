import { Card, Stat } from '@/components/ui';
import { masteryTone } from '@/contracts';
import type { DashboardData } from '../data';

/** masteryTone band → Stat tone, so "Overall mastery" carries one consistent
 *  meaning (green when exam-ready, amber when low) instead of a hardcoded amber. */
const MASTERY_STAT_TONE = {
  good: 'success',
  mid: 'amber',
  low: 'amber',
  empty: 'default',
} as const;

/**
 * AnalyticsStrip — the instrument-panel readouts (CLAUDE.md §5.7, §5.14). A row
 * of key learning metrics: overall mastery, topics mastered, questions answered,
 * exam simulations + best score. Pure server component.
 *
 * `overallMastery` is the page-computed canonical integer (single rounding),
 * shared with the ClimbSummary gauge so the two readouts never disagree.
 */
export function AnalyticsStrip({
  data,
  overallMastery,
}: {
  data: DashboardData;
  overallMastery: number;
}) {
  const { masteredCount, topics, totalQuestions, examAttemptCount, bestExamScore } = data;

  return (
    <Card as="section" aria-label="Learning analytics">
      <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
        <Stat
          value={`${overallMastery}%`}
          label="Overall mastery"
          tone={MASTERY_STAT_TONE[masteryTone(overallMastery)]}
        />
        <Stat
          value={`${masteredCount}/${topics.length}`}
          label="Objectives mastered"
          tone="default"
        />
        <Stat value={totalQuestions} label="Questions answered" tone="default" />
        <Stat value={examAttemptCount} label="Exam simulations" tone="default" />
        <Stat
          value={bestExamScore === null ? '—' : `${bestExamScore}%`}
          label="Best sim score"
          tone={bestExamScore !== null && bestExamScore >= 65 ? 'live' : 'default'}
        />
      </dl>
    </Card>
  );
}
