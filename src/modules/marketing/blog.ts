import 'server-only';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  adjacentInList,
  isMdxFile,
  isPublished,
  isValidSlug,
  parsePost,
  slugFromFilename,
  sortPostsByDateDesc,
  type BlogPost,
  type BlogPostMeta,
} from './blog-utils';

/**
 * @module modules/marketing/blog
 * The fs-backed MDX blog loader. Posts live as `content/blog/*.mdx` with YAML
 * frontmatter; we read them at build/request time with gray-matter (via the
 * pure helpers in blog-utils) and expose a small, typed API consumed by the
 * (marketing)/blog routes. The MDX body is rendered separately by
 * next-mdx-remote/rsc in the route component. `server-only` keeps fs off the
 * client bundle.
 */

export { PostFrontmatter, type BlogPost, type BlogPostMeta } from './blog-utils';

const BLOG_DIR = path.join(process.cwd(), 'content', 'blog');

async function readBlogDir(): Promise<string[]> {
  try {
    return await fs.readdir(BLOG_DIR);
  } catch {
    // No content directory yet — graceful empty state (no seeded content).
    return [];
  }
}

/** Load every published post's metadata, newest first. Empty array if none. */
export async function getAllPosts(): Promise<BlogPostMeta[]> {
  const files = (await readBlogDir()).filter(isMdxFile);
  const posts: BlogPost[] = [];
  for (const file of files) {
    const raw = await fs.readFile(path.join(BLOG_DIR, file), 'utf8');
    const post = parsePost(slugFromFilename(file), raw);
    if (isPublished(post)) posts.push(post);
  }
  return sortPostsByDateDesc(posts).map(({ content: _content, ...meta }) => meta);
}

/** Load a single post by slug, or null if it does not exist / is unpublished. */
export async function getPostBySlug(slug: string): Promise<BlogPost | null> {
  if (!isValidSlug(slug)) return null; // guard path traversal
  for (const ext of ['mdx', 'md']) {
    const filePath = path.join(BLOG_DIR, `${slug}.${ext}`);
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const post = parsePost(slug, raw);
      return isPublished(post) ? post : null;
    } catch {
      // try next extension
    }
  }
  return null;
}

/** All slugs for generateStaticParams. */
export async function getAllPostSlugs(): Promise<string[]> {
  const posts = await getAllPosts();
  return posts.map((p) => p.slug);
}

/** Neighbouring entries in the newest-first log — for the continue-the-log ledger. */
export async function getAdjacentPosts(
  slug: string,
): Promise<{ prev: BlogPostMeta | null; next: BlogPostMeta | null }> {
  const posts = await getAllPosts();
  return adjacentInList(posts, slug);
}
