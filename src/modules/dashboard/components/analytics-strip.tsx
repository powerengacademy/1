import { Card, Stat } from '@/components/ui';
import type { DashboardData } from '../data';

/**
 * AnalyticsStrip — the instrument-panel readouts (CLAUDE.md §5.7, §5.14). A row
 * of key learning metrics: overall mastery, topics mastered, questions answered,
 * exam simulations + best score. Pure server component.
 */
export function AnalyticsStrip({ data }: { data: DashboardData }) {
  const { learnerState, masteredCount, topics, totalQuestions, examAttemptCount, bestExamScore } =
    data;

  return (
    <Card as="section" aria-label="Learning analytics">
      <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
        <Stat
          value={`${Math.round(learnerState.averageMastery)}%`}
          label="Overall mastery"
          tone="amber"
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
