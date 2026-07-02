import Link from 'next/link';
import type { Metadata } from 'next';
import { format } from 'date-fns';
import { Badge, Card, Container, Eyebrow } from '@/components/ui';
import { Reveal, RevealGroup } from '@/components/marketing';
import { IronMasthead } from '@/components/marketing/iron-masthead';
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

/**
 * The engraved logbook index: iron masthead, the lead entry as a certificate
 * plate, then bound-log ledger rows — not a card grid.
 */
export default async function BlogIndexPage() {
  const posts = await getAllPosts();
  const [lead, ...rest] = posts;

  return (
    <div className="contents">
      {/* H1 lives in the masthead — never animation-gated (LCP + SEO). */}
      <IronMasthead
        eyebrow="The Power Eng Academy blog"
        title="Study guides, exam breakdowns & the trade"
        sub="Practical, plant-floor guidance on passing your next paper and building a career in power engineering."
      />

      <Container as="section" className="pb-16 pt-10 sm:pt-12">
        {posts.length === 0 || !lead ? (
          <Reveal standalone variant="plate">
            <Card variant="feature" padding="lg" className="flex flex-col items-center gap-2 text-center">
              <Eyebrow>Coming soon</Eyebrow>
              <p className="text-body text-text-secondary">
                The first articles are on the way. Check back shortly for exam-prep guides and study
                tips.
              </p>
            </Card>
          </Reveal>
        ) : (
          <>
            {/* Lead entry — the newest post as a certificate plate. */}
            <Reveal standalone variant="plate">
              <Link
                href={`/blog/${lead.slug}`}
                className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              >
                <article className="flex flex-col gap-3 rounded-2xl border border-border bg-surface-1 p-6 shadow-card sm:p-8">
                  <span className="font-mono text-micro uppercase tracking-wide text-text-muted">
                    {formatDate(lead.frontmatter.date)} · {lead.frontmatter.author}
                  </span>
                  <h2 className="font-serif text-display-2 font-semibold leading-tight text-text transition-colors group-hover:text-accent">
                    {lead.frontmatter.title}
                  </h2>
                  <p className="max-w-prose text-body text-text-secondary">
                    {lead.frontmatter.description}
                  </p>
                  {lead.frontmatter.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {lead.frontmatter.tags.slice(0, 3).map((tag) => (
                        <Badge key={tag} tone="neutral" mono>
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                  <span className="font-medium text-accent underline underline-offset-4">
                    Read the entry →
                  </span>
                </article>
              </Link>
            </Reveal>

            {/* The ledger — bound log rows with a mono date-stamp column. */}
            {rest.length > 0 && (
              <RevealGroup variant="ledger" className="mt-10 divide-y divide-border border-y border-border">
                {rest.map((post) => (
                  <Reveal key={post.slug} variant="ledger">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="group relative grid gap-1 py-5 transition-[padding] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg sm:grid-cols-[140px_1fr] sm:gap-6 sm:pl-4"
                    >
                      {/* Hover heat tick — transform-only. */}
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-0 hidden h-full w-[3px] origin-top scale-y-0 bg-accent transition-transform duration-200 group-hover:scale-y-100 sm:block"
                      />
                      <span className="font-mono text-micro uppercase tracking-wide text-text-muted [font-variant-numeric:tabular-nums]">
                        {formatDate(post.frontmatter.date)}
                      </span>
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="font-serif text-card-h3 font-semibold text-text transition-colors group-hover:text-accent">
                          {post.frontmatter.title}
                        </span>
                        <span className="line-clamp-2 text-body text-text-secondary">
                          {post.frontmatter.description}
                        </span>
                        {post.frontmatter.tags.length > 0 && (
                          <span className="mt-1 flex flex-wrap gap-2">
                            {post.frontmatter.tags.slice(0, 3).map((tag) => (
                              <Badge key={tag} tone="neutral" mono>
                                {tag}
                              </Badge>
                            ))}
                          </span>
                        )}
                      </span>
                    </Link>
                  </Reveal>
                ))}
              </RevealGroup>
            )}
          </>
        )}
      </Container>
    </div>
  );
}
