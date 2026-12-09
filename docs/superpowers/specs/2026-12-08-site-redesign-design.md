# Site redesign: the whole site in the Control Room theme

**Status:** approved by the founder on 2026-12-08. Supersedes the "old site stays up until switch-over" rule.
**Founder brief (2026-12-08):**
- "Mock exam results should not add progress to or affect the percentage/grade of chapters."
- "Redesign the entire mainsite with this theme that is at powerengacademy.com/coach … with the main products being: 1. the exam bank mock exams 2. the courses."
- "We will have every class and paper of course up to 1st, so the old content for others can serve for the time being, with 3A2 having the new style of content … do it once, do it right."

**Founder decisions (2026-12-08):**
- One app with two tabs per paper: Course and Exam bank.
- Replace as I go: each finished piece replaces its old counterpart on the live site.

---

## 1. Mock exams never move course progress (ships first)

**Today:** exam answers go through the same `recordAnswer` path as lessons (`exam-run.tsx` calls `recordAnswer(..., context: 'mock')`). `applyAttempt` sets `memory[beat]`, so a mock marks topics as learned. That raises chapter %, "topics learned", "facts locked in" and the pace tracker.

**Rule:**
- Answers given in an exam, whether a mock or a chapter exam, are stored in the exam record (`Exam.answers`), as now. They are not replayed into the learner model:
  - not into `state.memory` or `exposure`
  - not into topic pace or chapter views
  - not into facts locked in
- A wrong exam answer still enters Review. A wrong answer marks a weak concept, per the 2026-12-07 founder rule. Review reads exam misses from the exam records, alongside the attempt log.
- Being in Review does not lower any chapter percentage. Chapter % counts lesson topics learned. "Locked in" ignores exam-sourced misses.
- Grades:
  - a chapter exam grades its chapter (best score, as now)
  - mocks appear only in their own row and list, and are never folded into chapter grades
- Saved progress that already holds `context: 'mock'` attempts is cleaned on load. Those attempts are dropped from the replay; the exam records keep the answers. So existing learners' inflated progress corrects itself.
- Tests:
  - a mock answered fully right leaves every chapter at 0%
  - a wrong mock answer appears in Review and changes no chapter %
  - old saves with mock attempts are rebuilt without them

## 2. Site map

### Marketing (public, indexed, server-rendered)
| Route | Purpose |
|---|---|
| `/` | Home: the two products, Exam Bank and Courses, side by side. Try-a-question, the honest mock, price, FAQ. |
| `/courses` | Catalog for 4th, 3rd, 2nd and 1st Class with every paper. Live papers link to their page; papers in development show "In development" and a notify-me signup. |
| `/courses/[paper]` | Paper page: chapters, exam weights, question counts, what Course and Exam bank each include, and buy buttons. |
| `/pricing` | Exam Bank ($39 a month or $99 for 3 months, one paper) and Paper Pass (course plus bank, one-time, priced by class). Grandfathered All-Access is not sold. |
| blog, glossary, tools, privacy, terms | Restyled in the theme; content unchanged. |
| `/login`, `/signup`, password reset, `/start` checkout | Restyled in the theme. |

### The app (signed-in, noindex): `/app/[paper]/…`
One shell. The sidebar on desktop becomes a bottom bar on phones. The paper switcher (`3A2 ▾`) lists the papers you can open.

- **Today**: the one next action for what you own.
  - Course owners see the next lesson, the pace tracker and Review due.
  - Bank-only users see the next mock or practice, and Review due.
- **Course**: chapters, then lessons (teach → check). Each chapter has Practice, Review and a Chapter exam. Course progress lives here.
- **Exam bank**:
  - Mock exams: the full paper, 100 questions in 180 minutes, weighted by SOPEEC chapter shares, never-seen questions first
  - Practice by chapter
  - Review (wrong answers, on 1, 3 and 7 day gaps)
- **Grades**: chapter-exam grades by chapter, and mocks in their own list. Facts locked in.
- **Account**: plan and papers, theme (day or night shift), haptics, reset, sign out.

**Redirects:**

