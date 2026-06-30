import Link from 'next/link';
import { FileQuestion } from 'lucide-react';
import { Button, Container, EmptyState } from '@/components/ui';

/**
 * Blog-article not-found. Rendered inside the marketing layout (header/footer
 * intact) when `getPostBySlug` returns null, so a bad/expired slug lands on a
 * calm, on-brand dead-end with a clear route back to the blog — never a white
 * screen (CLAUDE.md "real empty/not-found states").
 */
export default function BlogPostNotFound() {
  return (
    <div className="contents">
      <Container as="section" className="grid min-h-[50vh] place-items-center py-16">
        {/* The route's h1 — EmptyState renders its title only as an h2, so add a
            visually-hidden h1 to keep a valid heading order on this route (audit). */}
        <h1 className="sr-only">We can&apos;t find that article</h1>
        <EmptyState
          icon={FileQuestion}
          title="We can't find that article"
          description="This post may have moved, been unpublished, or never existed. The rest of the library is still here."
          action={
            <Button asChild className="min-h-[44px]">
              <Link href="/blog">Back to the blog</Link>
            </Button>
          }
        />
      </Container>
    </div>
  );
}
