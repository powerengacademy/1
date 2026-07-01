import type { Metadata } from 'next';
import { ComingSoon } from '@/components/coming-soon';

export const metadata: Metadata = { title: 'The Plant Floor' };
export const dynamic = 'force-dynamic';

export default function PlantFloorPage() {
  return (
    <ComingSoon
      eyebrow="Community"
      title="The Plant Floor"
      description="Not a cold forum — a Chief-seeded Q&A where the best questions and the Chief's answers become a searchable knowledge base, plus exam-sprint cohorts: learners writing the same paper on the same sitting date, a shared countdown, weekly office hours with the Chief, and accountability check-ins. Opening as the class fills."
    />
  );
}
