/**
 * @module modules/catalog
 * Module C — course catalog, the SOPEEC syllabus tree, and lesson rendering.
 * Public surface: typed data access (server only), row->domain mappers, the
 * pure syllabus-tree builder, and presentation label helpers. Page components
 * live under src/app/(app)/courses/**.
 */
export * from './mappers';
export * from './syllabus';
export * from './labels';
export * from './seo';
export {
  listPublishedCourses,
  listPreviewLessonPaths,
  getPublishedCourseBySlug,
  getPublishedCourseByClass,
  listPapersForCourse,
  listTopicsForCourse,
  listLessonsForCourse,
  getPublishedLessonBySlug,
  getCourseBundle,
  type CourseBundle,
} from './data';
