import 'server-only';
import { getLearningOverview } from '@/modules/learning/data';
import { loadObjectiveOptions } from '@/modules/catalog/objective-groups';

/**
 * @module modules/tutor/topics (server-only)
 * Topic options for the tutor's OPTIONAL objective picker — the Chief works
 * without a selected objective; targeting only sharpens grounding. Options
 * carry the shared "Paper {code} · {PanGlobal section}" group label (see
 * catalog/objective-groups). Degrades to an empty list when there is no
 * current course — the chat then keeps its built-in fallback options.
 */

export interface TutorTopicOption {
  /** Real topic UUID — grounds the tutor and drives mastery. */
  id: string;
  /** Objective title shown in the picker. */
  title: string;
  /** Group header: "Paper {code} · {section title}" (PanGlobal unit). */
  group: string;
}

/** Every targetable unit in the learner's current class, grouped + ordered. */
export async function loadTutorTopicOptions(): Promise<TutorTopicOption[]> {
  const overview = await getLearningOverview();
  const course = overview.course;
  if (!course) return [];
  return loadObjectiveOptions(course.id);
}
