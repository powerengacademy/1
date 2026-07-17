import type { Question } from '@/contracts';
import { sectionKeyFromTitle, sectionWeightFraction } from './weightings';

/**
 * @module modules/learning/mock-pools
 * PURE regrouping for the mock-exam pools (no I/O — unit-testable offline).
 *
 * loadMockPaperPools used to run two queries PER SECTION (~16–20 round trips per
 * mock request). It now fetches the paper's objectives and servable questions in
 * two queries total and hands the flat rows here; this function reproduces the
 * exact per-section pool shape the per-section queries used to build:
 * - a section with no objectives contributes no pool (old `continue`),
 * - a section whose objectives have no servable questions contributes no pool,
 * - an unrecognized section title falls back to the section id as its key,
 * - an unknown weight falls back to an equal share of ALL sections of the paper
 *   (including skipped ones — the historical denominator).
 */

export interface MockPoolSection {
  id: string;
  title: string;
}

export interface MockPoolGroup {
  sectionKey: string;
  weight: number;
  questions: Question[];
}

export function groupMockPools(
  paperCode: string,
  sections: readonly MockPoolSection[],
  objectives: readonly { id: string; parent_topic_id: string | null }[],
  questions: readonly Question[],
): MockPoolGroup[] {
  const sectionByObjective = new Map<string, string>();
  const objectiveCountBySection = new Map<string, number>();
  for (const o of objectives) {
    if (!o.parent_topic_id) continue; // defensive: a section row is never an objective
    sectionByObjective.set(o.id, o.parent_topic_id);
    objectiveCountBySection.set(
      o.parent_topic_id,
      (objectiveCountBySection.get(o.parent_topic_id) ?? 0) + 1,
    );
  }

  const questionsBySection = new Map<string, Question[]>();
  for (const q of questions) {
    const sectionId = sectionByObjective.get(q.topicId);
    if (!sectionId) continue; // not one of this paper's objectives
    const list = questionsBySection.get(sectionId);
    if (list) list.push(q);
    else questionsBySection.set(sectionId, [q]);
  }

  const pools: MockPoolGroup[] = [];
  for (const s of sections) {
    if (!objectiveCountBySection.has(s.id)) continue; // no objectives yet
    const sectionQuestions = questionsBySection.get(s.id) ?? [];
    if (sectionQuestions.length === 0) continue; // nothing servable yet
    const sectionKey = sectionKeyFromTitle(s.title);
    const frac = paperCode && sectionKey ? sectionWeightFraction(paperCode, sectionKey) : null;
    pools.push({
      sectionKey: sectionKey ?? s.id,
      weight: frac ?? 1 / Math.max(1, sections.length),
      questions: sectionQuestions,
    });
  }
  return pools;
}
