'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Button, Input } from '@/components/ui';
import { StepShell } from '../step-shell';
import { itemVariants, useReducedMotionSafe } from '../motion';

/**
 * Step 1 — ASPIRATION WELCOME. Frames the destination in the instructor's voice
 * and captures a low-friction first name. The name is used for the rest of the
 * journey. Submitting persists it (saveName) and advances.
 */
export function WelcomeStep({
  defaultName,
  onSubmit,
  pending,
  error,
}: {
  defaultName: string;
  onSubmit: (firstName: string) => void;
  pending: boolean;
  error?: string;
}) {
  const reduced = useReducedMotionSafe();
  const [name, setName] = React.useState(defaultName);
  const trimmed = name.trim();

  return (
    <StepShell
      stepIndex={1}
      eyebrow="Your instructor"
      title={
        <>
          You&apos;re here to earn your ticket.
          <br />
          Let&apos;s make sure you actually pass.
        </>
      }
      subtitle="I've coached this exam from both sides of the plant floor. Before we start, tell me what to call you — this path is going to be yours, not a template."
      footer={
        <Button
          size="lg"
          fullWidth
          disabled={!trimmed || pending}
          loading={pending}
          onClick={() => trimmed && onSubmit(trimmed)}
        >
          Let&apos;s begin
        </Button>
      }
    >
      <motion.div variants={reduced ? undefined : itemVariants}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmed && !pending) onSubmit(trimmed);
          }}
        >
          <Input
            label="First name"
            name="firstName"
            autoComplete="given-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Alex"
            error={error}
          />
        </form>
      </motion.div>
    </StepShell>
  );
}
