import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { format } from 'date-fns';
import { MDXRemote } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';
import { Badge, Button, Container } from '@/components/ui';
import { Reveal } from '@/components/marketing';
import { MDX_PLATES } from '@/components/marketing/mdx-plates';
import { ReadingRedline } from '@/components/marketing/reading-redline';
import { SITE } from '@/contracts';
import { getAdjacentPosts, getAllPostSlugs, getPostBySlug } from '@/modules/marketing/blog';
import { readingTimeMinutes } from '@/modules/marketing/blog-utils';
import { JsonLd, absoluteUrl, blogPostingJsonLd } from '@/modules/marketing';

interface PageProps {
  params: { slug: string };
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const slugs = await getAllPostSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const post = await getPostBySlug(params.slug);
  if (!post) return { title: 'Article not found' };

  const { title, description, date, author, tags } = post.frontmatter;
  const url = absoluteUrl(`/blog/${post.slug}`);
  return {
    title,
    description,
    alternates: { canonical: url },
    keywords: tags,
    authors: [{ name: author }],
    openGraph: {
      title,
      description,
      url,
      siteName: SITE.name,
      type: 'article',
      publishedTime: date,
      authors: [author],
      tags: [...tags],
    },
  };
}

function formatDate(date: string): string {
  try {
    return format(new Date(`${date}T00:00:00`), 'MMMM d, yyyy');
  } catch {
    return date;
  }
}

