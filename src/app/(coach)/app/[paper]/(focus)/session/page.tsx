import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Session, type SessionScope } from '@/modules/coach-app/screens/session';

export const metadata: Metadata = { title: 'Session' };

/**
 * ?lesson=… = one lesson (opens on its introduction and your place in it);
 * ?review=due[&chapter=…|&topic=…] = the wrong answers due back today, all or narrowed;
 * ?practice=<chapterId> = every question on the topics you've learned in a chapter;
 *   with &all=1 (the exam bank), a set of questions from anywhere in the chapter.
 * Anything else goes to Today.
 */
export default function SessionPage({ params, searchParams }: { params: { paper: string }; searchParams: Record<string, string | string[] | undefined> }) {
  const str = (x: unknown) => (typeof x === 'string' && x ? x : undefined);
  const lesson = str(searchParams.lesson);
  const review = str(searchParams.review);
  const practice = str(searchParams.practice);
  const topic = str(searchParams.topic);
  const chapter = topic ? undefined : str(searchParams.chapter);
  const scope: SessionScope | null =
    lesson ? { kind: 'lesson', lessonId: lesson }
    : review ? { kind: 'review', chapterId: chapter, beatId: topic }
    : practice ? { kind: 'practice', chapterId: practice, all: searchParams.all === '1' }
    : null;
  if (!scope) redirect(`/app/${params.paper}`);
  return <Session key={`${scope.kind}:${lesson ?? practice ?? ''}:${searchParams.all === '1' ? 'all' : ''}:${chapter ?? ''}:${topic ?? ''}`} scope={scope} />;
}