| Old route | New route |
|---|---|
| `/coach/*` | `/app/3a2/*` |
| `/dashboard`, `/bank`, `/learn`, `/practice`, `/exam`, `/review` | the matching `/app/[their paper]/…` screen |

## 3. Content: one shape for every paper

**Paper registry (`src/modules/papers`):** every paper from 4th to 1st Class, with code, class, title, chapter weights, and a status:
- `native`: 3A2, the new-style content
- `legacy`: 4A, 4B, 3A1, 3B1 and 3B2, the old content
- `development`: 2nd and 1st Class papers, with no content

**Native (3A2):** `src/modules/coach-app/data/3A2/` as built today by `scripts/build-coach-content.py`.

**Legacy export (`scripts/build-legacy-content.mjs`):** reads the live database and writes `data/<PAPER>/index.json` and the text files in the same format as 3A2.

| Database | Becomes |
|---|---|
| Root section topic | Chapter (weight from topic weight, else even) |
| Lesson | Lesson and one topic (beat) |
| Published question on that topic | Question on the beat |

Legacy specifics:
- Questions with no lesson go on a chapter-level "Questions" beat.
- Legacy items have no "why" per option. The screens already tolerate that.
- The UI shows a quiet "older format" tag on legacy papers.
- Re-run the export when the bank changes.

**Loader:**
- `content.ts` becomes paper-aware: `courseFor(paper)`, `textFor(paper, ids)`.
- `/api/coach/text` takes a paper.
- The model, engine and mocks take the course as a parameter instead of importing the 3A2 singleton.

**Progress:** `coach_progress` is already keyed by `paper_id`. One document per user per paper; no migration.

## 4. Access

| Who | Course | Exam bank |
|---|---|---|
| Free account | First lesson of each chapter (teach and check) | One 20-question sample mock per paper; practice on unlocked lessons |
| Exam Bank subscriber (their paper) | Locked preview with an upsell to Paper Pass | Full |
| Paper Pass (that paper) | Full | Full |
| All-Access (grandfathered) and corporate | Every paper | Every paper |

- Access is resolved on the server from the existing entitlement code (`modules/payments`). The app receives `{ course: boolean, bank: boolean }` per paper.
- Paywalled screens show what's inside and the buy button. They never show a dead end.

## 5. Visual system

- The Control Room tokens and type become site-wide. They currently live in `styles/coach.css`:
  - panel `#DFE2E5`, surface `#F4F5F6`, ink `#1D2328`
  - blue `#2B5A86` for pressable
  - green `#2F7A4E` for durable or correct
  - amber `#B57A00` for attention
  - red `#B3261E` for wrong only
  - Barlow Semi Condensed, Source Sans 3, Red Hat Mono
  - night-shift dark mode
- Marketing uses the same tokens with more room: big display type, the annunciator chapter panel as the hero visual, real screens of the app as proof.
- The old Logsheet styles are removed when their last page is gone.
- Quality bar: WCAG 2.1 AA, keyboard paths, `prefers-reduced-motion`, phone first at 390 px and desktop at 1280 px, light and dark.

## 6. Build order (each step is pushed live)

1. Mock fix (§1), with tests.
2. Multi-paper core: paper registry, paper-aware content, model and provider; the app at `/app/[paper]`; `/coach` redirects.
3. Legacy export for the five legacy papers, and the paper switcher.
4. Access gating (§4); old app routes redirect into the app.
5. Marketing: Home, `/courses`, `/courses/[paper]`, `/pricing` in the theme.
6. Restyle auth, checkout, blog, glossary, tools and legal.
7. QA:
   - screenshot walks at 390 and 1280, light and dark
   - e2e flows: sign-up → free lesson → buy → mock → review
   - unit tests
   - remove dead old code: `(app)`, `(bank)`, the Logsheet components, the old engines no longer referenced

## 7. Out of scope here

- New-style content for papers other than 3A2. That is the content project; 3B1 is next.
- The AI tutor.
- Price changes.
- New Stripe products.
- Database migrations, unless one becomes unavoidable. If it does, ask first.
