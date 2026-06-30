'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { useFormState, useFormStatus } from 'react-dom';
import { Flag } from 'lucide-react';
import {
  Button,
  Callout,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui';
import { submitContentReport, type ReportState } from '@/modules/feedback/actions';

const initial: ReportState = { ok: true, message: '' };

function PendingSubmit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending} disabled={pending} className="min-h-[44px]">
      Send report
    </Button>
  );
}

/**
 * "Report a problem" — the per-lesson / per-question oversight control. Captures
 * the item id + the learner's note + the current route into the review queue.
 * Keyboard-operable, AA-contrast, >=44px targets (the Dialog traps focus).
 */
export function ReportProblem({
  kind,
  itemId,
  itemRef,
  label = 'Report a problem',
}: {
  kind: 'lesson' | 'question' | 'other';
  itemId?: string;
  itemRef?: string;
  label?: string;
}) {
  const pathname = usePathname();
  const [state, action] = useFormState(submitContentReport, initial);
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-label text-text-muted underline-offset-4 transition-colors hover:text-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report a problem</DialogTitle>
          <DialogDescription>
            Spotted an error in this {kind}? Tell us what&apos;s wrong and our reviewers will take a
            look. Your feedback helps keep the bank accurate.
          </DialogDescription>
        </DialogHeader>

        {state.ok && state.message ? (
          <Callout tone="live" role="status">
            {state.message}
          </Callout>
        ) : (
          <form action={action} className="flex flex-col gap-3">
            <input type="hidden" name="kind" value={kind} />
            {itemId && <input type="hidden" name="itemId" value={itemId} />}
            {itemRef && <input type="hidden" name="itemRef" value={itemRef} />}
            <input type="hidden" name="route" value={pathname ?? ''} />
            <label className="flex flex-col gap-1">
              <span className="font-mono text-label font-semibold uppercase tracking-label text-text-secondary">
                What&apos;s the problem?
              </span>
              <textarea
                name="note"
                required
                minLength={4}
                rows={4}
                className="rounded-md border border-border bg-surface-1 px-3 py-2 text-body text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                placeholder="e.g. The marked answer looks wrong because…"
              />
            </label>
            {state.ok === false && (
              <Callout tone="fault" role="alert">
                {state.error}
              </Callout>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="ghost" className="min-h-[44px]">
                  Cancel
                </Button>
              </DialogClose>
              <PendingSubmit />
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
