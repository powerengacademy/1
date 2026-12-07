/**
 * @module coach-app/content
 * The 3A2 course for the learner app, built by scripts/build-coach-content.py from the _mastery
 * batch output. Every item is a DRAFT that has not been verified by a certified power engineer,
 * and the UI says so.
 *
 * Two parts:
 *  - the index (this import): every chapter, lesson, topic and question by id, with titles,
 *    figures and answer keys. Small; the model and every screen read it synchronously.
 *  - the text (topic bodies, lesson introductions, questions): fetched from /api/coach/text
 *    for the ids a screen is about to show (signed-in learners only) and kept for the visit.
 *    Screens wait on useText(...) (./use-text) before reading beatText().body or questionText().
 */
import type { Course, Id } from '@/coach/types';
import raw from './data/3A2/index.json';

export interface Figure { caption: string; src: string }
export interface BeatText { title: string; body: string; figures: Figure[]; intro: string | null; pages: string }
export interface QuestionText {
  stem: string;
  options: { label: string; text: string }[];
  correct: string;
  explanation: string;
  /** Why each wrong option fails, keyed by label. */
  why: Record<string, string>;
  reference: string | null;
  safetyCritical: boolean;
}

/**
 * Lessons: a chapter is taught as lessons, one per textbook section (the pages a set of topics
 * comes from), in book order. A lesson opens with its section's introduction and teaches its
 * topics one by one.
 */
export interface Lesson {
  id: Id;
  chapterId: Id;
  /** 1-based within the chapter. */
  order: number;
  title: string;
  /** PDF pages, "315-317". */
  pages: string;
  beatIds: Id[];
}

interface IndexFile {
  status: string;
  paperId: string;
  versions: Record<Id, string>;
  course: Course;
  beatTitles: Record<Id, string>;
  figures: Record<Id, Figure[]>;
  answers: Record<Id, string>;
  lessons: Lesson[];
}

const index = raw as unknown as IndexFile;

export const course: Course = index.course;
export const contentStatus = index.status;
export const lessons: Lesson[] = index.lessons;
export const chapterTitle = (id: Id): string => course.chapters.find((c) => c.id === id)?.title ?? '';
const beatById = new Map(course.beats.map((b) => [b.id, b]));
const questionBeat = new Map(course.questions.map((q) => [q.id, q.beatId]));
export const beatChapter = (beatId: Id): Id => beatById.get(beatId)?.chapterId ?? '';
/** Chapters that have content in this build (others show as not started and can't be studied yet). */
export const chaptersWithContent = new Set(course.beats.map((b) => b.chapterId));
/** The right option's label, for marking an answer without the question's text. */
export const correctOf = (questionId: Id): string | undefined => index.answers[questionId];

export const lessonById = (id: Id): Lesson | undefined => lessons.find((l) => l.id === id);
const lessonByBeat = new Map(lessons.flatMap((l) => l.beatIds.map((b) => [b, l] as const)));
export const lessonOfBeat = (beatId: Id): Lesson | undefined => lessonByBeat.get(beatId);
export const chapterLessons = (chapterId: Id): Lesson[] => lessons.filter((l) => l.chapterId === chapterId);

// ----------------------------------------------------------------------------- text

/** What a screen needs the text of. */
export interface TextNeed { beats?: Id[]; questions?: Id[]; lessons?: Id[] }

const bodies = new Map<Id, string>();
const intros = new Map<Id, string | null>();
const qtexts = new Map<Id, QuestionText>();
let inflight: Promise<void> | null = null;

/** The ids in `need` whose text isn't here yet. */
function missing(need: TextNeed): Required<TextNeed> {
  return {
    beats: [...new Set(need.beats ?? [])].filter((id) => beatById.has(id) && !bodies.has(id)),
    questions: [...new Set(need.questions ?? [])].filter((id) => questionBeat.has(id) && !qtexts.has(id)),
    lessons: [...new Set(need.lessons ?? [])].filter((id) => !!lessonById(id) && !intros.has(id)),
  };
}

export const hasText = (need: TextNeed): boolean => {
  const m = missing(need);
  return !m.beats.length && !m.questions.length && !m.lessons.length;
};

interface TextReply { beats: Record<Id, string>; intros: Record<Id, string | null>; questions: Record<Id, QuestionText> }

/** Fetch the text of `need` (in parts of at most 300 ids) and keep it for the visit. */
export async function loadText(need: TextNeed): Promise<void> {
  // One request at a time keeps two screens from fetching the same ids.
  while (inflight) await inflight.catch(() => undefined);
  const m = missing(need);
  if (!m.beats.length && !m.questions.length && !m.lessons.length) return;
  inflight = (async () => {
    const ids = [
      ...m.beats.map((id) => ['beats', id] as const),
      ...m.questions.map((id) => ['questions', id] as const),
      ...m.lessons.map((id) => ['lessons', id] as const),
    ];
    for (let i = 0; i < ids.length; i += 300) {
      const part: Required<TextNeed> = { beats: [], questions: [], lessons: [] };
      for (const [k, id] of ids.slice(i, i + 300)) part[k].push(id);
      const res = await fetch('/api/coach/text', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(part), credentials: 'same-origin',
      });
      if (!res.ok) throw new Error(`text ${res.status}`);
      const r = (await res.json()) as TextReply;
      for (const [id, t] of Object.entries(r.beats)) bodies.set(id, t);
      for (const id of part.lessons) intros.set(id, r.intros[id] ?? null);
      for (const [id, t] of Object.entries(r.questions)) qtexts.set(id, t);
    }
  })();
  try {
    await inflight;
  } finally {
    inflight = null;
  }
}

/** A topic: title and figures always; body (and its lesson's introduction, on the lesson's first
 *  topic) once loaded, empty until then. */
export const beatText = (id: Id): BeatText | undefined => {
  const title = index.beatTitles[id];
  if (title === undefined) return undefined;
  const l = lessonByBeat.get(id);
  return {
    title, body: bodies.get(id) ?? '', figures: index.figures[id] ?? [],
    intro: l && l.beatIds[0] === id ? intros.get(l.id) ?? null : null, pages: l?.pages ?? '',
  };
};
export const lessonIntro = (lessonId: Id): string | null => intros.get(lessonId) ?? null;
export const questionText = (id: Id): QuestionText | undefined => qtexts.get(id);
