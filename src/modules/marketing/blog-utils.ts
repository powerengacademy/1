import matter from 'gray-matter';
import { z } from 'zod';
import { Locale } from '@/contracts';

/**
 * @module modules/marketing/blog-utils
 * PURE blog helpers — frontmatter schema, parsing, sorting, publish filtering.
 * No `server-only`, no fs, so this is safely unit-testable in any environment.
 * The fs-backed loader (`blog.ts`) builds on these.
 */

/** Validated frontmatter for a blog post. Unknown extra keys are ignored. */
export const PostFrontmatter = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD'),
  // Institutional byline — never a credential the team doesn't hold.
  author: z.string().min(1).default('Power Eng Academy'),
  tags: z.array(z.string()).default([]),
  locale: Locale.default('en'),
  draft: z.boolean().default(false),
});
export type PostFrontmatter = z.infer<typeof PostFrontmatter>;

/** A loaded post: validated frontmatter + slug + raw MDX body. */
export interface BlogPost {
  slug: string;
  frontmatter: PostFrontmatter;
  content: string;
}

/** A list-view post without the (potentially large) MDX body. */
export type BlogPostMeta = Omit<BlogPost, 'content'>;

/** Derive a URL slug from a filename, stripping the .mdx/.md extension. */
export function slugFromFilename(filename: string): string {
  return filename.replace(/\.mdx?$/i, '');
}

/** True for files we treat as posts. */
export function isMdxFile(filename: string): boolean {
  return /\.mdx?$/i.test(filename);
}

/**
 * Parse a raw MDX file's text into a BlogPost. Pure — throws if the frontmatter
 * fails validation so a malformed post is a build error, not a silently-empty
 * page.
 */
export function parsePost(slug: string, raw: string): BlogPost {
  const { data, content } = matter(raw);
  const frontmatter = PostFrontmatter.parse(data);
  return { slug, frontmatter, content };
}

/** Newest-first by date, then alphabetical by title for stable ties. Pure. */
export function sortPostsByDateDesc<T extends { frontmatter: PostFrontmatter }>(posts: T[]): T[] {
  return [...posts].sort((a, b) => {
    if (a.frontmatter.date !== b.frontmatter.date) {
      return a.frontmatter.date < b.frontmatter.date ? 1 : -1;
    }
    return a.frontmatter.title.localeCompare(b.frontmatter.title);
  });
}

/** Hide drafts in production; show them in dev for previewing. Pure. */
export function isPublished(post: BlogPost, isDev = process.env.NODE_ENV !== 'production'): boolean {
  return isDev || !post.frontmatter.draft;
}

/** True if a slug is a safe, route-able identifier (guards path traversal). */
export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9-]+$/i.test(slug);
}

/**
 * Derived reading time at 225 wpm — a computed fact, not a claim. Strips code
 * fences and any frontmatter remnants before counting. Always at least 1.
 */
export function readingTimeMinutes(content: string): number {
  const stripped = content
    .replace(/^---[\s\S]*?---/, '')
    .replace(/```[\s\S]*?```/g, ' ');
  const words = stripped.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 225));
}

/**
 * Neighbours of `slug` in a newest-first list: `prev` is the NEWER post,
 * `next` the older one (reading forward through the log). Pure.
 */
export function adjacentInList<T extends { slug: string }>(
  posts: T[],
  slug: string,
): { prev: T | null; next: T | null } {
  const i = posts.findIndex((p) => p.slug === slug);
  if (i === -1) return { prev: null, next: null };
  return { prev: posts[i - 1] ?? null, next: posts[i + 1] ?? null };
}
