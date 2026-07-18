'use client';

import React, { useState, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import type { Question } from '@/contracts';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui';
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import { recordFlashcardRating } from '@/modules/practice/persistence';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface LessonFlashcardsProps {
  objectiveId: string;
  objectiveTitle: string;
  /** Questions from questionsById (the lesson's practice + mastery Q bank). */
  questions: Question[];
  /** True for demo/sample content — never persisted (ids aren't in the DB). */
  isSample: boolean;
  onComplete?: () => void;
}

/** The four SM-2 self-assessment grades the learner can select. */
interface RatingOption {
  label: string;
  grade: 1 | 3 | 4 | 5;
}

const RATING_OPTIONS: RatingOption[] = [
  { label: 'Missed (1)', grade: 1 },
  { label: 'Hard (3)', grade: 3 },
  { label: 'Good (4)', grade: 4 },
  { label: 'Easy (5)', grade: 5 },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build the back face for a card from a Question — the correct answer, then
 *  the why (typeset: worked chains become step blocks; phrasing-safe spans). */
function buildCardBack(question: Question): React.ReactNode {
  const answer = question.options[question.answerIndex] ?? '—';
  return (
    <span className="flex flex-col gap-3">
      <span className="font-semibold"><TechnicalText text={answer} /></span>
      {question.explanation && (
        <span>
          Why: <TechnicalBlock text={question.explanation} />
        </span>
      )}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** Slim progress bar at the top of the deck. */
function DeckProgressBar({
  current,
  total,
}: {
  current: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-center text-label text-text-muted" aria-live="polite">
        {current} / {total} cards
      </p>
      <div
        className="h-1 w-full overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-valuenow={current}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={`Card ${current} of ${total}`}
      >
        <div
          className="h-full rounded-full bg-accent transition-all duration-300 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Flip-card internals
// ---------------------------------------------------------------------------

interface FlashCardProps {
  front: React.ReactNode;
  back: React.ReactNode;
  isFlipped: boolean;
  onFlip: () => void;
  /** Unique key to force re-mount when the card changes. */
  cardKey: string;
}

/**
 * A single flash-card with a 3-D flip animation (or cross-fade when the user
 * prefers reduced motion).
 */
function FlashCard({ front, back, isFlipped, onFlip, cardKey }: FlashCardProps) {
  const reduced = useReducedMotionSafe();

  // Keyboard: Space bar flips the card when it is not yet flipped.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isFlipped) {
        e.preventDefault();
        onFlip();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isFlipped, onFlip]);

  // ------------------------------------------------------------------
  // Reduced-motion path: simple opacity cross-fade between faces.
  // ------------------------------------------------------------------
  if (reduced) {
    return (
      <button
        key={cardKey}
        type="button"
        onClick={!isFlipped ? onFlip : undefined}
        aria-pressed={isFlipped}
        aria-label={isFlipped ? 'Card answer shown' : 'Tap to reveal answer'}
        className={cn(
          'relative w-full rounded-2xl bg-surface-1 p-8 shadow-card',
          'min-h-[260px] cursor-pointer text-left',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
          isFlipped && 'cursor-default',
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {!isFlipped ? (
            <motion.div
              key="front"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex h-full flex-col gap-3"
            >
              <span className="text-label font-medium uppercase tracking-wider text-text-muted">
                Question
              </span>
              <p className="text-body text-text">{front}</p>
              <span className="mt-auto text-label text-text-muted">Tap to reveal</span>
            </motion.div>
          ) : (
            <motion.div
              key="back"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex h-full flex-col gap-3"
            >
              <span className="text-label font-medium uppercase tracking-wider text-accent">
                Answer
              </span>
              <p className="text-body text-text">{back}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </button>
    );
  }

  // ------------------------------------------------------------------
  // Standard path: CSS 3-D flip (Y-axis rotate, 0.3s).
  // ------------------------------------------------------------------
  return (
    <div
      key={cardKey}
      className="w-full"
      style={{ perspective: '1200px' }}
    >
      <button
        type="button"
        onClick={!isFlipped ? onFlip : undefined}
        aria-pressed={isFlipped}
        aria-label={isFlipped ? 'Card answer shown' : 'Tap to reveal answer'}
        className={cn(
          'relative w-full min-h-[260px] text-left',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg rounded-2xl',
          isFlipped && 'cursor-default',
        )}
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Flip container */}
        <motion.div
          className="relative w-full min-h-[260px]"
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Front face */}
          <div
            className="absolute inset-0 flex flex-col gap-3 overflow-y-auto rounded-2xl bg-surface-1 p-8 shadow-card"
            style={{ backfaceVisibility: 'hidden' }}
          >
            <span className="text-label font-medium uppercase tracking-wider text-text-muted">
              Question
            </span>
            <p className="text-body text-text">{front}</p>
            <span className="mt-auto text-label text-text-muted">Tap or press Space to reveal</span>
          </div>

          {/* Back face — pre-rotated 180deg so it appears correctly after flip */}
          <div
            className="absolute inset-0 flex flex-col gap-3 overflow-y-auto rounded-2xl bg-surface-1 p-8 shadow-card"
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            <span className="text-label font-medium uppercase tracking-wider text-accent">
              Answer
            </span>
            <p className="text-body text-text">{back}</p>
          </div>
        </motion.div>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Completion screen
// ---------------------------------------------------------------------------

interface CompletionScreenProps {
  cardCount: number;
  objectiveId: string;
  onComplete?: () => void;
}

function CompletionScreen({ cardCount, objectiveId, onComplete }: CompletionScreenProps) {
  return (
    <div className="flex flex-col items-center gap-8 py-12 text-center">
      {/* Icon */}
      <div
        className="flex h-16 w-16 items-center justify-center rounded-full bg-accent/10 text-accent"
        aria-hidden="true"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-8 w-8"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="font-serif text-display-2 font-semibold text-text">Deck done.</h2>
        <p className="max-w-xs text-body text-text-muted">
          You went through {cardCount} {cardCount === 1 ? 'card' : 'cards'}. Run the deck again any
          time to keep them sharp.
        </p>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        <Button asChild variant="primary" size="md" fullWidth>
          <Link href={`/learn/${objectiveId}`} onClick={onComplete}>
            Review the lesson →
          </Link>
        </Button>
        <Button asChild variant="ghost" size="md" fullWidth>
          <Link href="/learn" onClick={onComplete}>
            Back to your map
          </Link>
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

/**
 * LessonFlashcards — Part 7.3 of the experience spec.
 *
 * Derives flashcards from the lesson's question bank (the "degrade gracefully"
 * path; authored flashcard decks are not yet seeded). Each card shows the
 * question stem on the front and the correct answer + explanation on the back.
 * The learner self-rates after each flip, which persists the SM-2 schedule via
 * the recordFlashcardRating server action so the deck actually reschedules and
 * reloads across sessions (no longer a silent no-op).
 */
export function LessonFlashcards({
  objectiveId,
  objectiveTitle,
  questions,
  isSample,
  onComplete,
}: LessonFlashcardsProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const reduced = useReducedMotionSafe();

  const totalCards = questions.length;
  const currentQuestion = questions[currentIndex];

  const handleFlip = useCallback(() => {
    setIsFlipped(true);
  }, []);

  const handleRate = useCallback(
    (grade: 1 | 3 | 4 | 5) => {
      // Persist the SM-2 schedule so a deck studied in Cards mode actually
      // schedules + reloads (was a silent TODO that dropped every rating).
      // Fire-and-forget — never blocks advancing; the action no-ops on demo content.
      const q = questions[currentIndex];
      if (q) {
        void recordFlashcardRating({ questionId: q.id, topicId: q.topicId, grade, isSample });
      }

      if (currentIndex + 1 >= totalCards) {
        setIsDone(true);
        onComplete?.();
      } else {
        setIsFlipped(false);
        setCurrentIndex((prev) => prev + 1);
      }
    },
    [currentIndex, totalCards, onComplete, questions, isSample],
  );

  // Edge case: no questions passed in.
  if (totalCards === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <p className="text-body text-text-muted">No cards available for this lesson yet.</p>
        <Button asChild variant="ghost" size="md">
          <Link href={`/learn/${objectiveId}`}>Review the lesson →</Link>
        </Button>
      </div>
    );
  }

  if (isDone) {
    return (
      <CompletionScreen
        cardCount={totalCards}
        objectiveId={objectiveId}
        onComplete={onComplete}
      />
    );
  }

  // currentQuestion is guaranteed non-null here (totalCards > 0 and !isDone)
  const front = <TechnicalText text={currentQuestion!.stem} />;
  const back = buildCardBack(currentQuestion!);

  return (
    <div className="flex flex-col gap-6">
      {/* Stable page heading for cards mode (visually hidden; the visible
          objective label below is unchanged) so the page keeps an h1. */}
      <h1 className="sr-only">{objectiveTitle}</h1>
      {/* Header */}
      <div className="flex flex-col gap-1">
        <p className="text-label text-text-muted">{objectiveTitle}</p>
        <DeckProgressBar current={currentIndex + 1} total={totalCards} />
      </div>

      {/* Card — ~88% width on mobile, centered */}
      <div className="mx-auto w-[88%] max-w-lg">
        <FlashCard
          cardKey={`card-${currentIndex}`}
          front={front}
          back={back}
          isFlipped={isFlipped}
          onFlip={handleFlip}
        />
      </div>

      {/* Rating buttons — appear after flip */}
      <AnimatePresence>
        {isFlipped && (
          <motion.div
            key="rating-row"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={reduced ? { duration: 0 } : { duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4"
            role="group"
            aria-label="How well did you know this?"
          >
            {RATING_OPTIONS.map(({ label, grade }) => (
              <Button
                key={grade}
                variant="ghost"
                size="sm"
                fullWidth
                onClick={() => handleRate(grade)}
                className="min-h-[44px] w-full"
                aria-label={`Rate card: ${label}`}
              >
                {label}
              </Button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hint when card hasn't been flipped yet */}
      {!isFlipped && (
        <p className="text-center text-label text-text-muted" aria-hidden="true">
          Tap the card or press Space to reveal the answer
        </p>
      )}
    </div>
  );
}
