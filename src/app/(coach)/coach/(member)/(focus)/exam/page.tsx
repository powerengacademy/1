import type { Metadata } from 'next';
import { ExamRun } from '@/modules/coach-app/screens/exam-run';

export const metadata: Metadata = { title: 'Exam' };
export default function ExamPage() {
  return <ExamRun />;
}
