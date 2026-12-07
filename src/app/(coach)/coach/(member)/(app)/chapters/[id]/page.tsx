import type { Metadata } from 'next';
import { Chapter } from '@/modules/coach-app/screens/chapter';

export const metadata: Metadata = { title: 'Chapter' };
export default function ChapterPage({ params }: { params: { id: string } }) {
  return <Chapter id={decodeURIComponent(params.id)} />;
}
