import 'server-only';
import { listPapersForCourse, listTopicsForCourse } from './data';

/**
 * @module modules/catalog/objective-groups (server-only)
 * ONE shared loader for "objective options with their paper + PanGlobal-section
 * group label" — consumed by every objective picker (the Chief's optional
 * targeting select, the practice drill picker). A bare objective title is
 * ambiguous across a whole class (founder); the group carries the context:
 * "Paper 4A · B2. Pumps and Compressors".
 */

export interface ObjectiveOption {
  /** Real topic UUID (matches questions.topicId / ?topic=). */
  id: string;
  /** Objective title. */
  title: string;
  /** Group header: "Paper {code} · {section title}" (PanGlobal unit). */
  group: string;
  /** Paper this objective sits under (via its section), for paper-level scoping. */
  paperId: string | null;
  paperCode: string | null;
}

/**
 * Every leaf objective in the course, with its group label, in TRUE syllabus
 * order: paper order → PanGlobal unit (section sortOrder) → objective
 * sortOrder. Never alphabetical — "Unit 10" must not sort before "Unit 2",
 * and objectives must read in the order the paper teaches them (founder).
 * Empty when the course has no topics yet.
 */
export async function loadObjectiveOptions(courseId: string): Promise<ObjectiveOption[]> {
  const [topics, papers] = await Promise.all([
    listTopicsForCourse(courseId),
    listPapersForCourse(courseId),
  ]);

  const paperCode = new Map(papers.map((p) => [p.id, p.code]));
  // Papers arrive in catalog order — index IS the paper's syllabus position.
  const paperOrder = new Map(papers.map((p, i) => [p.id, i]));
  // Sections (no parent) are the PanGlobal units — objectives group under them.
  const sections = new Map(topics.filter((t) => t.parentTopicId === null).map((t) => [t.id, t]));

  return topics
    .filter((t) => t.parentTopicId !== null)
    .map((t) => {
      const section = t.parentTopicId ? sections.get(t.parentTopicId) : undefined;
      const code = section?.paperId ? paperCode.get(section.paperId) : undefined;
      const group = [code ? `Paper ${code}` : null, section?.title ?? null]
        .filter(Boolean)
        .join(' · ');
      return {
        option: {
          id: t.id,
          title: t.title,
          group: group || 'Your class',
          paperId: section?.paperId ?? null,
          paperCode: code ?? null,
        },
        paperPos: section?.paperId ? (paperOrder.get(section.paperId) ?? 999) : 999,
        sectionPos: section?.sortOrder ?? 999,
        objectivePos: t.sortOrder ?? 999,
      };
    })
    .sort(
      (a, b) =>
        a.paperPos - b.paperPos ||
        a.sectionPos - b.sectionPos ||
        a.objectivePos - b.objectivePos ||
        a.option.title.localeCompare(b.option.title),
    )
    .map((x) => x.option);
}
