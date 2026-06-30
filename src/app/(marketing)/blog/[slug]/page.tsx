import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { format } from 'date-fns';
import { MDXRemote } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';
import { Badge, Button, Card, Container } from '@/components/ui';
import { SITE } from '@/contracts';
import { getAllPostSlugs, getPostBySlug } from '@/modules/marketing/blog';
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

      <Container as="article" className="pb-16 pt-10 sm:pt-14">
        <div className="mx-auto max-w-2xl">
          <Link
            href="/blog"
            className="inline-flex min-h-[44px] items-center text-[14px] text-text-muted transition-colors duration-fast hover:text-accent"
          >
            ← Back to blog
          </Link>

          <header className="mt-6 flex flex-col gap-3">
            <h1 className="font-serif text-display-2 font-semibold leading-tight text-text">{title}</h1>
            <p className="font-mono text-micro uppercase tracking-wide text-text-muted">
              {formatDate(date)} · {author}
            </p>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <Badge key={tag} tone="neutral" mono>
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </header>

          <div className="prose mt-8 max-w-none text-body-lg text-text prose-headings:font-serif prose-headings:text-text prose-p:text-text-secondary prose-strong:text-text prose-a:text-accent prose-li:text-text-secondary">
            <MDXRemote
              source={post.content}
              options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }}
            />
          </div>

          {/* End-of-article conversion CTA — every SEO read funnels forward (audit). */}
          <Card
            variant="feature"
            padding="lg"
            className="mt-12 flex flex-col items-center gap-4 text-center"
          >
            <h2 className="font-serif text-card-h3 font-semibold text-text">
              Put this into practice
            </h2>
            <p className="text-body text-text-secondary">
              Take your first lesson and placement diagnostic free — no card required.
            </p>
            <Button asChild size="lg">
              <Link href="/onboarding">Start free</Link>
            </Button>
          </Card>
        </div>
      </Container>
    </div>
  );
}
