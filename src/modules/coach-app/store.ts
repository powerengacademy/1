'use client';
/**
 * @module coach-app/store
 * The learner's state for the prototype, kept in this browser (localStorage). No account
 * or database yet: that comes once the experience is approved (no migrations until then).
 */
import { useCallback, useEffect, useState } from 'react';
import { applyAttempt, isCold, newLearner } from '@/coach/learner';
import { DAY_MS } from '@/coach/fsrs';
import type { Attempt, LearnerState, Question } from '@/coach/types';
import type { AnswerRecord } from '@/coach/progress';
import { course } from './content';

const KEY = 'pea.coach.v1';
const DEFAULT_EXAM_DAYS = 98;

export interface Saved {
  v: 1;
  learnerKey: string;
  state: LearnerState;
  answers: AnswerRecord[];
}

export function dayKey(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fresh(): Saved {
  const learnerKey = Math.random().toString(36).slice(2, 10);
  const now = Date.now();
  return { v: 1, learnerKey, state: newLearner(course, learnerKey, now + DEFAULT_EXAM_DAYS * DAY_MS, 30), answers: [] };
}

function read(): Saved {
  try {
    const s = window.localStorage.getItem(KEY);
    if (s) {
      const parsed = JSON.parse(s) as Saved;
      if (parsed.v === 1 && parsed.state?.paperId === course.paperId) return parsed;
    }
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return fresh();
}

function write(s: Saved): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode: the session still works, it just won't be remembered */
  }
}

/** Record one answer into a saved state (pure). */
export function recordAnswer(s: Saved, q: Question, a: Attempt): Saved {
  const cold = isCold(s.state, q.id, a.at);
  return {
    ...s,
    state: applyAttempt(s.state, q, a),
    answers: [...s.answers, { questionId: q.id, correct: a.correct, cold, at: a.at }],
  };
}

export function useLearner() {
  const [saved, setSaved] = useState<Saved | null>(null);
  useEffect(() => {
    const s = read();
    write(s);
    setSaved(s);
  }, []);
  const update = useCallback((fn: (s: Saved) => Saved) => {
    setSaved((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      write(next);
      return next;
    });
  }, []);
  const reset = useCallback(() => {
    const s = fresh();
    write(s);
    setSaved(s);
  }, []);
  return { saved, update, reset };
}
