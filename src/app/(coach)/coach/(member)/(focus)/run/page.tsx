import type { Metadata } from 'next';
import { Run } from '@/modules/coach-app/screens/run';

export const metadata: Metadata = { title: 'Every question' };

/** /coach/run = every question in the paper; ?chapter=<id> = one chapter; ?from=review|exams|chapter = where Exit goes. */
export default function RunPage({ searchParams }: { searchParams: { chapter?: string; from?: string } }) {
  const chapter = typeof searchParams.chapter === 'string' ? searchParams.chapter : null;
  const from = searchParams.from === 'review' ? 'review' : searchParams.from === 'chapter' ? 'chapter' : 'exams';
  return <Run key={chapter ?? 'all'} chapterId={chapter} from={from} />;
}
