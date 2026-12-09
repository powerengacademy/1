# Access gating and the Course / Exam bank nav: plan and record

> Written as it was executed (2026-12-08). Spec §2 and §4.

**Goal:** each plan opens exactly what the spec's access table says. Paywalled screens show what's inside and how to buy it, and there are no dead ends.

## Rules (`src/modules/coach-app/access.ts`, pure, shared by server and app)

| Plan | Course | Exam bank |
|---|---|---|
| Free | First lesson of each chapter | One fixed 20-question sample mock per paper (`sampleMockIds`, weighted like the paper) |
| Exam Bank (practice tier, its paper) | Locked preview | Every question, mocks, practice by chapter |
| Paper Pass, Class Pass, All-Access, corporate | Everything | Everything |

## Tasks (done)

1. **`access-server.ts`: `loadPaperAccess(code)`** resolves the plan with `modules/payments` (`resolveAccess`; lessons exclude the practice tier).
   - A failed plan read returns `'unknown'`. The app then shows nothing locked, and the text route answers 503 to retry, following the payments failure contract.
   - Dev-only stand-in: `PEA_DEV_ACCESS=free|bank|full`, honoured only under `next dev`.
2. **`/api/coach/text`** serves only what the plan opens. Locked topics and questions are left out. Lesson introductions stay open as the preview.
3. **`access-context.tsx`:** `AccessProvider`, `useAccess()`, and `CheckoutReturn`. `CheckoutReturn` refreshes the plan every 3 s, for up to about a minute, after `?checkout=success`.
4. **Model:**
   - `newSampleExam` and `tookSample`; the exam has `sample: true` and is named "Sample mock"
   - `nextLesson(p, open)` skips locked lessons
   - `practiceQuestions(p, ch, {all, open})`: `all` is exam-bank practice on any question in the chapter
5. **Screens:**
   - **Today:** the next open lesson, plus an upsell row.
   - **Course** (new tab): chapters with exam share, progress and how many lessons are free.
   - **Chapter:** locked lessons link to Unlock.
   - **Session:** a locked lesson shows a Locked panel. Exam-bank practice comes in sets of 20, least seen first. The "show me the lesson" button appears only for open topics.
   - **Exam bank** (was Exams): mock or sample or locked, then practice by chapter, then results.
   - **Unlock** (new): Exam Bank $39 a month or $99 for 3 months, and Paper Pass ($399 for 4th, $449 for 3rd).
     - Has the terms consent and the bank-to-Pass credit note.
     - Checkout uses `returnTo: 'app'`: success returns to `/app/<paper>?checkout=success`, and cancel returns to `/app/<paper>/unlock`.
6. **Nav:** Today · Course · Exam bank · Review · Grades; Account sits behind the avatar on phones and in the rail on desktop. Review keeps its own tab because it serves both the course and the bank (a small departure from the spec's "Exam bank (Mock exams, Practice, Review)").

## Verified

- `__tests__/access.test.ts`:
  - free lessons
  - the fixed sample mock
  - bank questions closed to free accounts
  - next open lesson
  - bank practice
- 86 coach tests pass, and 122 payments and API tests pass.
- Browser (`workbench/scratch/cx/access-walk.mjs`):
  - **free at 390 px:** upsells, Course, locked lesson, Unlock, the server refusing locked text, the sample mock taken, then the bank upsell
  - **bank-only on 3B1 at 1280 px:** practice by chapter, and a bank set runs
  - **all-access at 1280 px dark:** the 3A2 regression walk and the mock-progress check pass

## Not done here

The old `/dashboard`, `/bank`, `/learn`, `/practice`, `/exam` and `/review` still exist. Redirecting them into the app is the first task of step 5, together with the marketing pages that link to the app.
