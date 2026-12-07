import type { Metadata } from 'next';
import { Session, type SessionScope } from '@/modules/coach-app/screens/session';

export const metadata: Metadata = { title: 'Session' };

/**
 * /coach/session = today's session;
 * ?learn=chapter|topic&id=… = guided learning of one chapter or topic;
 * ?review=chapter|topic|missed|exam&id=… = practice questions.
 */
export default function SessionPage({ searchParams }: { searchParams: { review?: string; learn?: string; id?: string } }) {
  const r = searchParams.review;
  const l = searchParams.learn;
  const id = typeof searchParams.id === 'string' ? searchParams.id : undefined;
  const scope: SessionScope =
    l === 'chapter' && id ? { kind: 'learn', chapterId: id }
    : l === 'topic' && id ? { kind: 'learn', beatId: id }
    : r === 'chapter' && id ? { kind: 'review', chapterId: id }
    : r === 'topic' && id ? { kind: 'review', beatId: id }
    : r === 'exam' && id ? { kind: 'review', examId: id }
    : r === 'missed' ? { kind: 'review', missed: true }
    : { kind: 'daily' };
  return <Session key={`${l ?? r ?? 'daily'}:${id ?? ''}`} scope={scope} />;
}
