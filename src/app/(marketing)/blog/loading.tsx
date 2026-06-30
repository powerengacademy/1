import { Container, LoadingState } from '@/components/ui';

/**
 * Route-level loading fallback for the blog index. The list reads + parses MDX
 * from disk; on a slow connection this Suspense boundary shows an announced
 * loading state instead of a blank gap below the header (CLAUDE.md "real
 * loading states — no white screens").
 */
export default function BlogLoading() {
  return (
    <div className="contents">
      <Container as="section" className="grid min-h-[50vh] place-items-center py-16">
        <LoadingState label="Loading articles…" />
      </Container>
    </div>
  );
}
