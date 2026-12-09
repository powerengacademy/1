import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getCachedUser } from '@/lib/supabase/server';
import { loadPaper } from '@/modules/coach-app/paper-content';
import { TEXT_FILES } from '@/modules/coach-app/data/text-files';
import { loadPaperAccess } from '@/modules/coach-app/access-server';
import { beatOpen, questionOpen } from '@/modules/coach-app/access';
import { entitlementsUnavailableResponse } from '@/modules/payments/access';

/**
 * The text of the topics, lesson introductions and questions a learner is about to see
 * (see coach-app/paper-content). Signed-in learners only, and only what their plan opens
 * (coach-app/access): a locked topic or question is left out. Lesson introductions are
 * open to all, as the course's preview.
 */
const bodySchema = z.object({
  paper: z.string().regex(/^[0-9][A-Z][0-9]?$/),
  beats: z.array(z.string().max(40)).max(300).default([]),
  questions: z.array(z.string().max(40)).max(300).default([]),
  lessons: z.array(z.string().max(40)).max(300).default([]),
});

interface ChapterText {
  lessons: { beats: Record<string, string>; intros: Record<string, string> };
  questions: Record<string, unknown>;
}

const loaded = new Map<string, Promise<ChapterText>>();
function chapter(paper: string, id: string): Promise<ChapterText> | null {
  const f = TEXT_FILES[paper]?.[id];
  if (!f) return null;
  const key = `${paper}/${id}`;
  let p = loaded.get(key);
  if (!p) {
    p = Promise.all([f.lessons(), f.questions()]).then(([l, q]) => ({
      lessons: l.default as ChapterText['lessons'], questions: q.default as ChapterText['questions'],
    }));
    p.catch(() => loaded.delete(key));
    loaded.set(key, p);
  }
  return p;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!(await getCachedUser())) return NextResponse.json({ error: 'auth' }, { status: 401 });
  let need: z.infer<typeof bodySchema>;
  try {
    need = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }
  if (!TEXT_FILES[need.paper]) return NextResponse.json({ error: 'unknown paper' }, { status: 404 });
  const access = await loadPaperAccess(need.paper);
  if (access === 'unknown') return entitlementsUnavailableResponse();
  const c = await loadPaper(need.paper);
  const out = { beats: {} as Record<string, string>, intros: {} as Record<string, string | null>, questions: {} as Record<string, unknown> };
  for (const id of need.beats) {
    if (!beatOpen(access, c, id)) continue;
    const t = await chapter(need.paper, c.beatChapter(id));
    const body = t?.lessons.beats[id];
    if (body !== undefined) out.beats[id] = body;
  }
  for (const id of need.questions) {
    if (!questionOpen(access, c, id)) continue;
    const t = await chapter(need.paper, c.beatChapter(c.questionById(id)?.beatId ?? ''));
    const q = t?.questions[id];
    if (q !== undefined) out.questions[id] = q;
  }
  for (const id of need.lessons) {
    const l = c.lessonById(id);
    const t = l ? await chapter(need.paper, l.chapterId) : null;
    out.intros[id] = t?.lessons.intros[id] ?? null;
  }
  return NextResponse.json(out, { headers: { 'cache-control': 'private, no-store' } });
}
