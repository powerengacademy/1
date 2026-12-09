# The public site in the Control Room theme: plan and record

> Written as it was executed (2026-12-08). Spec §2 and §5. Old learner routes are redirected (finishes step 4).

**Goal:** Home, `/courses`, `/courses/[paper]` and `/pricing` in the app's theme. Every number on them is read from the same paper content the app runs on.

## Tasks (done)

1. **Old learner routes move into the app** (`src/middleware.ts`), with a 307 to `/app?to=<screen>`. `/app` opens the learner's own paper at that screen and keeps the other query parameters (for example `?checkout=success`).

   | Old route | New screen |
   |---|---|
   | `/dashboard` | Today |
   | `/bank/*`, `/practice/*`, `/exam/*` | Exam bank |
   | `/learn/*` | Course |
   | `/review/*` | Review |

2. **Sign-in:**
   - keeps `?next=` links into `/app` (it used to drop them)
   - `?mode=create` opens on account creation
   - sign-up honours `next`
3. **Route group `(site)`:**
   - shares the app's fonts and theme script (`coach-app/fonts.ts`) and loads `styles/site.css` on top of `coach.css`
   - day or night shift follows the learner's setting, else the system
4. **`modules/site/data.ts`:** per-paper chapters, exam shares, lessons, topics, question counts and each chapter's free lesson, all from `loadPaper`. It also supplies one short, non-safety-critical question from the 3A2 sample mock for "try one".
5. **Pages:**
   - **Home:** the paper board as the hero (detail below), the two products, try one question, the mock (3A2 blueprint), FAQ (with FAQPage data), and a closing call to start.
     - The board has one annunciator window per paper. A lit window is open now and shows its question count; a dark window is in development; a blue dot marks a rebuilt paper.
     - It runs a lamp test on arrival, which is skipped under reduced motion.
   - **`/courses`:** classes 4th to 1st. Live papers appear as cards with real counts. 2nd and 1st Class each get one "in development" card with a notify-me form, which writes to `email_subscribers` as pending through `captureEmail`.
   - **`/courses/[paper]`:**
     - stats, then chapters with share bars, lesson and question counts and the free lesson, then both plans with prices; Course JSON-LD
     - `/courses/third-class` and `/courses/fourth-class` redirect (308) to the catalog anchors, and upper-case codes redirect to lower case
   - **`/pricing`:** Exam Bank ($39 a month, $99 for 3 months) and Paper Pass by class (4th $399, 3rd $449), with the bank credit. Class Pass and All-Access are not shown, per spec §2.
6. **Old Logsheet pages removed:** home, pricing, courses, and the course detail page. The free preview-lesson pages keep working under `/courses/[paper]/lessons/[lessonSlug]` (route group `(marketing)`, Logsheet style until step 6).
7. **Sitemap:** one URL per live paper instead of one per class.

## Verified

- Every route answers. Root `/` gives 200; old class pages give 308; unknown papers give 404; blog and glossary still give 200.
- Screens at 1280 light and 390 dark, with no console errors.
- The dark-mode board was fixed on review: lit windows now stay lamp-bright in both themes, and on phones the "new" tag became a blue dot.
- Full unit suite passes (1,359). A stale fixed date in the onboarding test was replaced with a rolling one.
