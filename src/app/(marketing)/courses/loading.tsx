import { Container, LoadingState } from '@/components/ui';

/** Loading fallback for the course catalog + course/lesson detail routes. */
export default function CoursesLoading() {
  return (
    <Container as="section" className="py-16">
      <LoadingState label="Loading the catalog…" />
    </Container>
  );
}
