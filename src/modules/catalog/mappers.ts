/**
 * @module modules/catalog/mappers
 * Pure row -> domain mappers for the catalog (courses, papers, topics, lessons).
 * The Supabase rows are snake_case (database.types); the app exchanges the
 * camelCase domain models from `@/contracts`. Mapping happens at the data
 * boundary so the rest of the module is contract-typed. These functions are
 * pure (no I/O) and unit-tested.
 */
import type { Course, Lesson, Paper, Topic } from '@/contracts';
import type { Database } from '@/lib/supabase/database.types';

type CourseRow = Database['public']['Tables']['courses']['Row'];
type PaperRow = Database['public']['Tables']['papers']['Row'];
type TopicRow = Database['public']['Tables']['topics']['Row'];
type LessonRow = Database['public']['Tables']['lessons']['Row'];

export function mapCourse(row: CourseRow): Course {
  return {
    id: row.id,
    slug: row.slug,
    classLevel: row.class_level,
    title: row.title,
    subtitle: row.subtitle,
    description: row.description,
    examQuestionCount: row.exam_question_count,
    passMark: row.pass_mark,
    estStudyHours: row.est_study_hours,
    sortOrder: row.sort_order,
    status: row.status,
    locale: row.locale,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapPaper(row: PaperRow): Paper {
  return {
    id: row.id,
    courseId: row.course_id,
    code: row.code,
    title: row.title,
    description: row.description,
    examWeight: row.exam_weight,
    questionCount: row.question_count,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapTopic(row: TopicRow): Topic {
  return {
    id: row.id,
    courseId: row.course_id,
    paperId: row.paper_id,
    parentTopicId: row.parent_topic_id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    weight: row.weight,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapLesson(row: LessonRow): Lesson {
  return {
    id: row.id,
    topicId: row.topic_id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    body: row.body,
    estMinutes: row.est_minutes,
    sortOrder: row.sort_order,
    status: row.status,
    locale: row.locale,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
