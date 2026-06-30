'use client';

import { useFormState } from 'react-dom';
import { Callout, Input } from '@/components/ui';
import type { Profile } from '@/contracts';
import { updateProfile, type ActionState } from '../actions';
import { SubmitButton } from './submit-button';

const initial: ActionState = { ok: true };

/**
 * Account profile editor — view/update name, exam date, goal. The learner's class
 * is no longer managed here (the stale "target class" select was removed); courses
 * are managed in the "My Courses" surface on the account page. updateProfile only
 * writes target_class when provided, so omitting it here preserves the existing
 * value — this form never clears or changes the learner's class.
 */
export function AccountForm({ profile, email }: { profile: Profile; email: string }) {
  const [state, action] = useFormState(updateProfile, initial);

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state.ok === false && (
        <Callout tone="fault" role="alert">
          {state.error}
        </Callout>
      )}
      {state.ok && state.message && (
        <Callout tone="live" role="status">
          {state.message}
        </Callout>
      )}

      <Input label="Email" type="email" value={email} disabled readOnly hint="Email is managed by your sign-in." />
      <Input label="Full name" name="fullName" defaultValue={profile.fullName ?? ''} autoComplete="name" />
      <Input label="Display name" name="displayName" defaultValue={profile.displayName ?? ''} />

      <Input label="Exam date" type="date" name="examDate" defaultValue={profile.examDate ?? ''} />
      <Input label="Goal" name="goal" defaultValue={profile.goal ?? ''} placeholder="What are you working toward?" />

      <SubmitButton>Save changes</SubmitButton>
    </form>
  );
}
