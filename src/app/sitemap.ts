import type { MetadataRoute } from 'next';
import { getAllPosts } from '@/modules/marketing/blog';
import { absoluteUrl } from '@/modules/marketing/seo';
import { listPreviewLessonPaths } from '@/modules/catalog';
import { PAPERS } from '@/modules/papers';

/**
 * XML sitemap for SEO. Lists the core public routes, every live paper's page, the free preview lessons (one per course, anon-readable), and
 * every published blog post. Reads request-bound (anon) Supabase data, so it
 * renders per request and degrades to the static routes if content is empty.
 */
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const core: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/courses'), lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: absoluteUrl('/pricing'), lastModified: now, changeFrequency: 'monthly', priority: 0.9 },
    { url: absoluteUrl('/blog'), lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: absoluteUrl('/science'), lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: absoluteUrl('/glossary'), lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: absoluteUrl('/terms'), lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: absoluteUrl('/privacy'), lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  // One page per paper with content (the per-class pages now redirect to the catalog).
  const courses: MetadataRoute.Sitemap = PAPERS.filter((p) => p.status !== 'development').map((p) => ({
    url: absoluteUrl(`/courses/${p.code.toLowerCase()}`),
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  // Free preview lessons (one per course) — the indexable "try a lesson" pages.
  let lessons: MetadataRoute.Sitemap = [];
  try {
    const paths = await listPreviewLessonPaths();
    lessons = paths.map((p) => ({
      url: absoluteUrl(`/courses/${p.courseSlug}/lessons/${p.lessonSlug}`),
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }));
  } catch {
    lessons = [];
  }

  let posts: MetadataRoute.Sitemap = [];
  try {
    const all = await getAllPosts();
    posts = all.map((p) => ({
      url: absoluteUrl(`/blog/${p.slug}`),
      lastModified: new Date(p.frontmatter.date),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    }));
  } catch {
    posts = [];
  }

  return [...core, ...courses, ...lessons, ...posts];
}
