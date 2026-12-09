import type { Metadata } from 'next';
import { ExamResult } from '@/modules/coach-app/screens/exam-result';

export const metadata: Metadata = { title: 'Exam result' };
export default function ExamResultPage({ params }: { params: { id: string } }) {
  return <ExamResult id={decodeURIComponent(params.id)} />;
}
