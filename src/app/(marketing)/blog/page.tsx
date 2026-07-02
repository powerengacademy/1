import Link from 'next/link';
import type { Metadata } from 'next';
import { format } from 'date-fns';
import { Badge, Card, Container, Eyebrow, SectionHeading } from '@/components/ui';
import { Reveal, RevealGroup } from '@/components/marketing';
import { SITE } from '@/contracts';
import { getAllPosts } from '@/modules/marketing/blog';
import { absoluteUrl } from '@/modules/marketing/seo';

export const metadata: Metadata = {
  title: 'Blog — exam prep, study guides & the trade',
  description:
    'Practical power engineering study guides, SOPEEC exam breakdowns, and career insight from a working, certified power engineer.',
  alternates: { canonical: absoluteUrl('/blog') },
};

function formatDate(date: string): string {
  try {
    return format(new Date(`${date}T00:00:00`), 'MMMM d, yyyy');
  } catch {
    return date;
  }
}

export default async function BlogIndexPage() {
  const posts = await getAllPosts();

  return (
    <div className="contents">
      <Container as="section" className="pb-16 pt-10 sm:pt-14">
        {/* STATIC: the fold/H1 zone is never view-gated (motion law + SEO). */}
        <SectionHeading
          eyebrow="The Power Eng Academy blog"
          title="Study guides, exam breakdowns & the trade"
          sub="Practical, plant-floor guidance on passing your next paper and building a career in power engineering."
          as="h1"
        />

        {posts.length === 0 ? (
          <Reveal standalone variant="plate">
            <Card variant="feature" padding="lg" className="mt-12 flex flex-col items-center gap-2 text-center">
              <Eyebrow>Coming soon</Eyebrow>
              <p className="text-body text-text-secondary">
                The first articles are on the way. Check back shortly for exam-prep guides and study
                tips.
              </p>
            </Card>
          </Reveal>
        ) : (
          <RevealGroup variant="ledger" className="mt-12 grid gap-5 sm:grid-cols-2">
            {posts.map((post) => (
              <Reveal key={post.slug} variant="ledger" className="h-full">
                <Link
                  href={`/blog/${post.slug}`}
                  className="block h-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                >
                  <Card interactive padding="lg" className="flex h-full flex-col gap-3">
                    <span className="font-mono text-micro uppercase tracking-wide text-text-muted">
                      {formatDate(post.frontmatter.date)} · {post.frontmatter.author}
                    </span>
                    <h2 className="font-serif text-card-h3 font-semibold text-text">
                      {post.frontmatter.title}
                    </h2>
                    <p className="flex-1 text-body text-text-secondary">
                      {post.frontmatter.description}
                    </p>
                    {post.frontmatter.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {post.frontmatter.tags.slice(0, 3).map((tag) => (
                          <Badge key={tag} tone="neutral" mono>
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </Card>
                </Link>
              </Reveal>
            ))}
          </RevealGroup>
        )}
      </Container>
    </div>
  );
}
