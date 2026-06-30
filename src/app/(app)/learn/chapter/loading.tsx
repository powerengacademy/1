import { LoadingState } from '@/components/ui';

/** Loading fallback for the chapter-exam route shell. */
export default function ChapterExamLoading() {
  return (
    <section className="py-16">
      <LoadingState label="Loading the chapter exam…" />
    </section>
  );
}
