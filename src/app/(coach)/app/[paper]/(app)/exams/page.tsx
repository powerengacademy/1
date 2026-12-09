import type { Metadata } from 'next';
import { Exams } from '@/modules/coach-app/screens/exams';

export const metadata: Metadata = { title: 'Exams' };
export default function ExamsPage() {
  return <Exams />;
}
