import { describe, expect, it } from 'vitest';
import { Course, Lesson, Paper, Topic } from '@/contracts';
import type { Database } from '@/lib/supabase/database.types';
import { mapCourse, mapLesson, mapPaper, mapTopic } from '../mappers';

const TS = '2024-01-01T00:00:00.000Z';

describe('catalog mappers produce contract-valid domain models', () => {
  it('mapCourse maps snake_case row -> camelCase Course', () => {
    const row: Database['public']['Tables']['courses']['Row'] = {
      id: '00000000-0000-0000-0000-000000000001',
      slug: '3rd-class',
      class_level: '3rd',
      title: '3rd Class',
      subtitle: 'Climb to chief',
      description: null,
      exam_question_count: 100,
      pass_mark: 0.65,
      est_study_hours: 120,
      sort_order: 2,
      status: 'published',
      locale: 'en',
      created_at: TS,
      updated_at: TS,
    };
    const course = mapCourse(row);
    expect(course.slug).toBe('3rd-class');
    expect(course.classLevel).toBe('3rd');
    expect(course.examQuestionCount).toBe(100);
    expect(() => Course.parse(course)).not.toThrow();
  });

  it('mapPaper maps row -> Paper', () => {
    const row: Database['public']['Tables']['papers']['Row'] = {
      id: '00000000-0000-0000-0000-000000000002',
      course_id: '00000000-0000-0000-0000-000000000001',
      code: '3A1',
      title: 'Paper A1',
      description: null,
      exam_weight: 0.5,
      question_count: 50,
      sort_order: 0,
      created_at: TS,
      updated_at: TS,
    };
    const paper = mapPaper(row);
    expect(paper.code).toBe('3A1');
    expect(paper.examWeight).toBe(0.5);
    expect(() => Paper.parse(paper)).not.toThrow();
  });

  it('mapTopic maps row -> Topic incl. self-ref parent', () => {
    const row: Database['public']['Tables']['topics']['Row'] = {
      id: '00000000-0000-0000-0000-000000000003',
      course_id: '00000000-0000-0000-0000-000000000001',
      paper_id: '00000000-0000-0000-0000-000000000002',
      parent_topic_id: '00000000-0000-0000-0000-000000000004',
      slug: 'boilers',
      title: 'Boilers',
      description: null,
      weight: 0.2,
      sort_order: 1,
      created_at: TS,
      updated_at: TS,
    };
    const t = mapTopic(row);
    expect(t.parentTopicId).toBe('00000000-0000-0000-0000-000000000004');
    expect(t.weight).toBe(0.2);
    expect(() => Topic.parse(t)).not.toThrow();
  });

  it('mapLesson maps row -> Lesson', () => {
    const row: Database['public']['Tables']['lessons']['Row'] = {
      id: '00000000-0000-0000-0000-000000000005',
      topic_id: '00000000-0000-0000-0000-000000000003',
      slug: 'boiler-safety',
      title: 'Boiler Safety',
      summary: 'Stay alive.',
      body: '# Hello',
      est_minutes: 8,
      sort_order: 0,
      status: 'published',
      locale: 'en',
      created_at: TS,
      updated_at: TS,
    };
    const l = mapLesson(row);
    expect(l.topicId).toBe('00000000-0000-0000-0000-000000000003');
    expect(l.estMinutes).toBe(8);
    expect(() => Lesson.parse(l)).not.toThrow();
  });
});
