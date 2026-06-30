'use client';

import { useRouter } from 'next/navigation';
import { ExamMap, type ExamMapObjective, type ExamMapProps } from './exam-map';

/**
 * ExamMapDrillable — thin client wrapper that wires router navigation to the
 * ExamMap's onDrill callback. Lets the dashboard server component render the
 * ExamMap without importing useRouter directly.
 */
export function ExamMapDrillable(
  props: Omit<ExamMapProps, 'onDrill'> & { drillPath?: string },
) {
  const router = useRouter();
  const { drillPath = '/practice', ...rest } = props;
  return (
    <ExamMap
      {...rest}
      onDrill={(objectiveId) => router.push(`${drillPath}?topic=${objectiveId}`)}
    />
  );
}

export type { ExamMapObjective };
