/**
 * @module coach-app/paper-content
 * One paper's course, as the learner app reads it: every chapter, lesson, topic and question by id,
 * with titles, figures and answer keys (the index, from data/<PAPER>/index.json), plus the text of
 * topics and questions, fetched from /api/coach/text for the ids a screen is about to show.
 *
 * Papers are kept in a registry keyed by paper code. Each PaperContent is built once and never
 * changes (its text cache only fills in), so server renders of different papers can't collide.
 * Every item is a DRAFT that has not been verified by a certified power engineer; the UI says so.
 */
import type { Course, Id, Question } from '@/coach/types';
import type { BeatText, Figure, Lesson, QuestionText, TextNeed } from './content';
import { PAPER_LOADERS } from './data/papers';

export interface IndexFile {
  status: string;
  paperId: string;
  versions: Record<Id, string>;
  course: Course;
  beatTitles: Record<Id, string>;
  figures: Record<Id, Figure[]>;
  answers: Record<Id, string>;
  lessons: Lesson[];
  /** 'native' (new-style, from the textbook pipeline) or 'legacy' (exported from the old bank). */
  format?: 'native' | 'legacy';
}

interface TextReply { beats: Record<Id, string>; intros: Record<Id, string | null>; questions: Record<Id, QuestionText> }

export class PaperContent {
  readonly paperId: string;
  readonly course: Course;
  readonly lessons: Lesson[];
  readonly status: string;
  readonly format: 'native' | 'legacy';
  /** Chapters that have content in this build (others show as not started and can't be studied yet). */
  readonly chaptersWithContent: Set<Id>;

  private readonly index: IndexFile;
  private readonly beatById: Map<Id, Course['beats'][number]>;
  private readonly questionIndex: Map<Id, Question>;
  private readonly lessonIndex: Map<Id, Lesson>;
  private readonly lessonByBeat: Map<Id, Lesson>;
  private readonly bodies = new Map<Id, string>();
  private readonly intros = new Map<Id, string | null>();
  private readonly qtexts = new Map<Id, QuestionText>();
  private inflight: Promise<void> | null = null;

  constructor(index: IndexFile) {
    this.index = index;
    this.paperId = index.paperId;
    this.course = index.course;
    this.lessons = index.lessons;
    this.status = index.status;
    this.format = index.format ?? 'native';
    this.beatById = new Map(index.course.beats.map((b) => [b.id, b]));
    this.questionIndex = new Map(index.course.questions.map((q) => [q.id, q]));
    this.lessonIndex = new Map(index.lessons.map((l) => [l.id, l]));
    this.lessonByBeat = new Map(index.lessons.flatMap((l) => l.beatIds.map((b) => [b, l] as const)));
    this.chaptersWithContent = new Set(index.course.beats.map((b) => b.chapterId));
  }

  // Arrow-function fields, so screens can destructure them (`const { beatText } = usePaper()`).

  chapterTitle = (id: Id): string => this.course.chapters.find((c) => c.id === id)?.title ?? '';
  beatChapter = (beatId: Id): Id => this.beatById.get(beatId)?.chapterId ?? '';
  /** The right option's label, for marking an answer without the question's text. */
  correctOf = (questionId: Id): string | undefined => this.index.answers[questionId];
  questionById = (id: Id): Question | undefined => this.questionIndex.get(id);
  lessonById = (id: Id): Lesson | undefined => this.lessonIndex.get(id);
  lessonOfBeat = (beatId: Id): Lesson | undefined => this.lessonByBeat.get(beatId);
  chapterLessons = (chapterId: Id): Lesson[] => this.lessons.filter((l) => l.chapterId === chapterId);

  /** The ids in `need` whose text isn't here yet. */
  private missing(need: TextNeed): Required<TextNeed> {
    return {
      beats: [...new Set(need.beats ?? [])].filter((id) => this.beatById.has(id) && !this.bodies.has(id)),
      questions: [...new Set(need.questions ?? [])].filter((id) => this.questionIndex.has(id) && !this.qtexts.has(id)),
      lessons: [...new Set(need.lessons ?? [])].filter((id) => this.lessonIndex.has(id) && !this.intros.has(id)),
    };
  }

