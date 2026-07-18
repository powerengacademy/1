import 'server-only';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/monitoring/report';
import { dayDiff, resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';
import { loadUserTimeZone } from '@/modules/auth/timezone';
import { SM2 } from '@/contracts';
import type { Question } from '@/contracts';
import type { Database } from '@/lib/supabase/database.types';
import { readSrsSchedule } from '@/modules/learning/learner-reads';
import { loadQuestions, loadQuestionsByIds, loadTopicTitlesByIds } from './questions';

type SrsCardRow = Database['public']['Tables']['srs_cards']['Row'];

/**
 * Server-side SRS "due today" queue (CLAUDE.md §5.6).
 *
 * A due card pairs the user's real srs_cards row with its question + topic title.
 * Each due card is resolved to its question BY ID (content-gated) — reliable
 * regardless of the global bank's default row cap, which a prior `loadQuestions()`
 * intersection tripped over (it surfaced the demo bank to real users). A real,
 * signed-in learner NEVER sees the demo queue: with no due cards they get the
 * "all caught up" empty state, not a synthesized sample. The in-memory demo set
 * is reserved for unconfigured/dev (no Supabase) so the flow is still walkable.
 */

export interface DueCard {
  /** Stable card id (real srs_cards.id, or a synthetic id for the demo). */
  cardId: string;
  question: Question;
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
}

/** What's coming due after today — the quiet forecast line on /review. */
export interface DueForecast {
  /** Cards scheduled for tomorrow (the learner's calendar day). */
  tomorrow: number;
  /** Cards scheduled 2–7 days out ("later this week"). */
  laterThisWeek: number;
}

export interface DueQueue {
  cards: DueCard[];
  topicTitles: Record<string, string>;
  isSample: boolean;
  /**
   * True when a signed-in learner's queue could not be READ — /review renders a
   * "couldn't load" error state (mirrors the dashboard's loadError) instead of
   * demo content or a false "all caught up". Their cards are untouched.
   */
  loadError: boolean;
}

/**
 * Cards served per review SET. A returning learner's backlog ("94 due") is
 * never one monolithic run: /review serves the priority-ordered queue in sets
 * of this size with a checkpoint between sets ("stop here and the rest are
 * queued for tomorrow"). ~15 cards is roughly five minutes of honest retrieval
 * work — long enough to matter, short enough that "one more set" is a fair ask.
 */
export const REVIEW_SET_SIZE = 15;

/**
 * How lapses weigh against overdue days when ordering the queue: one recorded
 * lapse counts like this many extra days overdue. Overdue days measure decay
 * since the scheduled surfacing; lapses measure how fragile the memory has
 * proven — a card that keeps failing needs protection sooner than one that is
 * merely a couple of days late.
 */
const LAPSE_PRIORITY_WEIGHT = 2;

/** Whole days `dueDate` is past `today` (0 when due today or future). YYYY-MM-DD in / out. */
export function daysOverdue(dueDate: string, today: string): number {
  return Math.max(0, dayDiff(dueDate, today));
}

/**
 * Priority-order the due queue: MOST-OVERDUE + MOST-LAPSED first, so a partial
 * session (the learner may stop at any set checkpoint) always protects the
 * weakest cards first. Pure and non-mutating.
 *
 * Rule: priority = daysOverdue(due_date) + LAPSE_PRIORITY_WEIGHT × lapses,
 * descending. Ties break toward more lapses, then the older due date, then the
 * input order (Array.prototype.sort is stable).
 */
export function orderDueCards<T extends { due_date: string; lapses: number }>(
  rows: readonly T[],
  today: string,
): T[] {
  const priority = (r: T) => daysOverdue(r.due_date, today) + LAPSE_PRIORITY_WEIGHT * r.lapses;
  return [...rows].sort((a, b) => {
    const byPriority = priority(b) - priority(a);
    if (byPriority !== 0) return byPriority;
    const byLapses = b.lapses - a.lapses;
    if (byLapses !== 0) return byLapses;
    return a.due_date.localeCompare(b.due_date);
  });
}

/**
 * Split the (already ordered) queue into serving sets of `size`; the last set
 * may be short. Pure and non-mutating — /review shows a checkpoint between
 * sets. A non-positive `size` degrades to a single set (never an empty loop).
 */
export function chunkIntoSets<T>(items: readonly T[], size: number): T[][] {
  if (items.length === 0) return [];
  if (size <= 0) return [[...items]];
  const sets: T[][] = [];
  for (let i = 0; i < items.length; i += size) sets.push(items.slice(i, i + size));
  return sets;
}

/**
 * Bucket a schedule's future due dates into the forecast counts. Pure — rows
 * due today or overdue belong to TODAY's queue (never forecast), and anything
 * past the 7-day window is out of scope. Day arithmetic matches the queue's own
 * "today" derivation (user-timezone YYYY-MM-DD strings via lib/dates).
 */
export function forecastDueCounts(
  rows: readonly { due_date: string }[],
  today: string,
): DueForecast {
  let tomorrow = 0;
  let laterThisWeek = 0;
  for (const r of rows) {
    const daysOut = dayDiff(today, r.due_date);
    if (daysOut === 1) tomorrow += 1;
    else if (daysOut >= 2 && daysOut <= 7) laterThisWeek += 1;
  }
  return { tomorrow, laterThisWeek };
}

/**
 * The /review-only due forecast ("{n} due tomorrow · {m} later this week").
 * Kept SEPARATE from loadDueQueue on purpose: the app shell calls loadDueQueue
 * on every page for the due-count badge, and the forecast's schedule read
 * (readSrsSchedule — a per-request-cached two-column select shared with the
 * dashboard loaders) should only run where the line actually renders.
 * FAIL-SOFT by contract: never throws — any hiccup (signed out, unconfigured,
 * read error) resolves to null and /review simply omits the line.
 */
export async function loadDueForecast(): Promise<DueForecast | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const user = await getCachedUser();
    if (!user) return null;
    // Same "today" derivation as the queue itself (learner-timezone day).
    const today = todayInTimeZone(
      resolveUserTimeZone(await loadUserTimeZone(createClient(), user.id)),
    );
    return forecastDueCounts(await readSrsSchedule(user.id), today);
  } catch {
    return null;
  }
}

