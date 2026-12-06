'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { setBankExamDate, type BankActionState } from '@/modules/bank/actions';

function Save() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-11 shrink-0 border-[1.5px] border-ls-ink px-4 text-[15px] font-semibold hover:bg-ls-ink hover:text-ls-paper disabled:opacity-60"
    >
      {pending ? 'Saving…' : 'Save'}
    </button>
  );
}

/** One field: when do you write? Drives the countdown and the daily pace. */
export function ExamDateForm({ defaultValue, label = 'When do you write?' }: { defaultValue?: string | null; label?: string } = {}) {
  const [state, action] = useFormState<BankActionState, FormData>(setBankExamDate, { ok: true });
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <label htmlFor="exam-date" className="text-[15px] font-medium">
        {label}
      </label>
      <input
        id="exam-date"
        name="examDate"
        type="date"
        required
        defaultValue={defaultValue ?? undefined}
        className="readout h-11 border border-ls-ink/60 bg-ls-paper px-3 text-[14px]"
      />
      <Save />
      {state.ok && state.saved && (
        <p role="status" className="w-full text-[14px] text-ls-graphite">
          Saved.
        </p>
      )}
      {!state.ok && state.error && (
        <p role="alert" className="w-full text-[14px] text-ls-pen">
          {state.error}
        </p>
      )}
    </form>
  );
}