  hasText = (need: TextNeed): boolean => {
    const m = this.missing(need);
    return !m.beats.length && !m.questions.length && !m.lessons.length;
  };

  /** Fetch the text of `need` (in parts of at most 300 ids) and keep it for the visit. */
  loadText = async (need: TextNeed): Promise<void> => {
    // One request at a time keeps two screens from fetching the same ids.
    while (this.inflight) await this.inflight.catch(() => undefined);
    const m = this.missing(need);
    if (!m.beats.length && !m.questions.length && !m.lessons.length) return;
    this.inflight = (async () => {
      const ids = [
        ...m.beats.map((id) => ['beats', id] as const),
        ...m.questions.map((id) => ['questions', id] as const),
        ...m.lessons.map((id) => ['lessons', id] as const),
      ];
      for (let i = 0; i < ids.length; i += 300) {
        const part: Required<TextNeed> = { beats: [], questions: [], lessons: [] };
        for (const [k, id] of ids.slice(i, i + 300)) part[k].push(id);
        const res = await fetch('/api/coach/text', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ paper: this.paperId, ...part }), credentials: 'same-origin',
        });
        if (!res.ok) throw new Error(`text ${res.status}`);
        const r = (await res.json()) as TextReply;
        for (const [id, t] of Object.entries(r.beats)) this.bodies.set(id, t);
        for (const id of part.lessons) this.intros.set(id, r.intros[id] ?? null);
        for (const [id, t] of Object.entries(r.questions)) this.qtexts.set(id, t);
      }
    })();
    try {
      await this.inflight;
    } finally {
      this.inflight = null;
    }
  };

  /** A topic: title and figures always; body (and its lesson's introduction, on the lesson's first
   *  topic) once loaded, empty until then. */
  beatText = (id: Id): BeatText | undefined => {
    const title = this.index.beatTitles[id];
    if (title === undefined) return undefined;
    const l = this.lessonByBeat.get(id);
    return {
      title, body: this.bodies.get(id) ?? '', figures: this.index.figures[id] ?? [],
      intro: l && l.beatIds[0] === id ? this.intros.get(l.id) ?? null : null, pages: l?.pages ?? '',
    };
  };
  lessonIntro = (lessonId: Id): string | null => this.intros.get(lessonId) ?? null;
  questionText = (id: Id): QuestionText | undefined => this.qtexts.get(id);
}

/* ------------------------------------------------------------------ registry */

const registry = new Map<string, PaperContent>();
const pending = new Map<string, Promise<PaperContent>>();

/** Add a paper from its index (idempotent: the first registration wins). */
export function registerPaper(index: IndexFile): PaperContent {
  const have = registry.get(index.paperId);
  if (have) return have;
  const c = new PaperContent(index);
  registry.set(index.paperId, c);
  return c;
}

export const hasPaper = (paperId: string): boolean => registry.has(paperId);

/** A loaded paper. Throws if it hasn't been loaded: load it first with loadPaper(). */
export function paperContent(paperId: string): PaperContent {
  const c = registry.get(paperId);
  if (!c) throw new Error(`paper ${paperId} not loaded`);
  return c;
}

/** Load a paper's index (its own chunk, fetched once) and register it. */
export function loadPaper(paperId: string): Promise<PaperContent> {
  const have = registry.get(paperId);
  if (have) return Promise.resolve(have);
  let p = pending.get(paperId);
  if (!p) {
    const loader = PAPER_LOADERS[paperId];
    if (!loader) return Promise.reject(new Error(`no content for paper ${paperId}`));
    p = loader().then((m) => registerPaper(m.default as unknown as IndexFile));
    p.catch(() => pending.delete(paperId));
    pending.set(paperId, p);
  }
  return p;
}
