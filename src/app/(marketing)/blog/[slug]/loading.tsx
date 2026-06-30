import { Container, LoadingState } from '@/components/ui';

/**
 * Route-level loading fallback for a blog article. Rendering MDX can take a
 * beat on a cold/slow request; this Suspense boundary shows an announced
 * loading state rather than a blank article frame.
 */
export default function BlogPostLoading() {
  return (
    <div className="contents">
      <Container as="article" className="grid min-h-[50vh] place-items-center py-16">
        <LoadingState label="Loading article…" />
      </Container>
    </div>
  );
}
