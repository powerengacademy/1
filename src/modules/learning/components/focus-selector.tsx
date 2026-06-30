'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Card, toast } from '@/components/ui';
import { setFocusedPaper } from '../focus-actions';
import type { FocusOption } from '../focus';

/**
 * FocusSelector — pick which paper you're working toward (Wave 2 #6). Renders
 * nothing when the class has fewer than two papers (nothing to focus). Switching
 * is free and never affects another paper's progress; on success it refreshes so
 * the learning home + readiness re-scope to the chosen paper.
 */
export function FocusSelector({
  options,
  current,
}: {
  options: FocusOption[];
  current: string | null;
}) {
  const router = useRouter();
  const [value, setValue] = React.useState<string>(current ?? '');
  const [pending, setPending] = React.useState(false);

  if (options.length < 2) return null;

  async function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = e.target.value || null;
    const prev = value;
    setValue(e.target.value);
    setPending(true);
    try {
      const res = await setFocusedPaper(next);
      if (res.ok) {
        router.refresh();
      } else {
        setValue(prev);
        toast.error(res.error ?? 'Could not change your focus.');
      }
    } catch {
      setValue(prev);
      toast.error('Could not change your focus.');
    } finally {
      setPending(false);
    }
  }

  return (
    <Card as="section" aria-labelledby="focus-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="focus-heading" className="font-serif text-card-h3 font-semibold text-text">
          Focused paper
        </h2>
        <p className="text-body-sm text-text-secondary">
          Choose the paper you&apos;re working toward. Your progress on every other paper is saved and
          untouched — switch back anytime.
        </p>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="sr-only">Focused paper</span>
        <select
          value={value}
          onChange={onChange}
          disabled={pending}
          className="h-11 rounded-btn border border-border bg-surface-1 px-3 text-body text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
        >
          <option value="">Whole class (all papers)</option>
          {options.map((o) => (
            <option key={o.paperId} value={o.paperId}>
              Paper {o.code} — {o.title}
            </option>
          ))}
        </select>
      </label>
    </Card>
  );
}
