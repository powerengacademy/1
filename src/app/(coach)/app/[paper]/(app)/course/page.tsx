import type { Metadata } from 'next';
import { Course } from '@/modules/coach-app/screens/course';

export const metadata: Metadata = { title: 'Course' };
export default function CoursePage() {
  return <Course />;
}
