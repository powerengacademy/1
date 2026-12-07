import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getCachedUser } from '@/lib/supabase/server';
import { beatChapter, course, lessonById } from '@/modules/coach-app/content';
import { CHAPTER_FILES } from '@/modules/coach-app/data/3A2/chapters';

/**
 * The text of the topics, lesson introductions and questions a learner is about to see
 * (see coach-app/content). Signed-in learners only: it's the course itself.
 */
const bodySchema = z.object({
  beats: z.array(z.string().max(40)).max(300).default([]),
  questions: z.array(z.string().max(40)).max(300).default([]),
  lessons: z.array(z.string().max(40)).max(300).default([]),
});

interface ChapterText {
  lessons: { beats: Record<string, string>; intros: Record<string, string> };
  questions: Record<string, unknown>;
}

const loaded = new Map<string, Promise<ChapterText>>();
function chapter(id: string): Promise<ChapterText> | null {
  const f = CHAPTER_FILES[id];
  if (!f) return null;
  let p = loaded.get(id);
  if (!p) {
    p = Promise.all([f.lessons(), f.questions()]).then(([l, q]) => ({
      lessons: l.default as ChapterText['lessons'], questions: q.default as ChapterText['questions'],
    }));
    p.catch(() => loaded.delete(id));
    loaded.set(id, p);
  }
  return p;
}

const questionBeat = new Map(course.questions.map((q) => [q.id, q.beatId]));

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!(await getCachedUser())) return NextResponse.json({ error: 'auth' }, { status: 401 });
  let need: z.infer<typeof bodySchema>;
  try {
    need = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }
  const out = { beats: {} as Record<string, string>, intros: {} as Record<string, string | null>, questions: {} as Record<string, unknown> };
  for (const id of need.beats) {
    const t = await chapter(beatChapter(id));
    const body = t?.lessons.beats[id];
    if (body !== undefined) out.beats[id] = body;
  }
  for (const id of need.questions) {
    const t = await chapter(beatChapter(questionBeat.get(id) ?? ''));
    const q = t?.questions[id];
    if (q !== undefined) out.questions[id] = q;
  }
  for (const id of need.lessons) {
    const l = lessonById(id);
    const t = l ? await chapter(l.chapterId) : null;
    out.intros[id] = t?.lessons.intros[id] ?? null;
  }
  return NextResponse.json(out, { headers: { 'cache-control': 'private, no-store' } });
}
