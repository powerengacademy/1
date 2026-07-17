import 'server-only';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/monitoring/report';
import { SM2 } from '@/contracts';
import type { Question } from '@/contracts';
import type { Database } from '@/lib/supabase/database.types';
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

    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabase
      .from('srs_cards')
      .select('*')
      .eq('user_id', user.id)
      .lte('due_date', today)
      .order('due_date', { ascending: true });

    if (error) return errorQueue(error);
    const cardRows = (data ?? []) as SrsCardRow[];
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
