# Mock exams never move course progress: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** answers given in a mock or chapter exam never change chapter %, topics learned, facts locked in or the pace tracker. A wrong exam answer still enters Review.

**Architecture:**
- Exam answers stay only in `Exam.answers`; `exam-run.tsx` stops replaying them through `recordAnswer`.
- `baking()` (Review) reads a merged event stream: the attempt log plus finished exams' answers.
- `chapterViews` ("locked in") reads lesson-side misses only.
- Old saves holding `context: 'mock'` attempts are rebuilt without them on load (`upgrade`).

**Tech stack:** TypeScript, Vitest. Pure functions in `src/modules/coach-app/model.ts`.

## Global constraints

- Spec: `docs/superpowers/specs/2026-12-08-site-redesign-design.md` §1.
- Don't edit `src/coach/` (the engine is shared with the simulator).
- Commit with the session footer; stage explicit paths only; push to main.

---

### Task 1: Exams are separate from learning

**Files:**
- Modify: `src/modules/coach-app/model.ts`
  - `baking()`
  - `chapterViews()`
  - `topicPace()`
  - `rebuild()` and `upgrade()`
  - new `finishExam()`
- Modify: `src/modules/coach-app/screens/exam-run.tsx` (`finish` callback)
- Test: `src/modules/coach-app/__tests__/model.test.ts`

**Interfaces:**
- Produces: `finishExam(p: Progress, examId: string, at: number): Progress`. It sets `finishedAt` and `score` and touches nothing else.
- Produces: `baking(p, scope?, opts?: { exams?: boolean })`. `exams` defaults to `true`; `chapterViews` passes `false`.

- [ ] **Step 1: Write the failing tests** (new `describe` in `model.test.ts`)

```ts
describe('exams never move course progress (founder 2026-12-08)', () => {
  const base = (): Progress => ({ ...newProgress('u', T0), setupAt: T0 });
  const sit = (p: Progress, right: boolean, at = T0): Progress => {
    const e = newExam(p, 'u', at);
    const answers = Object.fromEntries(e.questionIds.map((id) => {
      const key = correctOf(id)!;
      const wrong = ['a', 'b', 'c', 'd'].find((l) => l !== key)!;
      return [id, { label: right ? key : wrong, ms: 9000 }];
    }));
    return finishExam({ ...p, exams: [...p.exams, { ...e, answers }] }, e.id, at + 1000);
  };

  it('a mock answered fully right leaves every chapter at 0% and locks nothing in', () => {
    const p = sit(base(), true);
    expect(p.exams[0]!.score).toBe(100);
    expect(chapterViews(p).every((c) => c.learned === 0 && c.pct === 0)).toBe(true);
    expect(lockedIn(chapterViews(p)).locked).toBe(0);
    expect(Object.keys(p.state.memory)).toHaveLength(0);
  });

  it('a wrong mock answer goes to Review the next day but changes no chapter %', () => {
    const p = sit(base(), false);
    expect(dueReviews(p, T0 + DAY).length).toBe(p.exams[0]!.questionIds.length);
    expect(chapterViews(p).every((c) => c.pct === 0)).toBe(true);
  });

  it('a wrong mock answer does not take learned facts out of "locked in"', () => {
    let p = recordAnswer(base(), { questionId: qs[0]!.id, correct: true, ms: 9000, at: T0, context: 'check' });
    const before = lockedIn(chapterViews(p)).locked;
    p = sit(p, false, T0 + 5000);
    expect(lockedIn(chapterViews(p)).locked).toBe(before);
  });

  it('the topic pace ignores exam answers', () => {
    const p0 = { ...base(), state: { ...base().state, examAt: T0 + 121 * DAY } };
    expect(topicPace(sit(p0, true), T0 + 2000)!.learnedToday).toBe(0);
  });

  it('old saves with mock attempts are rebuilt without them', () => {
    const old = recordAnswer(base(), { questionId: qs[0]!.id, correct: true, ms: 9000, at: T0, context: 'mock' });
    expect(Object.keys(old.state.memory)).toHaveLength(1); // the bug, as saved
    const fixed = upgrade(old);
    expect(fixed.attempts).toHaveLength(0);
    expect(Object.keys(fixed.state.memory)).toHaveLength(0);
  });
});
```

Also update the existing test "wrong again at any point starts it over, and exam answers count too". Its first answer becomes an exam miss through `sit`, not a `'mock'` attempt:

