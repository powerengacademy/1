import { describe, expect, it } from 'vitest';
import type { Lesson, Paper, Topic } from '@/contracts';
import {
  buildTopicTree,
  buildSyllabusTree,
  countTopics,
  countLessons,
  formatWeight,
} from '../syllabus';

const TS = '2024-01-01T00:00:00.000Z';

function topic(partial: Partial<Topic> & Pick<Topic, 'id'>): Topic {
  return {
    courseId: 'course-1',
    paperId: null,
    parentTopicId: null,
    slug: partial.id,
    title: partial.id,
    description: null,
    weight: null,
    sortOrder: 0,
    createdAt: TS,
    updatedAt: TS,
    ...partial,
  };
}

function paper(partial: Partial<Paper> & Pick<Paper, 'id'>): Paper {
  return {
    courseId: 'course-1',
    code: partial.id,
    title: partial.id,
    description: null,
    examWeight: null,
    questionCount: null,
    sortOrder: 0,
    createdAt: TS,
    updatedAt: TS,
    ...partial,
  };
}

function lesson(partial: Partial<Lesson> & Pick<Lesson, 'id' | 'topicId'>): Lesson {
  return {
    slug: partial.id,
    title: partial.id,
    summary: null,
    body: null,
    estMinutes: null,
    sortOrder: 0,
    status: 'published',
    locale: 'en',
    createdAt: TS,
    updatedAt: TS,
    ...partial,
  };
}

describe('buildTopicTree', () => {
  it('nests children under parents', () => {
    const tree = buildTopicTree([
      topic({ id: 'root' }),
      topic({ id: 'child', parentTopicId: 'root' }),
      topic({ id: 'grandchild', parentTopicId: 'child' }),
    ]);
    expect(tree).toHaveLength(1);
    const root = tree[0]!;
    expect(root.topic.id).toBe('root');
    expect(root.depth).toBe(0);
    const child = root.children[0]!;
    expect(child.topic.id).toBe('child');
    expect(child.depth).toBe(1);
    const grandchild = child.children[0]!;
    expect(grandchild.topic.id).toBe('grandchild');
    expect(grandchild.depth).toBe(2);
  });

  it('orders siblings by sortOrder then title', () => {
    const tree = buildTopicTree([
      topic({ id: 'b', sortOrder: 1 }),
      topic({ id: 'a', sortOrder: 0 }),
      topic({ id: 'c', sortOrder: 0 }),
    ]);
    expect(tree.map((n) => n.topic.id)).toEqual(['a', 'c', 'b']);
  });

  it('promotes topics with a dangling parent to roots (no silent drop)', () => {
    const tree = buildTopicTree([topic({ id: 'orphan', parentTopicId: 'missing' })]);
    expect(tree).toHaveLength(1);
    expect(tree[0]!.topic.id).toBe('orphan');
  });

  it('does not loop on a self-referential topic', () => {
    const tree = buildTopicTree([topic({ id: 'self', parentTopicId: 'self' })]);
    expect(tree).toHaveLength(1);
    expect(tree[0]!.topic.id).toBe('self');
  });

  it('attaches lessons to their owning topic, ordered', () => {
    const tree = buildTopicTree(
      [topic({ id: 'root' })],
      [
        lesson({ id: 'l2', topicId: 'root', sortOrder: 1 }),
        lesson({ id: 'l1', topicId: 'root', sortOrder: 0 }),
      ],
    );
    expect(tree[0]!.lessons.map((l) => l.id)).toEqual(['l1', 'l2']);
  });

  it('returns an empty forest for no topics', () => {
    expect(buildTopicTree([])).toEqual([]);
  });
});

describe('buildSyllabusTree', () => {
  it('groups root topics under their paper and sums root weights', () => {
    const groups = buildSyllabusTree(
      [paper({ id: 'p1', sortOrder: 0 })],
      [
        topic({ id: 't1', paperId: 'p1', weight: 0.3 }),
        topic({ id: 't2', paperId: 'p1', weight: 0.2 }),
        topic({ id: 'sub', paperId: 'p1', parentTopicId: 't1', weight: 0.9 }),
      ],
    );
    expect(groups).toHaveLength(1);
    const group = groups[0]!;
    expect(group.paper?.id).toBe('p1');
    // only root topics count toward the group weight (child excluded)
    expect(group.weight).toBeCloseTo(0.5);
    expect(group.topics).toHaveLength(2);
  });

  it('puts paperless topics into a trailing null-paper group', () => {
    const groups = buildSyllabusTree([paper({ id: 'p1' })], [topic({ id: 'loose' })]);
    const last = groups[groups.length - 1]!;
    expect(last.paper).toBeNull();
    expect(last.topics[0]!.topic.id).toBe('loose');
  });

  it('orders papers by sortOrder', () => {
    const groups = buildSyllabusTree(
      [paper({ id: 'b', sortOrder: 1 }), paper({ id: 'a', sortOrder: 0 })],
      [topic({ id: 't', paperId: 'a' }), topic({ id: 'u', paperId: 'b' })],
    );
    expect(groups.map((g) => g.paper?.id)).toEqual(['a', 'b']);
  });
});

describe('countTopics / countLessons', () => {
  it('counts topics across the subtree inclusively', () => {
    const tree = buildTopicTree([
      topic({ id: 'root' }),
      topic({ id: 'a', parentTopicId: 'root' }),
      topic({ id: 'b', parentTopicId: 'a' }),
    ]);
    expect(countTopics(tree)).toBe(3);
  });

  it('counts lessons across the subtree inclusively', () => {
    const tree = buildTopicTree(
      [topic({ id: 'root' }), topic({ id: 'a', parentTopicId: 'root' })],
      [lesson({ id: 'l1', topicId: 'root' }), lesson({ id: 'l2', topicId: 'a' })],
    );
    expect(countLessons(tree)).toBe(2);
  });
});

describe('formatWeight', () => {
  it('formats a 0-1 fraction as a rounded percentage', () => {
    expect(formatWeight(0.25)).toBe('25%');
    expect(formatWeight(0.333)).toBe('33%');
  });

  it('returns null for null, zero, or negative weights', () => {
    expect(formatWeight(null)).toBeNull();
    expect(formatWeight(undefined)).toBeNull();
    expect(formatWeight(0)).toBeNull();
    expect(formatWeight(-0.1)).toBeNull();
  });
});
