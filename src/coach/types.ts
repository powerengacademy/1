/**
 * @module coach/types
 * The Coach engine's data model. Pure data: no Next.js, no database, no UI.
 *
 * The course mirrors how the textbook is written:
 *   Paper → Chapter → Objective → Beat (≤5 facts, 1-4 questions) → Fact
 * Memory is modelled per BEAT (small enough to be one memory, and it has questions to
 * measure it); coverage is counted per FACT ("every point in the book").
 */

import type { Pace } from './ladder';

export type Id = string;

/** Kinds of question; each has a typical answer time (see grade.ts). */
export type QuestionKind = 'recall' | 'fill' | 'multi' | 'except' | 'calc' | 'lookup' | 'scenario';

export interface Chapter {
  id: Id;
  title: string;
  order: number;
  /** Share of the real paper's marks (all chapters of a paper sum to 1). */
  weight: number;
}

export interface Objective {
  id: Id;
  chapterId: Id;
  title: string;
  order: number;
}

export interface Beat {
  id: Id;
  chapterId: Id;
  objectiveId: Id;
  /** Position in the book (teaching order). */
  order: number;
  factIds: Id[];
  /** Share of the paper's marks this beat carries (all beats of a paper sum to 1). */
  weight: number;
  /** Seconds to read the Learn card. */
  learnSeconds: number;
  /** The SOPEEC syllabus sub-points this beat's facts belong to ("11.a.ii"), once mapped. */
  subpoints?: string[];
  /**
   * How likely SOPEEC is to examine this beat. Changes the ORDER of teaching, never what is
   * taught: every beat is still taught and tested. Absent = 'likely'.
   */
  tier?: Tier;
}

export type Tier = 'core' | 'likely' | 'peripheral';

export interface Question {
  id: Id;
  beatId: Id;
  factIds: Id[];
  kind: QuestionKind;
  /** How long a prepared candidate should take, in seconds. */
  expectedSeconds: number;
  /** True when the answer is found in a permitted code book (drives Lookup cards). */
  lookup?: boolean;
  /**
   * The way this question asks its fact (docs/CONTENT_DESIGN.md §4.2): "name", "purpose",
   * "cause-effect", "calc", ... Questions on one fact with different angles prove it from
   * different sides. Absent on content written before the family pass.
   */
  angle?: string;
}

export interface Course {
  paperId: Id;
  chapters: Chapter[];
  objectives: Objective[];
  beats: Beat[];
  questions: Question[];
}

/** Where an answer was given. Mock answers are always cold (sealed reserve). */
export type AttemptContext = 'check' | 'recall' | 'trap' | 'exam-card' | 'mock' | 'review';

export interface Attempt {
  questionId: Id;
  correct: boolean;
  /** Time from the question appearing to the answer being submitted. */
  ms: number;
  /** Epoch milliseconds when answered. */
  at: number;
  context: AttemptContext;
  /** The learner opened the lesson before answering: a right answer then holds its rung. */
  assisted?: boolean;
}

/** Memory of one beat (topic) for one learner: its rung on the review ladder (coach/ladder). */
export interface BeatMemory {
  /** Days until recall is expected to fall to 90%: the current rung's gap. */
  s: number;
  /** Difficulty 1..10 (rises with lapses). */
  d: number;
  /** Epoch ms of the answer that set the current gap. */
  last: number;
  /** Rung on the ladder (0 = next day). */
  step: number;
  /** Calendar day (learner's zone) the next recall is due. */
  dueDay: number;
  reps: number;
  lapses: number;
  /** Epoch ms the beat was first taught. */
  introduced: number;
}

export interface Exposure {
  seen: number;
  lastSeen: number;
  lastCorrect: boolean;
}

/** A question waiting to come back because the learner fell for it. */
export interface Trap {
  questionId: Id;
  beatId: Id;
  /** Epoch ms after which it should be re-asked. */
  dueAt: number;
  /** Confident misses (fast and wrong) weigh more. */
  confident: boolean;
}

export interface LearnerState {
  paperId: Id;
  /** Epoch ms of the exam (null = no date yet). */
  examAt: number | null;
  /** Minutes the learner gives on a normal study day. */
  dailyMinutes: number;
  memory: Record<Id, BeatMemory>;
  exposure: Record<Id, Exposure>;
  traps: Trap[];
  /** Questions this learner never sees outside mocks (assigned on enrolment). */
  sealed: Id[];
  /** Day keys (YYYY-MM-DD, learner's zone) with a completed session. */
  sessionDays: string[];
  /** The learner's usual answer pace (coach/ladder), for telling hesitation from reading speed. */
  pace?: Pace;
  /** Version of the rules that built `memory` (older saves are rebuilt from the answer log). */
  engine?: number;
}

export type CardType = 'learn' | 'check' | 'recall' | 'trap' | 'lookup' | 'exam';

export interface Card {
  type: CardType;
  beatId: Id;
  /** Absent only on Learn cards. */
  questionId?: Id;
  /** Estimated seconds for this card. */
  seconds: number;
  /** Why the planner chose it (for debugging and the session's "what's inside" line). */
  reason: string;
}

export interface SessionPlan {
  cards: Card[];
  seconds: number;
  newBeats: number;
  recalls: number;
  traps: number;
  mode: 'learning' | 'exam';
}
