import type { Metadata } from 'next';
import { Session, type SessionScope } from '@/modules/coach-app/screens/session';

export const metadata: Metadata = { title: 'Session' };

/**
 * /coach/session = today's session;
 * ?lesson=… = one lesson of a chapter (opens on the lesson's introduction);
 * ?learn=chapter|topic&id=… = guided learning of one chapter or topic;
 * ?review=missed[&chapter=…|&topic=…] = redo misses, all or narrowed;
 * ?review=exam&id=… = redo the misses from one mock exam.
 */
export default function SessionPage({ searchParams }: { searchParams: { review?: string; learn?: string; lesson?: string; id?: string; chapter?: string; topic?: string } }) {
  const r = searchParams.review;
  const l = searchParams.learn;
  const str = (x: unknown) => (typeof x === 'string' && x ? x : undefined);
  const id = str(searchParams.id);
  const topic = str(searchParams.topic);
  const chapter = topic ? undefined : str(searchParams.chapter);
  const lesson = str(searchParams.lesson);
  const scope: SessionScope =
    lesson ? { kind: 'lesson', lessonId: lesson }
    : l === 'chapter' && id ? { kind: 'learn', chapterId: id }
    : l === 'topic' && id ? { kind: 'learn', beatId: id }
    : r === 'exam' && id ? { kind: 'review', examId: id }
    : r === 'missed' ? { kind: 'review', chapterId: chapter, beatId: topic }
    : { kind: 'daily' };
  return <Session key={`${lesson ?? l ?? r ?? 'daily'}:${id ?? ''}:${chapter ?? ''}:${topic ?? ''}`} scope={scope} />;
}
