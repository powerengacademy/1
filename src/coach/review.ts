/**
 * @module coach/review
 * The REVIEW page: pick a chapter or objective and work its questions (founder
 * decision 2026-12-06). Order: questions you missed → beats that are fading →
 * questions you've never seen → the rest, oldest first. Never sealed (mock) questions.
 */
import { recallAt } from './fsrs';
import type { Course, Id, LearnerState } from './types';

export interface ReviewScope {
  chapterId?: Id;
  objectiveId?: Id;
}

export interface ReviewItem {
  questionId: Id;
  beatId: Id;
  why: 'missed' | 'fading' | 'new' | 'practice';
}

export function reviewQueue(course: Course, state: LearnerState, scope: ReviewScope, at: number, limit = 40): ReviewItem[] {
  const sealed = new Set(state.sealed);
  const beats = new Map(course.beats
    .filter((b) => (!scope.chapterId || b.chapterId === scope.chapterId) && (!scope.objectiveId || b.objectiveId === scope.objectiveId))
    .map((b) => [b.id, b]));
  const trapped = new Set(state.traps.map((t) => t.questionId));
  const items = course.questions
    .filter((q) => beats.has(q.beatId) && !sealed.has(q.id))
    .map((q) => {
      const e = state.exposure[q.id];
      const r = recallAt(state.memory[q.beatId], at);
      const why: ReviewItem['why'] = trapped.has(q.id) || (e && !e.lastCorrect) ? 'missed'
        : state.memory[q.beatId] && r < 0.9 ? 'fading'
          : !e ? 'new' : 'practice';
      const tier = { missed: 0, fading: 1, new: 2, practice: 3 }[why];
      const order = (beats.get(q.beatId)?.order ?? 0);
      // fading: weakest first; new: book order; practice: seen longest ago first
      const key = why === 'fading' ? r : why === 'practice' ? (e?.lastSeen ?? 0) : order;
      return { item: { questionId: q.id, beatId: q.beatId, why }, tier, key };
    })
    .sort((a, b) => a.tier - b.tier || a.key - b.key);
  // One question per beat per pass, so a chapter review spreads across the chapter.
  const out: ReviewItem[] = [];
  const perBeat = new Map<Id, number>();
  for (let pass = 0; out.length < limit && pass < 4; pass++) {
    for (const x of items) {
      if (out.length >= limit) break;
      if ((perBeat.get(x.item.beatId) ?? 0) !== pass || out.some((o) => o.questionId === x.item.questionId)) continue;
      out.push(x.item);
      perBeat.set(x.item.beatId, pass + 1);
    }
  }
  return out;
}
