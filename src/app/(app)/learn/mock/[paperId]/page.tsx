import type { Metadata } from 'next';
import { Eyebrow } from '@/components/ui';
import { LearningExamRunner } from '@/modules/learning/components/exam-runner';

export const metadata: Metadata = { title: 'Mock exam' };
export const dynamic = 'force-dynamic';

/** Sit a full, timed, weight-sampled mock paper; grading records it as a mock for readiness. */
export default function MockPaperPage({ params }: { params: { paperId: string } }) {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-10">
      <header className="flex flex-col gap-1">
        <Eyebrow>Mock exam</Eyebrow>
        <h1 className="font-serif text-display-2 font-semibold text-text">Timed mock paper</h1>
        <p className="text-body text-text-secondary">
          Sampled at the real per-objective exam weightings. Treat it like the real thing — no feedback
          until you submit.
        </p>
      </header>
      <LearningExamRunner
        title="Mock exam"
        examKind="mock"
        assembleUrl="/api/learning/mock-exam"
        assembleBody={{ paperId: params.paperId }}
        gradeUrl="/api/learning/mock-exam/grade"
        gradeExtra={{ paperId: params.paperId }}
      />
    </section>
  );
}
