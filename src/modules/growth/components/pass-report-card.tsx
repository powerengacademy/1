'use client';

import * as React from 'react';
import { Button, Card, Input } from '@/components/ui';
import { reportError } from '@/lib/monitoring/report';
import { CLASS_LEVELS, type ClassLevel } from '@/contracts';
import { reportExamResult } from '../actions';
import type { PassReportState } from '../pass-report';

const NETWORK_FAILURE: PassReportState = {
  ok: false,
  error: "We couldn't reach the server. Check your connection and try again.",
};

export interface PassReportCardProps {
  /** Prefill the class from the learner's profile. */
  defaultClassLevel?: ClassLevel;
  /** Prefill the exam date from the learner's profile. */
  defaultExamDate?: string | null;
  className?: string;
}

/**
 * "Wrote your exam? Tell us how it went." — the north-star capture surface.
 * Honest by design: we say plainly that we only publish results we can verify,
 * so a learner never feels their answer is being spun. Submits to the
 * `reportExamResult` server action and acknowledges with a warm thank-you.
 */
export function PassReportCard({
  defaultClassLevel = '4th',
  defaultExamDate,
  className,
}: PassReportCardProps) {
  const [pending, setPending] = React.useState(false);
  const [result, setResult] = React.useState<PassReportState | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Guard re-entry: the form is noValidate, so Enter in a field could re-fire
    // this while a request is in flight and write a DUPLICATE pass_report (the
    // north-star metric). Never submit twice.
    if (pending) return;
    const form = e.currentTarget;
    setPending(true);
    setResult(null);
    try {
      const res = await reportExamResult(new FormData(form));
      setResult(res);
      if (res.ok) form.reset();
    } catch (err) {
      reportError(err, { boundary: 'pass-report-card' });
      setResult(NETWORK_FAILURE);
    } finally {
      setPending(false);
    }
  }

  if (result?.ok) {
    return (
      <Card padding="lg" className={className}>
        <div className="flex flex-col gap-2">
          <h2 className="font-serif text-card-h3 font-semibold text-text">
            Thank you — that means a lot.
          </h2>
          <p className="text-body text-text-secondary">
            Your result is recorded. Real outcomes from learners like you are how we earn an honest,
            published pass rate — never a number we haven&apos;t verified.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card padding="lg" className={className}>
      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-1.5">
          <h2 className="font-serif text-card-h3 font-semibold text-text">
            Wrote your exam? Tell us how it went.
          </h2>
          <p className="text-body-sm text-text-secondary">
            Your real result is the only metric that matters here. We only ever publish pass rates we
            can verify — your report is private until then.
          </p>
        </div>

        {/* Outcome — the one required field. */}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-body-sm font-medium text-text">How did it go?</legend>
          <div className="flex flex-wrap gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-btn border border-border px-4 py-2.5 text-body has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
              <input type="radio" name="passed" value="true" required className="accent-accent" />
              <span>I passed</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-btn border border-border px-4 py-2.5 text-body has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
              <input type="radio" name="passed" value="false" required className="accent-accent" />
              <span>Not this time</span>
            </label>
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-body-sm font-medium text-text">Class</span>
            <select
              name="classLevel"
              defaultValue={defaultClassLevel}
              className="h-11 rounded-btn border border-border bg-surface-1 px-3 text-body text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {CLASS_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl} Class
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-body-sm font-medium text-text">Exam date (optional)</span>
            <Input type="date" name="examDate" defaultValue={defaultExamDate ?? undefined} />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-body-sm font-medium text-text">Your score, if you know it (optional)</span>
          <Input type="number" name="score" min={0} max={100} inputMode="numeric" placeholder="e.g. 72" />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-body-sm font-medium text-text">Anything you want us to know? (optional)</span>
          <textarea
            name="notes"
            rows={3}
            maxLength={1000}
            placeholder="What was tough, what helped, what we could do better."
            className="rounded-btn border border-border bg-surface-1 px-3 py-2 text-body text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </label>

        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>
            {pending ? 'Sending…' : 'Send my result'}
          </Button>
          <p aria-live="polite" role="status" className="min-h-5 text-body-sm">
            {result && !result.ok && <span className="text-danger">{result.error}</span>}
          </p>
        </div>
      </form>
    </Card>
  );
}