/** Build the due-today review queue for the current user. */
export async function loadDueQueue(): Promise<DueQueue> {
  // Demo queue ONLY when there is no real data path (unconfigured / signed-out
  // dev walkthrough). Never for a real authed learner — a read failure for them
  // is an ERROR state, not a demo swap that discards their work.
  const demoQueue = async (): Promise<DueQueue> => {
    const { questions, topicTitles } = await loadQuestions();
    return { cards: questions.map(toFreshCard), topicTitles, isSample: true, loadError: false };
  };
  const errorQueue = (err: unknown): DueQueue => {
    reportServerError(err, { boundary: 'practice/loadDueQueue' });
    return { cards: [], topicTitles: {}, isSample: false, loadError: true };
  };

  if (!isSupabaseConfigured) return demoQueue();

  try {
    const user = await getCachedUser();
    if (!user) return demoQueue();
    const supabase = createClient();

    // "Due today" in the LEARNER's calendar (their stored timezone, UTC until
    // synced) — symmetric with the write paths, which schedule due_date from
    // the same user-tz day (persistence-db/exam-fold via lib/dates). A card
    // scheduled "tomorrow" in Toronto is due tomorrow in Toronto, not at 8 pm.
    const today = todayInTimeZone(resolveUserTimeZone(await loadUserTimeZone(supabase, user.id)));
    const { data, error } = await supabase
      .from('srs_cards')
      .select('*')
      .eq('user_id', user.id)
      .lte('due_date', today)
      .order('due_date', { ascending: true });

    if (error) return errorQueue(error);
    // Priority order (most-overdue + most-lapsed first) so a partial session
    // protects the weakest cards; the DB's due_date ascending read above is the
    // deterministic base order the stable sort refines.
    const cardRows = orderDueCards((data ?? []) as SrsCardRow[], today);
    // Genuinely nothing due -> the real "all caught up" empty state (never demo).
    if (cardRows.length === 0) {
      return { cards: [], topicTitles: {}, isSample: false, loadError: false };
    }

    // Resolve each due card to its question by id (content-gated, cap-proof).
    const questions = await loadQuestionsByIds(cardRows.map((c) => c.question_id));
    const byId = new Map(questions.map((q) => [q.id, q]));
    const due: DueCard[] = [];
    for (const c of cardRows) {
      const question = byId.get(c.question_id);
      if (!question) continue; // question not currently servable -> skip this card
      due.push({
        cardId: c.id,
        question,
        ease: c.ease,
        intervalDays: c.interval_days,
        reps: c.reps,
        lapses: c.lapses,
      });
    }

    const topicTitles = await loadTopicTitlesByIds(due.map((d) => d.question.topicId));
    return { cards: due, topicTitles, isSample: false, loadError: false };
  } catch (err) {
    // Configured environment + something threw (auth read, question resolve):
    // surface the error state — never swap a possibly-real learner onto demo.
    return errorQueue(err);
  }
}

function toFreshCard(question: Question): DueCard {
  return {
    cardId: `demo-${question.id}`,
    question,
    ease: SM2.DEFAULT_EASE,
    intervalDays: 0,
    reps: 0,
    lapses: 0,
  };
}
