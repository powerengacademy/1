'use client';

import { useRouter } from 'next/navigation';
import { MasteryGrid, type MasteryGridProps } from './mastery-grid';

/**
 * MasteryGridDrillable — thin client wrapper that wires router navigation to the
 * MasteryGrid's onDrill callback. Lets the dashboard server component render the
 * MasteryGrid without importing useRouter directly.
 */
export function MasteryGridDrillable(props: Omit<MasteryGridProps, 'onDrill'>) {
  const router = useRouter();
  return (
    <MasteryGrid
      {...props}
      onDrill={(objectiveId) => router.push(`/learn/${objectiveId}`)}
    />
  );
}
