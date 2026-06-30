/**
 * @module modules/catalog/data
 * Typed, RLS-respecting catalog data access (server only). Queries courses,
 * papers, topics, and lessons via the request-bound Supabase client and maps
 * rows -> domain models. Only PUBLISHED content is surfaced to learners
 * (ContentStatus, CLAUDE.md §8). There is no seeded content yet, so every
 * accessor degrades to an empty result when Supabase is unconfigured or empty
 * — callers render graceful empty states.
 */
import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { CLASS_LEVELS } from '@/contracts';
import type { ClassLevel, Course, Lesson, Paper, Topic } from '@/contracts';
import { mapCourse, mapLesson, mapPaper, mapTopic } from './mappers';

/** Rank a course by the SOPEEC class ladder, then its own sort order. */
function courseLadderRank(course: Course): number {
  const idx = CLASS_LEVELS.indexOf(course.classLevel);
  return idx === -1 ? CLASS_LEVELS.length : idx;
}

/** All published courses, ordered by the class ladder (5th -> 1st, specialties). */
export async function listPublishedCourses(): Promise<Course[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('status', 'published')
    .order('sort_order', { ascending: true });
  if (error || !data) return [];
  return data
    .map(mapCourse)
    .sort((a, b) => courseLadderRank(a) - courseLadderRank(b) || a.sortOrder - b.sortOrder);
}

/**
 * Course/lesson slug pairs for every lesson the ANON role can read — i.e. the
 * free preview lessons (one objective per course, gated by the `preview` RLS
 * policy in migration 0021). Uses the request-bound (anon) client so RLS does
 * the filtering and the code never references the `preview` column directly:
 * before 0021 is applied this returns [] (anon sees no lessons); after, it
 * returns exactly the preview lessons. For the SEO sitemap.
 */
export async function listPreviewLessonPaths(): Promise<
  { courseSlug: string; lessonSlug: string }[]
> {
  if (!isSupabaseConfigured) return [];
  const supabase = createClient();
  const { data: lessons, error } = await supabase
    .from('lessons')
    .select('slug, topic_id')
    .eq('status', 'published');
  if (error || !lessons || lessons.length === 0) return [];

  const topicIds = [...new Set(lessons.map((l) => l.topic_id))];
  const { data: topics } = await supabase
    .from('topics')
    .select('id, course_id')
    .in('id', topicIds);
  const courseByTopic = new Map((topics ?? []).map((t) => [t.id, t.course_id]));

  const courses = await listPublishedCourses();
  const slugByCourse = new Map(courses.map((c) => [c.id, c.slug]));

  const paths: { courseSlug: string; lessonSlug: string }[] = [];
  for (const l of lessons) {
    const courseId = courseByTopic.get(l.topic_id);
    const courseSlug = courseId ? slugByCourse.get(courseId) : undefined;
    if (courseSlug) paths.push({ courseSlug, lessonSlug: l.slug });
  }
  return paths;
}

/** A single published course by slug, or null if missing/unpublished. */
export async function getPublishedCourseBySlug(slug: string): Promise<Course | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = createClient();
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error || !data) return null;
  return mapCourse(data);
}

/** The published course for a SOPEEC class (the learner's target), or null. */
export async function getPublishedCourseByClass(classLevel: ClassLevel): Promise<Course | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = createClient();
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('class_level', classLevel)
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return mapCourse(data);
}

/** Papers for a course, sorted. */
export async function listPapersForCourse(courseId: string): Promise<Paper[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from('papers')
    .select('*')
    .eq('course_id', courseId)
    .order('sort_order', { ascending: true });
  if (error || !data) return [];
  return data.map(mapPaper);
}

/** Every topic in a course (the flat syllabus list to build the tree from). */
export async function listTopicsForCourse(courseId: string): Promise<Topic[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from('topics')
    .select('*')
    .eq('course_id', courseId)
    .order('sort_order', { ascending: true });
  if (error || !data) return [];
  return data.map(mapTopic);
}

/** Published lessons across a course's topics, ordered. */
export async function listLessonsForCourse(courseId: string): Promise<Lesson[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = createClient();
  const topics = await listTopicsForCourse(courseId);
  if (topics.length === 0) return [];
  const { data, error } = await supabase
    .from('lessons')
    .select('*')
    .in(
      'topic_id',
      topics.map((t) => t.id),
    )
    .eq('status', 'published')
    .order('sort_order', { ascending: true });
  if (error || !data) return [];
  return data.map(mapLesson);
}

/** A single published lesson by its slug, scoped to a course's topics. */
export async function getPublishedLessonBySlug(
  courseId: string,
  lessonSlug: string,
): Promise<{ lesson: Lesson; topic: Topic } | null> {
  if (!isSupabaseConfigured) return null;
  const topics = await listTopicsForCourse(courseId);
  if (topics.length === 0) return null;
  const supabase = createClient();
  const { data, error } = await supabase
    .from('lessons')
    .select('*')
    .eq('slug', lessonSlug)
    .eq('status', 'published')
    .in(
      'topic_id',
      topics.map((t) => t.id),
    )
    .maybeSingle();
  if (error || !data) return null;
  const lesson = mapLesson(data);
  const topic = topics.find((t) => t.id === lesson.topicId);
  if (!topic) return null;
  return { lesson, topic };
}

/** Everything the course-detail page needs in one call. */
export interface CourseBundle {
  course: Course;
  papers: Paper[];
  topics: Topic[];
  lessons: Lesson[];
}

export async function getCourseBundle(slug: string): Promise<CourseBundle | null> {
  const course = await getPublishedCourseBySlug(slug);
  if (!course) return null;
  const [papers, topics, lessons] = await Promise.all([
    listPapersForCourse(course.id),
    listTopicsForCourse(course.id),
    listLessonsForCourse(course.id),
  ]);
  return { course, papers, topics, lessons };
}
