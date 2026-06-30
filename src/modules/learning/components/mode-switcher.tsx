'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';

export type LessonMode = 'learn' | 'read' | 'cards';

const MODES: { value: LessonMode; label: string }[] = [
  { value: 'learn', label: 'Learn' },
  { value: 'read', label: 'Read' },
  { value: 'cards', label: 'Cards' },
];

interface ModeSwitcherProps {
  objectiveId: string;
  currentMode: LessonMode;
  /** Whether this is a not-yet-mastered objective (triggers the "use guided" nudge). */
  isNotMastered?: boolean;
}

/**
 * ModeSwitcher — the 3-segment Learn · Read · Cards control (Part 7.0 of the
 * spec). Switches via URL query param `?mode=...`. The recommended mode (Learn
 * for unmastered objectives) carries an indigo dot. Read/Cards on an unmastered
 * objective surface the honest nudge but don't block the learner.
 */
export function ModeSwitcher({ objectiveId, currentMode, isNotMastered }: ModeSwitcherProps) {
  return (
    <div className="flex items-center gap-0.5 rounded-lg bg-surface-2 p-0.5" role="group" aria-label="Learning mode">
      {MODES.map(({ value, label }) => {
        const isActive = currentMode === value;
        const isRecommended = value === 'learn' && isNotMastered;
        const href =
          value === 'learn'
            ? `/learn/${objectiveId}`
            : `/learn/${objectiveId}?mode=${value}`;
        return (
          <Link
            key={value}
            href={href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'relative flex min-h-[44px] items-center gap-1 rounded-md px-4 text-label font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1',
              isActive
                ? 'bg-surface-1 text-text shadow-card'
                : 'text-text-secondary hover:text-text',
            )}
          >
            {isRecommended && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-accent"
                aria-hidden="true"
              />
            )}
            {label}
          </Link>
        );
      })}
    </div>
  );
}
