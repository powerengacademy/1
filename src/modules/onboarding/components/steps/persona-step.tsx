'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { PERSONA_OPTIONS, type Persona } from '../../personas';
import { StepShell } from '../step-shell';
import { itemVariants, useReducedMotionSafe } from '../motion';
import { useRadioGroupKeys } from '@/lib/a11y/use-radio-group';

/**
 * Step 2 — PERSONA DETECT. "What brings you here?" Three large, thumb-reachable
 * choices (Fitts's Law; one decision per screen, Hick's Law). The choice tailors
 * motivational copy downstream; the engine math stays identical.
 */
export function PersonaStep({
  firstName,
  defaultPersona,
  onSubmit,
  onBack,
  pending,
  error,
}: {
  firstName: string;
  defaultPersona: Persona | null;
  onSubmit: (persona: Persona) => void;
  onBack: () => void;
  pending: boolean;
  error?: string;
}) {
  const reduced = useReducedMotionSafe();
  const [persona, setPersona] = React.useState<Persona | null>(defaultPersona);
  const name = firstName.trim();
  const personaIds = PERSONA_OPTIONS.map((o) => o.id);
  const { onKeyDown, tabIndex } = useRadioGroupKeys(personaIds, persona, setPersona);

  return (
    <StepShell
      stepIndex={2}
      eyebrow="Your instructor"
      title={name ? `Good to meet you, ${name}.` : 'Good to meet you.'}
      subtitle="What brings you here? There's no wrong answer — it just helps me coach you the way you need."
      footer={
        <>
          <Button
            size="lg"
            fullWidth
            disabled={!persona || pending}
            loading={pending}
            onClick={() => persona && onSubmit(persona)}
          >
            Continue
          </Button>
          <Button variant="ghost" size="sm" fullWidth onClick={onBack} disabled={pending}>
            Back
          </Button>
        </>
      }
    >
      {error && (
        <p role="alert" className="text-label text-danger">
          {error}
        </p>
      )}
      <div role="radiogroup" aria-label="What brings you here?" className="flex flex-col gap-3">
        {PERSONA_OPTIONS.map((opt, i) => {
          const selected = persona === opt.id;
          return (
            <motion.button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={tabIndex(opt.id)}
              onKeyDown={(e) => onKeyDown(e, opt.id)}
              variants={reduced ? undefined : itemVariants}
              whileTap={reduced ? undefined : { scale: 0.99 }}
              onClick={() => setPersona(opt.id)}
              className={cn(
                'flex flex-col gap-1 rounded-xl border px-5 py-4 text-left transition-[border-color,background-color,box-shadow] duration-fast',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                selected
                  ? 'border-accent bg-accent-soft shadow-soft'
                  : 'border-border bg-surface-1 hover:border-accent',
              )}
            >
              <span className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    'font-mono text-label font-bold',
                    selected ? 'text-accent' : 'text-text-muted',
                  )}
                >
                  {String.fromCharCode(65 + i)}
                </span>
                <span className="font-serif text-h3 font-semibold text-text">{opt.label}</span>
              </span>
              <span className="pl-7 text-body text-text-secondary">{opt.blurb}</span>
            </motion.button>
          );
        })}
      </div>
    </StepShell>
  );
}
