/**
 * @module modules/catalog/syllabus
 * Pure logic that turns a flat list of topics (self-referential via
 * parent_topic_id) into the nested SOPEEC syllabus tree the course-detail
 * Accordion renders, plus exam-weighting helpers. No I/O — unit-tested.
 */
import type { Lesson, Paper, Topic } from '@/contracts';

/** A syllabus node: a topic plus its ordered child subtree and any lessons. */
export interface SyllabusNode {
  topic: Topic;
  /** Depth from the root of its paper group (0 = top-level unit). */
  depth: number;
  children: SyllabusNode[];
  lessons: Lesson[];
}

/** A paper grouping its root-level topics — the top tier of the course tree. */
export interface PaperGroup {
  paper: Paper | null;
  topics: SyllabusNode[];
  /** Sum of the immediate (root) topic weights under this paper, 0-1. */
  weight: number;
}

function byOrder<T extends { sortOrder: number; title: string }>(a: T, b: T): number {
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
  return a.title.localeCompare(b.title);
}

/**
 * Build the nested topic forest from a flat topic list. Topics referencing a
 * missing/cyclic parent are promoted to roots so nothing is silently dropped.
 * Lessons (optional) are attached to their owning topic, ordered.
 */
export function buildTopicTree(topics: Topic[], lessons: Lesson[] = []): SyllabusNode[] {
  const lessonsByTopic = new Map<string, Lesson[]>();
  for (const lesson of lessons) {
    const list = lessonsByTopic.get(lesson.topicId);
    if (list) list.push(lesson);
    else lessonsByTopic.set(lesson.topicId, [lesson]);
  }

  const nodes = new Map<string, SyllabusNode>();
  for (const topic of topics) {
    nodes.set(topic.id, {
      topic,
      depth: 0,
      children: [],
      lessons: (lessonsByTopic.get(topic.id) ?? []).slice().sort(byOrder),
    });
  }

  const roots: SyllabusNode[] = [];
  for (const node of nodes.values()) {
    const parentId = node.topic.parentTopicId;
    const parent = parentId ? nodes.get(parentId) : undefined;
    // Guard against self-reference; treat dangling parents as roots.
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  }

  const assignDepth = (node: SyllabusNode, depth: number): void => {
    node.depth = depth;
    node.children.sort((a, b) => byOrder(a.topic, b.topic));
    for (const child of node.children) assignDepth(child, depth + 1);
  };
  roots.sort((a, b) => byOrder(a.topic, b.topic));
  for (const root of roots) assignDepth(root, 0);

  return roots;
}

/**
 * Group root topics under their paper (topics with no paper fall into a single
 * trailing null-paper group). Returns papers in sort order, each with the sum
 * of its root-topic exam weights.
 */
export function buildSyllabusTree(
  papers: Paper[],
  topics: Topic[],
  lessons: Lesson[] = [],
): PaperGroup[] {
  const tree = buildTopicTree(topics, lessons);
  const rootsByPaper = new Map<string | null, SyllabusNode[]>();
  for (const node of tree) {
    const key = node.topic.paperId ?? null;
    const list = rootsByPaper.get(key);
    if (list) list.push(node);
    else rootsByPaper.set(key, [node]);
  }

  const groups: PaperGroup[] = [];
  for (const paper of papers.slice().sort(byOrder)) {
    const groupTopics = rootsByPaper.get(paper.id) ?? [];
    groups.push({ paper, topics: groupTopics, weight: sumWeights(groupTopics) });
  }

  const orphanTopics = rootsByPaper.get(null) ?? [];
  if (orphanTopics.length > 0) {
    groups.push({ paper: null, topics: orphanTopics, weight: sumWeights(orphanTopics) });
  }

  return groups;
}

function sumWeights(nodes: SyllabusNode[]): number {
  return nodes.reduce((acc, n) => acc + (n.topic.weight ?? 0), 0);
}

/** Count every topic in a node subtree (inclusive). */
export function countTopics(nodes: SyllabusNode[]): number {
  let total = 0;
  for (const node of nodes) total += 1 + countTopics(node.children);
  return total;
}

/** Total lessons across a node subtree (inclusive). */
export function countLessons(nodes: SyllabusNode[]): number {
  let total = 0;
  for (const node of nodes) total += node.lessons.length + countLessons(node.children);
  return total;
}

/** Format a 0-1 exam weight as a rounded percentage label (null -> null). */
export function formatWeight(weight: number | null | undefined): string | null {
  if (weight == null || weight <= 0) return null;
  return `${Math.round(weight * 100)}%`;
}
