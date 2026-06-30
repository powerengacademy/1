/**
 * @module modules/catalog/seo
 * Pure schema.org structured-data builders for catalog pages (CLAUDE.md §2 SEO).
 * Returns plain JSON-LD objects; the page injects them via a <script> tag. No I/O.
 */
import { SITE } from '@/contracts';
import type { Course } from '@/contracts';
import { absoluteUrl, siteUrl } from '@/modules/marketing/seo';
import { classLevelLabel } from './labels';

export interface JsonLd {
  '@context': 'https://schema.org';
  [key: string]: unknown;
}

/** schema.org/Course JSON-LD for a course-detail page. */
export function courseJsonLd(course: Course): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description:
      course.description ??
      course.subtitle ??
      `${classLevelLabel(course.classLevel)} power engineering course at ${SITE.name}.`,
    url: absoluteUrl(`/courses/${course.slug}`),
    inLanguage: course.locale,
    courseCode: course.classLevel,
    provider: {
      '@type': 'EducationalOrganization',
      name: SITE.name,
      url: siteUrl(),
    },
  };
}

/** schema.org/ItemList JSON-LD for the catalog index. */
export function catalogJsonLd(courses: Course[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${SITE.name} course catalog`,
    itemListElement: courses.map((course, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: course.title,
      url: absoluteUrl(`/courses/${course.slug}`),
    })),
  };
}
