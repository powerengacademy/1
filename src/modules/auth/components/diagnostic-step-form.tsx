'use client';

import * as React from 'react';
import { useFormState } from 'react-dom';
import { Callout, OptionButton, OptionGroup, ProgressBar } from '@/components/ui';
import { TechnicalText } from '@/components/technical-text';
import { completeDiagnostic, type ActionState } from '../actions';
import { DIAGNOSTIC_QUESTIONS, type DiagnosticAnswer } from '../diagnostic';
import { SubmitButton } from './submit-button';

const initial: ActionState = { ok: true };

/**
 * Journey step 2 of 3 — diagnostic placement. A short, no-penalty baseline that
 * the server turns into a starting mastery map for the chosen class. This is a
 * FRAMEWORK: the in-memory sample questions are replaced by the verified bank
 * once Phase 4 content lands; the scoring + persistence pipeline is already real.
 */
export function DiagnosticStepForm() {
  const [state, action] = useFormState(completeDiagnostic, initial);
  const [answers, setAnswers] = React.useState<Record<string, number>>({});

  const payload: DiagnosticAnswer[] = Object.entries(answers).map(([questionId, selectedIndex]) => ({
    questionId,
    selectedIndex,
  }));
  const answeredCount = Object.keys(answers).length;

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      <header className="flex flex-col gap-2">
        <p className="font-mono text-label uppercase tracking-label text-text-muted">Step 2 of 3</p>
        <ProgressBar value={66} label="Onboarding progress" gradient />
      </header>

      <div className="flex flex-col gap-1">
        <h1 className="font-serif text-2xl font-semibold text-text">Quick placement</h1>
        <p className="text-body text-text-secondary">
          A few questions to find your baseline. There is no penalty — answer what you can.
        </p>
      </div>

      {state.ok === false && (
        <Callout tone="fault" role="alert">
          {state.error}
        </Callout>
      )}

      <ol className="flex flex-col gap-5">
        {DIAGNOSTIC_QUESTIONS.map((q, qi) => (
          <li key={q.id} className="flex flex-col gap-2">
            <p id={`diag-q-${q.id}`} className="text-body font-semibold text-text">
              {qi + 1}. <TechnicalText text={q.stem} />
            </p>
            <OptionGroup label={`Question ${qi + 1}`} aria-labelledby={`diag-q-${q.id}`}>
              {q.options.map((opt, oi) => (
                <OptionButton
                  key={oi}
                  optionKey={String.fromCharCode(65 + oi)}
                  selected={answers[q.id] === oi}
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                >
                  <TechnicalText text={opt} />
                </OptionButton>
              ))}
            </OptionGroup>
          </li>
        ))}
      </ol>

      <input type="hidden" name="diagnostic" value={JSON.stringify(payload)} />
      <SubmitButton fullWidth>
        {answeredCount === 0 ? 'Skip placement & continue' : 'See my plan'}
      </SubmitButton>
    </form>
  );
}
