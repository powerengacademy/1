# Multi-paper core: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** the learner app serves any paper at `/app/[paper]/…` (3A2 first), with no 3A2-only constants left in the app layer. `/coach/*` redirects to `/app/3a2/*`.

**Architecture:**
- `PaperContent` is an immutable object built from a paper's `index.json`. It holds the course, lessons, lookups and the text cache.
- A module-level registry keyed by paper code (`registerPaper`, `paperContent`, `loadPaper`):
  - Keyed and immutable, so concurrent server renders of different papers can't collide.
  - Each paper's index is loaded with `import()`, so every paper is its own cached chunk and nothing is bundled up front.
- `model.ts` resolves content with `paperContent(p.paperId)`.
- Screens read it with `usePaper()` and build links with `useTo()`.

**Tech stack:** Next.js 14 App Router, React 18, TypeScript, Vitest.

## Global constraints

- Spec: `docs/superpowers/specs/2026-12-08-site-redesign-design.md` §2 and §3.
- Paper codes: upper case in data (`3A2`), lower case in URLs (`3a2`).
- The `writeSchema` regex `^[0-9][A-Z][0-9]?$` already accepts every SOPEEC paper code.
- The engine in `src/coach/` stays as it is. It is already course-parameterized.
- Text (topic bodies, questions) stays behind the signed-in `/api/coach/text`. Chapter text files must never be reachable from the client bundle.
- No database migration: `coach_progress` is keyed by `(user_id, paper_id)`.
- Never stage another session's files or the founder's WIP (see the session constraints). Stage explicit paths.

## File map

| File | Responsibility |
|---|---|
| `src/modules/coach-app/paper-content.ts` (new) | `PaperContent` class and registry (`registerPaper`, `paperContent`, `loadPaper`, `hasPaper`) |
| `src/modules/coach-app/data/papers.ts` (new) | client-safe loaders: `{ '3A2': () => import('./3A2/index.json') }` and the paper list |
| `src/modules/coach-app/data/text-files.ts` (new, `server-only`) | `{ '3A2': CHAPTER_FILES }` for the text API |
| `src/modules/coach-app/content.ts` | becomes types plus re-exports only (`Figure`, `BeatText`, `QuestionText`, `Lesson`, `TextNeed`) |
| `src/modules/coach-app/paper-provider.tsx` (new) | `PaperProvider` (loads and registers, shows the loading panel), `usePaper()`, `useTo()` |
| `src/modules/coach-app/model.ts` | every `course` or `qIndex` read goes through `paperContent(p.paperId)`; `PAPER_ID` removed; `newProgress(userId, now, paperId)`; `bookTopics(paperId)` = the built topic count |
| `src/modules/coach-app/provider.tsx` | pending key per paper; `paperId` prop |
| `src/modules/coach-app/screens/*.tsx`, `prose.tsx`, `use-text.ts`, `ui.tsx`, `actions.ts` | `usePaper()` instead of content imports; `useTo()` instead of `/coach` literals |
| `src/app/(coach)/app/[paper]/…` (moved from `src/app/(coach)/coach/(member)/…`) | the routes |
| `src/app/(coach)/app/page.tsx` (new) | `/app` sends you to your last paper, else 3A2 |
| `next.config.mjs` | **not touched** (another session owns it). Redirects for `/coach/*` go in `src/middleware.ts` instead. |
| `src/app/api/coach/text/route.ts` | takes `paper` in the body |

## Tasks

### Task 1: PaperContent and registry (TDD)

- [ ] Test `src/modules/coach-app/__tests__/paper-content.test.ts`:
  - `registerPaper(raw3A2)` returns content with 15 chapters
  - `paperContent('3A2').correctOf(qid)` matches `index.answers`
  - `paperContent('4A')` throws "paper 4A not loaded"
  - `beatText` returns the title and an empty body until text loads
