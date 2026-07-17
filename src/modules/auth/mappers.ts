import type { Profile } from '@/contracts';
import type { Database } from '@/lib/supabase/database.types';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];

/**
 * Data-boundary mapper: raw snake_case `profiles` row -> camelCase domain
 * `Profile` (CLAUDE.md / ARCHITECTURE.md §4). Keep mapping at the edge so the
 * rest of the module passes the domain model around.
 */
export function rowToProfile(row: ProfileRow): Profile {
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

/** True once the learner has completed onboarding (target class + onboardedAt set). */
export function isOnboarded(profile: Pick<Profile, 'onboardedAt'> | null): boolean {
  return Boolean(profile?.onboardedAt);
}
