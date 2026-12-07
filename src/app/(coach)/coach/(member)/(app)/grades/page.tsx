import type { Metadata } from 'next';
import { Grades } from '@/modules/coach-app/screens/grades';

export const metadata: Metadata = { title: 'Grades' };
export default function GradesPage() {
  return <Grades />;
}