- [ ] Implement `paper-content.ts`: move every function body from `content.ts` into class methods bound to the instance, with the same names: `course`, `lessons`, `status`, `chapterTitle`, `beatChapter`, `chaptersWithContent`, `correctOf`, `lessonById`, `lessonOfBeat`, `chapterLessons`, `hasText`, `loadText`, `beatText`, `lessonIntro`, `questionText`, `questionById`.
  - `loadText` posts `{ paper, ...part }`.
  - Arrow-function fields, so destructuring `const { beatText } = usePaper()` keeps `this`.
- [ ] Tests: add `src/modules/coach-app/__tests__/setup-3a2.ts`, which imports the 3A2 index and calls `registerPaper`. Import it first in `model.test.ts` and `content.test.ts`, and replace `course` imports with `paperContent('3A2').course`.

### Task 2: the model reads the paper from progress

- [ ] Replace module-level `course`, `qIndex` and `lessons` uses with `const c = paperContent(p.paperId)` inside each function.
  - `questionById(paperId, id)`
  - `paperBlueprint(p, e)`
  - `finishExam` uses `c.correctOf`
  - `examScore(e, correctOf)` is unchanged
- [ ] `newProgress(userId, now, paperId)` uses `paperContent(paperId).course`.
- [ ] `bookTopics(paperId)` returns `paperContent(paperId).course.beats.length`. 3A2 is fully built, so the synthetic model goes and `sim` is no longer imported by the app.
- [ ] `startPace(paperId, examAt, now)`.
- [ ] Tests updated for the new signatures; `npx vitest run src/modules/coach-app src/coach` is green.

### Task 3: provider, hooks and screens

- [ ] `PaperProvider({ paperId, children })`:
  - looks up the paper with `hasPaper`, else calls `loadPaper` and renders `<div className="cx-loading">` until ready
  - provides `{ paper: PaperContent, code: '3a2' }`
  - `usePaper()` returns the `PaperContent`
  - `useTo()` returns `(path = '') => '/app/' + code + path`
- [ ] `CoachProvider` takes `paperId`:
  - pending key `pea.coach.pending.${userId}.${paperId}`
  - the legacy key `pea.coach.pending.${userId}` is read once for `3A2`, then removed
- [ ] Every screen: replace `../content` imports with `const { … } = usePaper()`, and replace `'/coach…'` and `` `/coach…` `` with `to('…')`.
  - `account.tsx` and `setup.tsx` use `progress.paperId` instead of `PAPER_ID`.
- [ ] `actions.ts`:
  - `HOME = '/app'`
  - `nextPath` accepts `/app` and `/coach`
  - `revalidatePath` targets become `/app`

### Task 4: routes, redirects, text API

- [ ] Move `src/app/(coach)/coach/(member)/**` to `src/app/(coach)/app/[paper]/**` with `git mv`.
  - The member layout validates `params.paper` against `PAPERS` (else `notFound()`).
  - It loads progress for `paper.toUpperCase()` and wraps children in `PaperProvider` and `CoachProvider`.
- [ ] `src/app/(coach)/app/page.tsx` redirects to `/app/<most recently updated coach_progress paper, lower-cased>`, else `/app/3a2`.
- [ ] Sign-in stays at `/coach/sign-in` for now (moves to `/login` in step 6). Every other `/coach` path redirects in middleware:

  | From | To |
  |---|---|
  | `/coach` | `/app/3a2` |
  | `/coach/x` | `/app/3a2/x` |

  Redirects are 307 for now, 308 once step 6 retires `/coach`.
- [ ] Text API: `bodySchema` gains `paper: z.string().regex(/^[0-9][A-Z][0-9]?$/)`; files come from `TEXT_FILES[paper]` and lookups from `await loadPaper(paper)`.

### Task 5: verify, commit, push

- [ ] `npx vitest run src/modules/coach-app src/coach` and `npx tsc --noEmit -p .` are clean for touched files.
- [ ] `npx next build` succeeds, or the dev server compiles every route.
- [ ] Browser walk at 390 and 1280:
  - `/coach` redirects to `/app/3a2`
  - Today, chapter, lesson, review, exams, grades and account all render
  - a lesson answer saves
  - a reload keeps it
  - no console errors
- [ ] Commit "Learner app serves any paper at /app/[paper]" and push; watch the deploy.
