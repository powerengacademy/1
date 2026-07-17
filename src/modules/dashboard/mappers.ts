import type { Database } from '@/lib/supabase/database.types';
import type { Mastery, Profile, StudyDay, Topic } from '@/contracts';

/**
 * Row <-> domain mappers at the dashboard's data boundary (ARCHITECTURE §4).
 * Raw Supabase rows are snake_case; the rest of the module works in camelCase
 * domain models from `@/contracts`. Keep mapping here at the edge.
 */

type Tables = Database['public']['Tables'];
type ProfileRow = Tables['profiles']['Row'];
type MasteryRow = Tables['mastery']['Row'];
type StudyDayRow = Tables['study_days']['Row'];
type TopicRow = Tables['topics']['Row'];

export function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    fullName: row.full_name,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    locale: row.locale,
    role: row.role,
    targetClass: row.target_class,
    targetPaper: row.target_paper,
    examDate: row.exam_date,
    goal: row.goal,
    onboardedAt: row.onboarded_at,
    firstName: row.first_name,
    persona: row.persona,
    studyPace: row.study_pace,
    firstLessonBegun: row.first_lesson_begun,
    motivatorMomentsShown: Array.isArray(row.motivator_moments_shown)
      ? (row.motivator_moments_shown as string[])
      : [],
    lastSeenAt: row.last_seen_at ?? null,
    timezone: row.timezone ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapMastery(row: MasteryRow): Mastery {
  return {
    id: row.id,
    userId: row.user_id,
    topicId: row.topic_id,
    score: row.score,
    attemptsCount: row.attempts_count,
    lastPracticedAt: row.last_practiced_at,
    updatedAt: row.updated_at,
  };
}

export function mapStudyDay(row: StudyDayRow): StudyDay {
  return {
    id: row.id,
    userId: row.user_id,
    day: row.day,
    minutes: row.minutes,
    questionsAnswered: row.questions_answered,
    xp: row.xp,
    createdAt: row.created_at,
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
