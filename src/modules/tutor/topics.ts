import 'server-only';
import { getLearningOverview } from '@/modules/learning/data';
import { listTopicsForCourse } from '@/modules/catalog';

/**
 * @module modules/tutor/topics (server-only)
 * Loads the topic options for the tutor's topic picker so the learner can target
 * ANY unit in their CURRENT class — not a hardcoded short list (QA #4).
 *
 * It reuses the existing accessors (no duplicate topics query): the learner's
 * current course comes from the learning overview (getLearningOverview), and the
 * syllabus comes from the catalog (listTopicsForCourse). The picker targets the
 * leaf OBJECTIVES (topics with a parent) because those carry the real topicId the
 * tutor grounds + calibrates on (the same id loadObjectiveLesson resolves); the
 * section parents are organizational headers, not teachable units.
 *
 * Degrades to an empty list when there is no current course / Supabase is
 * unconfigured — the chat then keeps its built-in fallback options.
 */

export interface TutorTopicOption {
  /** Real topic UUID — grounds the tutor and drives mastery. */
  id: string;
  /** Objective title shown in the picker. */
  title: string;
}

/**
 * Every targetable unit in the learner's current class, ordered by the syllabus
 * (catalog sort order). Empty when no course is resolved yet.
 */
export async function loadTutorTopicOptions(): Promise<TutorTopicOption[]> {
  const overview = await getLearningOverview();
  const course = overview.course;
  if (!course) return [];

  const topics = await listTopicsForCourse(course.id);
  // Leaf objectives only — they carry the grounding topicId. Sections (no parent)
  // are headers. listTopicsForCourse already orders by sort_order.
  return topics
    .filter((t) => t.parentTopicId !== null)
    .map((t) => ({ id: t.id, title: t.title }));
}
