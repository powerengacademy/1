'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';

/** Sentinel for the default "all units / adaptive" pool (no ?unit in the URL). */
const ALL = 'all';

export interface TopicOption {
  /** PanGlobal unit (section) id; matches the `?unit=` query param. */
  id: string;
  /** The unit title as PanGlobal names it. */
  title: string;
  /** Group header: "Paper {code}". Optional so callers degrade gracefully. */
  group?: string;
}

export interface TopicPickerProps {
  /** PanGlobal units in the current class that actually have servable questions. */
  topics: TopicOption[];
  /** Currently active unit id (from `?unit=`), or undefined for the adaptive pool. */
  activeTopicId?: string;
}

/**
 * The drill picker (CLAUDE.md §5.4): PanGlobal UNITS grouped by paper —
 * exactly the paper + unit structure of the real syllabus (founder). Selecting
 * a unit navigates to `/practice?unit=<id>` (the page scopes the pool to that
 * unit's objectives); "All units" restores the weak-area adaptive default.
 *
 * Navigation-based (not client-only state) so the choice survives a refresh and
 * shares the same server-rendered scoping the path/coach "drill this" links use.
 */
export function TopicPicker({ topics, activeTopicId }: TopicPickerProps) {
  const router = useRouter();
  // Same picker serves /practice (paper platform) and /bank/practice (bank console).
  const base = usePathname() ?? '/practice';
  const value = activeTopicId ?? ALL;

  function onChange(next: string) {
    if (next === ALL) {
      router.push(base);
    } else {
      router.push(`${base}?unit=${encodeURIComponent(next)}`);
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
        Drill a unit
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          id="practice-topic"
          className="w-64 bg-surface-1"
          aria-label="Choose a unit to practice"
        >
          <SelectValue placeholder="All units (adaptive)" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All units (adaptive)</SelectItem>
          {/* Grouped under "Paper {code}" headers; ungrouped options (no
              syllabus context available) list flat below. */}
          {topics
            .filter((t) => !t.group)
            .map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.title}
              </SelectItem>
            ))}
          {Array.from(
            topics.reduce((m, t) => {
              if (!t.group) return m;
              const list = m.get(t.group) ?? [];
              list.push(t);
              m.set(t.group, list);
              return m;
            }, new Map<string, TopicOption[]>()),
          ).map(([group, items]) => (
            <SelectGroup key={group}>
              <SelectLabel>{group}</SelectLabel>
              {items.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
