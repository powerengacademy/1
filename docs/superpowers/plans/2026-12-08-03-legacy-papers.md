# Legacy papers in the learner app: plan and record

> Written as it was executed (2026-12-08). Spec §3.

**Goal:** 4A, 4B, 3A1, 3B1 and 3B2 run in the same app as 3A2, from the live bank's published lessons and questions. The paper switcher shows every class to 1st.

## Tasks (done)

1. **`scripts/build-legacy-content.ts`** (run with `npx vite-node`). It writes `data/<CODE>/` in the 3A2 format and regenerates `data/papers.ts` and `data/text-files.ts`.

   | Database | App |
   |---|---|
   | Section | Chapter, weighted by `learning/weightings.ts` (SOPEEC section counts, normalized over sections with questions) |
   | Objective | Lesson |

   - The objective's published lesson text is cut into topics: at `##` and `###` headings, else at paragraph breaks every ~2,000 characters.
   - Each published question goes to the topic with the most word overlap.
   - Topics with no question fold into a neighbour, so every topic can be checked.
   - Objectives with more than 8 topics are taught as evenly sized parts ("part 1 of 3"), so a sitting has an end.
2. **Results:**

   | Paper | Questions | Topics | Lessons |
   |---|---|---|---|
   | 4A | 1,406 | 677 | 110 |
   | 4B | 1,430 | 700 | 110 |
   | 3A1 | 450 | 235 | 38 |
   | 3B1 | 694 | 354 | 54 |
   | 3B2 | 778 | 411 | 66 |

   The question counts equal the live published counts.
3. **Paper switcher** (`screens/paper-switcher.tsx`):
   - in the desktop rail and beside the avatar on phones
   - lists 4th and 3rd Class papers with "Older format" tags
   - 2nd and 1st Class appear as one "in development" line each
4. **Setup's paper step** reads the registry. Picking another paper opens that paper's setup at the date step.
5. Today shows a quiet "Older format" note on legacy papers. Wordmark, Account, Exams and sign-in copy no longer say 3A2.
6. **Tests:** `__tests__/legacy-content.test.ts` (per legacy paper):
   - weights sum to 1
   - every topic has a question
   - lessons have 1–8 topics
   - every question has its text, and an answer key that is one of its options

## Verified

- Legacy walk (`workbench/scratch/cx/legacy-walk.mjs 3b1`):
  - setup
  - Today with the format note
  - the switcher
  - a lesson teaches, then checks
  - a mock is offered
  - no console errors
- 3A2 regression walk at 390 px: no errors.
- 81 unit tests pass.

## Note for re-runs

A running dev server keeps the old index in its paper registry. Restart it after re-exporting.
