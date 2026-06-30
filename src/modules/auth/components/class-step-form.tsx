'use client';

import * as React from 'react';
import { useFormState } from 'react-dom';
import { Callout, Input, OptionButton, OptionGroup, ProgressBar } from '@/components/ui';
import { CLASS_LEVELS, type ClassLevel } from '@/contracts';
import { saveTargetClass, type ActionState } from '../actions';
import { CLASS_LEVEL_LABELS } from '../diagnostic';
import { SubmitButton } from './submit-button';

const initial: ActionState = { ok: true };

/**
 * Journey step 1 of 3 — class selection. Posts to saveTargetClass, which routes
 * on to the diagnostic. Prefilled from the profile so returning learners resume
 * with their prior choice.
 */
export function ClassStepForm({
  defaultClass = '',
  defaultExamDate = '',
  defaultGoal = '',
}: {
  defaultClass?: ClassLevel | '';
  defaultExamDate?: string;
  defaultGoal?: string;
}) {
  const [state, action] = useFormState(saveTargetClass, initial);
  const [targetClass, setTargetClass] = React.useState<ClassLevel | ''>(defaultClass);

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      <header className="flex flex-col gap-2">
        <p className="font-mono text-label uppercase tracking-label text-text-muted">Step 1 of 3</p>
        <ProgressBar value={33} label="Onboarding progress" gradient />
      </header>

      <div className="flex flex-col gap-1">
        <h1 className="font-serif text-2xl font-semibold text-text">Set your target</h1>
        <p className="text-body text-text-secondary">Which ticket are you working toward?</p>
      </div>

      {state.ok === false && (
        <Callout tone="fault" role="alert">
          {state.error}
        </Callout>
      )}

      <input type="hidden" name="targetClass" value={targetClass} />
      <div className="flex flex-col gap-2">
        <span className="font-mono text-label font-semibold uppercase tracking-label text-text-secondary">
          Target class
        </span>
        <OptionGroup label="Target class" className="grid grid-cols-2 gap-2">
          {CLASS_LEVELS.map((level, i) => (
            <OptionButton
              key={level}
              optionKey={String.fromCharCode(65 + i)}
              selected={targetClass === level}
              onClick={() => setTargetClass(level)}
            >
              {CLASS_LEVEL_LABELS[level]}
            </OptionButton>
          ))}
        </OptionGroup>
      </div>

      <Input label="Exam date (optional)" type="date" name="examDate" defaultValue={defaultExamDate} />
      <Input
        label="Your goal (optional)"
        name="goal"
        defaultValue={defaultGoal}
        placeholder="e.g. Pass my 4th class by September"
      />

      <SubmitButton fullWidth disabled={!targetClass}>
        Continue to placement
      </SubmitButton>
    </form>
  );
}