export default async function BlogPostPage({ params }: PageProps) {
  const post = await getPostBySlug(params.slug);
  if (!post) notFound();

  const { title, description, date, author, tags } = post.frontmatter;
  const minutes = readingTimeMinutes(post.content);
  const { prev, next } = await getAdjacentPosts(post.slug);
  const neighbours = [prev, next].filter(
    (p): p is NonNullable<typeof p> => p !== null,
  );

  return (
    <div className="contents">
      <JsonLd
        data={blogPostingJsonLd({
          title,
          description,
          slug: post.slug,
          datePublished: date,
          author,
          tags,
        })}
      />

      {/* Scroll-progress redline under the sticky header — long-read instrument. */}
      <ReadingRedline />

      <Container as="article" className="pb-16 pt-10 sm:pt-14">
        {/* Two-column at lg: the 672px prose measure plus a sticky reading rail
            — a lone centered column left ~380px of empty margin each side at
            1440 (audit finding). */}
        <div className="mx-auto max-w-2xl lg:mx-0 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,672px)_minmax(0,1fr)] lg:justify-center lg:gap-x-14">
        <div className="min-w-0">
          <Link
            href="/blog"
            className="inline-flex min-h-[44px] items-center text-[14px] text-text-muted transition-colors duration-fast hover:text-accent"
          >
            ← Back to blog
          </Link>

          <header className="mt-6 flex flex-col gap-3">
            {/* H1 is the LCP element — never animation-gated. */}
            <h1 className="font-serif text-display-2 font-semibold leading-tight text-text">{title}</h1>
            {/* The byline plate — the logbook stamp (below the H1, so it may Reveal). */}
            <Reveal standalone variant="plate">
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-surface-1 px-5 py-4 shadow-card">
                {/* Tick grouped with the byline, segments non-breaking — the
                    counter used to split "· 2 / MIN READ" and the tick wrapped
                    onto its own row at 375 (audit finding). */}
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-mono text-micro uppercase tracking-wide text-text-muted">
                  <span
                    aria-hidden="true"
                    className="inline-block h-3 w-[3px] shrink-0 rounded-sm bg-danger"
                  />
                  <span className="whitespace-nowrap">{formatDate(date)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">{author}</span>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">{minutes} min read</span>
                </span>
                {tags.length > 0 && (
                  <span className="flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <Badge key={tag} tone="neutral" mono>
                        {tag}
                      </Badge>
                    ))}
                  </span>
                )}
              </div>
            </Reveal>
          </header>

          <div className="prose mt-8 max-w-none text-body-lg text-text prose-headings:font-serif prose-headings:text-text prose-p:text-text-secondary prose-strong:text-text prose-a:text-accent prose-li:text-text-secondary">
            <MDXRemote
              source={post.content}
              components={MDX_PLATES}
              options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }}
            />
          </div>

          {/* End-of-post next-action band — every SEO read funnels forward. */}
          <Reveal standalone variant="plate">
            <div className="mt-12 overflow-hidden rounded-2xl bg-iron text-on-iron">
              <div className="flex flex-col items-start gap-4 p-6 sm:p-8">
                <p className="flex items-center gap-2 font-mono text-label uppercase tracking-label text-on-iron-muted">
                  <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
                  Next action
                </p>
                <h2 className="font-serif text-h2 font-semibold text-on-iron">
                  Put this into practice
                </h2>
                <p className="text-body text-on-iron-muted">
                  Take your first lesson and placement diagnostic free — no card required.
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <Button asChild size="lg">
                    <Link href="/onboarding">Start free</Link>
                  </Button>
                  <Link
                    href="/#sample"
                    className="inline-flex min-h-[44px] items-center font-medium text-accent-bright underline underline-offset-4"
                  >
                    Try a sample question
                  </Link>
                </div>
              </div>
              <div aria-hidden="true" className="h-[3px] bg-iron-700">
                <div className="h-full w-full bg-accent-bright" />
              </div>
            </div>
          </Reveal>

          {/* Continue the log — adjacent entries (internal linking). */}
          {neighbours.length > 0 && (
            <nav aria-label="More from the log" className="mt-10">
              <p className="pb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
                More from the log
              </p>
              <div className="divide-y divide-border border-y border-border">
                {neighbours.map((p) => (
                  <Link
                    key={p.slug}
                    href={`/blog/${p.slug}`}
                    className="group relative grid gap-1 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg sm:grid-cols-[140px_1fr] sm:gap-6 sm:pl-4"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-0 hidden h-full w-[3px] origin-top scale-y-0 bg-accent transition-transform duration-200 group-hover:scale-y-100 sm:block"
                    />
                    <span className="font-mono text-micro uppercase tracking-wide text-text-muted [font-variant-numeric:tabular-nums]">
                      {formatDate(p.frontmatter.date)}
                    </span>
                    <span className="font-serif text-card-h3 font-semibold text-text transition-colors group-hover:text-accent">
                      {p.frontmatter.title}
                    </span>
                  </Link>
                ))}
              </div>
            </nav>
          )}
        </div>

          {/* THE READING RAIL (lg only) — the article's instruments: entry
              stamp, tags, adjacent entries, and the quiet ask. All real data
              already on the page. */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 flex flex-col gap-4">
              <div className="rounded-xl border border-border bg-surface-1 p-5 shadow-card">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
                  This entry
                </p>
                <p className="mt-2 font-mono text-micro uppercase tracking-wide text-text-secondary">
                  {formatDate(date)} · {minutes} min read
                </p>
                {tags.length > 0 && (
                  <p className="mt-3 flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <Badge key={tag} tone="neutral" mono>
                        {tag}
                      </Badge>
                    ))}
                  </p>
                )}
              </div>
              {neighbours.length > 0 && (
                <div className="rounded-xl border border-border bg-surface-1 p-5 shadow-card">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
                    More from the log
                  </p>
                  <div className="mt-2 flex flex-col gap-2">
                    {neighbours.map((p) => (
                      <Link
                        key={p.slug}
                        href={`/blog/${p.slug}`}
                        className="text-[14px] font-medium text-text-secondary underline-offset-4 transition-colors hover:text-accent hover:underline"
                      >
                        {p.frontmatter.title}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              <Link
                href="/onboarding"
                className="inline-flex min-h-[44px] items-center font-medium text-accent underline underline-offset-4"
              >
                Start free — no card →
              </Link>
            </div>
          </aside>
        </div>
      </Container>
    </div>
  );
}
