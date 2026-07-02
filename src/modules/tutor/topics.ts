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

/** Every targetable unit in the learner's current class, grouped + ordered —
 *  scoped to the entitled/focused path (a Paper Pass never targets another
 *  paper's objectives). */
export async function loadTutorTopicOptions(): Promise<TutorTopicOption[]> {
  const overview = await getLearningOverview();
  const course = overview.course;
  if (!course) return [];
  const options = await loadObjectiveOptions(course.id);
  // The overview's path is already entitlement- and focus-scoped — mirror it.
  const allowed = new Set(
    overview.path.sections.flatMap((s) => s.objectives.map((o) => o.objectiveId)),
  );
  const scoped = options.filter((o) => allowed.has(o.id));
  return scoped.length > 0 ? scoped : options;
}
