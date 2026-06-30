'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';

/** Sentinel for the default "all topics / adaptive" pool (no ?topic in the URL). */
const ALL = 'all';

export interface TopicOption {
  /** Topic id; matches a question's `topicId` and the `?topic=` query param. */
  id: string;
  /** Human title for the unit/topic. */
  title: string;
}

export interface TopicPickerProps {
  /** Units/topics in the current class that actually have servable questions. */
  topics: TopicOption[];
  /** Currently active topic id (from `?topic=`), or undefined for the adaptive pool. */
  activeTopicId?: string;
}

/**
 * Optional unit/topic picker for adaptive practice (CLAUDE.md §5.4). Lets the
 * learner narrow practice to ONE syllabus unit instead of the auto-selected
 * adaptive pool — without changing the engine. Selecting a topic navigates to
 * `/practice?topic=<id>` (the page already scopes the pool to it); "All topics"
 * clears the param and restores the weak-area adaptive default.
 *
 * Navigation-based (not client-only state) so the choice survives a refresh and
 * shares the same server-rendered scoping the path/coach "drill this" links use.
 */
export function TopicPicker({ topics, activeTopicId }: TopicPickerProps) {
  const router = useRouter();
  const value = activeTopicId ?? ALL;

  function onChange(next: string) {
    if (next === ALL) {
      router.push('/practice');
    } else {
      router.push(`/practice?topic=${encodeURIComponent(next)}`);
    }
  }

  // Nothing to scope to (e.g. the demo set has a single topic, or none) — hide
  // the control rather than offer a no-op choice.
  if (topics.length < 2) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-surface-2 px-4 py-2.5">
      <label
        htmlFor="practice-topic"
        className="font-mono text-micro uppercase tracking-wide text-text-muted"
      >
        Drill an objective
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          id="practice-topic"
          className="w-64 bg-surface-1"
          aria-label="Choose an objective to practice"
        >
          <SelectValue placeholder="All objectives (adaptive)" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All objectives (adaptive)</SelectItem>
          {topics.map((t) => (
            <SelectItem key={t.id} value={t.id}>
              {t.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
