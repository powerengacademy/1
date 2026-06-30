import { LoadingState } from '@/components/ui';

/** Loading fallback while a guided lesson's content + questions are fetched. */
export default function LessonLoading() {
  return (
    <section className="py-16">
      <LoadingState label="Loading your lesson…" />
    </section>
  );
}
