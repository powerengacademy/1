import type { Metadata } from 'next';
import { Breadcrumb, Eyebrow } from '@/components/ui';
import { LearningExamRunner } from '@/modules/learning/components/exam-runner';
import { loadAnyAccess } from '@/modules/payments/access';
import { UpgradeWall } from '@/modules/payments/components/upgrade-wall';

export const metadata: Metadata = { title: 'Chapter exam' };
export const dynamic = 'force-dynamic';

/** Take a graded chapter exam for one section (soft gate: <65% drops objectives back into rotation). */
export default async function ChapterExamPage({ params }: { params: { sectionId: string } }) {
  // Paywall (free = first lesson only). Chapter exams are a paid surface.
  if (!(await loadAnyAccess())) {
    return (
      <UpgradeWall
        feature="Chapter exams"
        reason="Graded chapter exams are part of a paid plan. The free plan includes your first lesson — unlock a plan to prove each chapter."
      />
    );
  }
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-10">
      <Breadcrumb items={[{ label: 'Class home', href: '/learn' }, { label: 'Chapter exam' }]} />
      <header className="flex flex-col gap-1">
        <Eyebrow>Chapter exam</Eyebrow>
        <h1 className="font-serif text-display-2 font-semibold text-text">Prove this chapter</h1>
        <p className="text-body text-text-secondary">
          A graded exam drawn from this chapter&apos;s objectives. Score 65% or more to clear it; below
          that, these objectives go back into your rotation.
        </p>
      </header>
      <LearningExamRunner
        title="Chapter exam"
        examKind="chapter"
        assembleUrl="/api/learning/chapter-exam"
        assembleBody={{ sectionId: params.sectionId }}
        gradeUrl="/api/learning/chapter-exam/grade"
        gradeExtra={{ sectionId: params.sectionId }}
      />
    </section>
  );
}