```ts
  it('wrong again at any point starts it over, and exam misses count too', () => {
    const e = newExam(base(), 'u', T0);
    const qid = e.questionIds[0]!;
    const wrong = ['a', 'b', 'c', 'd'].find((l) => l !== correctOf(qid))!;
    let p = finishExam({ ...base(), exams: [{ ...e, answers: { [qid]: { label: wrong, ms: 9000 } } }] }, e.id, T0);
    const r = (t: number, correct: boolean) => (p = recordAnswer(p, { questionId: qid, correct, ms: 9000, at: t, context: 'review' }));
    r(T0 + DAY, true);
    r(T0 + 4 * DAY, false);
    expect(baking(p).find((b) => b.questionId === qid)).toMatchObject({ step: 0 });
    expect(dueReviews(p, T0 + 5 * DAY).some((b) => b.questionId === qid)).toBe(true);
  });
```

Add `correctOf` to the `../content` import and `finishExam`, `upgrade` to the `../model` import.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `npx vitest run src/modules/coach-app/__tests__/model.test.ts`
Expected: FAIL, "finishExam is not a function" or "upgrade" assertions.

- [ ] **Step 3: Implement in `model.ts`**

```ts
import { chapterLessons, correctOf, course, lessonById, type Lesson } from './content';

/** An answer event Review learns from: the attempt log (never exam context) and finished exams. */
interface ReviewEvent { questionId: Id; correct: boolean; at: number; exam: boolean }

function reviewEvents(p: Progress, exams: boolean): ReviewEvent[] {
  const out: ReviewEvent[] = p.attempts
    .filter((a) => a.context !== 'mock')
    .map((a) => ({ questionId: a.questionId, correct: a.correct, at: a.at, exam: false }));
  if (exams) {
    for (const e of p.exams) {
      if (!e.finishedAt) continue;
      for (const id of e.questionIds) {
        const label = e.answers[id]?.label;
        if (label) out.push({ questionId: id, correct: label === correctOf(id), at: e.finishedAt, exam: true });
      }
    }
  }
  return out.sort((x, y) => x.at - y.at);
}
```

In `baking()`, change the signature to `baking(p: Progress, scope: MissScope = {}, opts: { exams?: boolean } = {})`. Loop over `reviewEvents(p, opts.exams ?? true)` instead of `p.attempts`, reading `a.questionId`, `a.correct` and `a.at`; the body is otherwise unchanged.

In `chapterViews()`: `const open = new Set(baking(p, {}, { exams: false }).map((b) => b.beatId));`

In `topicPace()`: `for (const a of p.attempts) { if (a.context === 'mock') continue; ...`

In `rebuild()`, skip exam-context attempts entirely:

```ts
  for (const a of [...p.attempts].sort((x, y) => x.at - y.at)) {
    const q = qIndex.get(a.questionId);
    if (!q || a.context === 'mock') continue;
```

`upgrade()`:

```ts
/** Saves built by older memory rules, or holding exam answers in the learning log, are rebuilt. */
export function upgrade(p: Progress): Progress {
  return p.state.engine === ENGINE_VERSION && !p.attempts.some((a) => a.context === 'mock') ? p : rebuild(p);
}
```

New:

```ts
/** Submit an exam: its score is recorded. Its answers stay in the exam (they never move course progress). */
export function finishExam(p: Progress, examId: string, at: number): Progress {
  return { ...p, exams: p.exams.map((e) => (e.id === examId && !e.finishedAt ? { ...e, finishedAt: at, score: examScore(e, correctOf) } : e)) };
}
```

- [ ] **Step 4: Use it in `exam-run.tsx`**

Replace the body of `update((p) => { ... })` in `finish` with `update((p) => finishExam(p, exam.id, at));`. Remove `recordAnswer` and `examScore` from the import if they are now unused, and add `finishExam`.

- [ ] **Step 5: Run the coach tests and typecheck**

Run: `npx vitest run src/modules/coach-app src/coach && npx tsc --noEmit -p .`
Expected: all pass; no type errors in the touched files.

- [ ] **Step 6: Commit and push**

```bash
git add src/modules/coach-app/model.ts src/modules/coach-app/screens/exam-run.tsx src/modules/coach-app/__tests__/model.test.ts docs/superpowers/plans/2026-12-08-01-mocks-never-move-progress.md
git commit  # "Mock and chapter exams no longer move course progress" + footer
git push origin main
```

### Added during execution: only lessons teach a topic

A Review answer on a missed mock question would have created `memory[beat]` and counted an untaught topic as learned. `recordAnswer` and `rebuild` now apply an answer to memory only if the topic is already taught, or if the answer comes from a lesson check (`context: 'check'`). Either way the answer is logged, so Review still schedules it.

Test: "reviewing a mock miss on an untaught topic does not count it as learned".
