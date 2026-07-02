'use client';

import * as React from 'react';
import { Card, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui';

type StudyDayEntry = { day: string; questionsAnswered: number };

/** 4 fill levels by questionsAnswered. */
function fillLevel(q: number): 0 | 1 | 2 | 3 {
  if (q === 0) return 0;
  if (q <= 5) return 1;
  if (q <= 15) return 2;
  return 3;
}

// Colors use CSS design tokens — avoid hardcoded hex so theme changes propagate.
const FILL_CLASSES = [
  'bg-surface-2',
  'bg-accent/20',
  'bg-accent/50',
  'bg-accent',
] as const;

function cellLabel(day: string, q: number): string {
  const d = new Date(`${day}T00:00:00`);
  const dateStr = d.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
  if (q === 0) return `${dateStr} — no study`;
  return `${dateStr} — ${q} question${q === 1 ? '' : 's'}`;
}

function momentumCopy(activeDays: number): string {
  if (activeDays === 0) return "Today's a great day to start the next 30.";
  return `You've studied ${activeDays} of the last 30 days. That's real momentum — keep it rolling.`;
}

/**
 * 30-day study activity grid (no streaks, no shame). Four fill levels map to
 * question volume. Tooltip on hover shows the date + count. Copy acknowledges
 * effort without attaching identity to consistency.
 */
export function StudyLog({ days }: { days: StudyDayEntry[] }) {
  // Build a 30-day series ending today, oldest→newest (left→right).
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const byDay = new Map(days.map((d) => [d.day, d.questionsAnswered]));

  const cells: { day: string; q: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    cells.push({ day: iso, q: byDay.get(iso) ?? 0 });
  }

  const activeDays = cells.filter((c) => c.q > 0).length;
  const todayIso = cells[cells.length - 1]?.day;

  return (
    <TooltipProvider delayDuration={200}>
      <Card as="section" aria-label="Study activity" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-sans text-body font-semibold text-text">
            Your last 30 days
          </span>
        </div>

        {/* FIXED-size cells (sweep #3): `repeat(6, 1fr)` + aspect-square scaled
            each day to 1/6 of the content width — ~330px grey squares in a
            ~1,700px-tall wall on desktop. A contribution strip reads at ~28px. */}
        <div
          className="grid w-fit gap-1.5"
          style={{ gridTemplateColumns: 'repeat(6, 1.75rem)' }}
          role="img"
          aria-label="30-day study activity"
        >
          {cells.map(({ day, q }) => {
            const level = fillLevel(q);
            const fillClass = FILL_CLASSES[level];
            const isToday = day === todayIso;
            return (
              <Tooltip key={day}>
                <TooltipTrigger asChild>
                  <div
                    className={[
                      'h-7 w-7 rounded-sm transition-opacity hover:opacity-80',
                      fillClass,
                      isToday ? 'ring-2 ring-accent ring-offset-1' : '',
                    ].join(' ')}
                    tabIndex={-1}
                    aria-label={cellLabel(day, q)}
                  />
                </TooltipTrigger>
                <TooltipContent>
                  <span className="font-mono text-micro">{cellLabel(day, q)}</span>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        <p className="text-label text-text-secondary">{momentumCopy(activeDays)}</p>
      </Card>
    </TooltipProvider>
  );
}
