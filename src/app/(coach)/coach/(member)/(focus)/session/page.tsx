import type { Metadata } from 'next';
import { Session, type SessionScope } from '@/modules/coach-app/screens/session';

export const metadata: Metadata = { title: 'Session' };

/** /coach/session = today's session; ?review=chapter|topic|missed|exam&id=… = a review. */
export default function SessionPage({ searchParams }: { searchParams: { review?: string; id?: string } }) {
  const r = searchParams.review;
  const id = typeof searchParams.id === 'string' ? searchParams.id : undefined;
  const scope: SessionScope =
    r === 'chapter' && id ? { kind: 'review', chapterId: id }
    : r === 'topic' && id ? { kind: 'review', beatId: id }
    : r === 'exam' && id ? { kind: 'review', examId: id }
    : r === 'missed' ? { kind: 'review', missed: true }
    : { kind: 'daily' };
  return <Session key={`${r ?? 'daily'}:${id ?? ''}`} scope={scope} />;
}
