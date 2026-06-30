# ALIGNMENT_SPEC — how the app layer consumes the new content (read-only diagnosis)

> Written 2026-06-24 during the pause. **This is next week's spec — nothing here was fixed.** Verdicts: **WORKS** (consumes new content correctly) · **STALE** (predates the restructure / reads old shape / computed wrong) · **MISSING** (capability absent). File refs are at diagnosis time.
>
> Headline: the **`/learn` readiness path + the authed `LessonRunner` are the new, correct surfaces** and fully honor the restructure (3,487 questions, full objective set, concept-matched beats, strict readiness gate). The **`/dashboard` Progress page, the adaptive engine's use of concept-tags, the public lesson view, and per-paper practice are the stale/missing surfaces.** Most "broken" things are mislabeled — diagnose-confirmed here.

---

## 1. PROGRESS / mastery — **MIXED**

**WORKS — `/learn` readiness (the correct path).** `src/modules/learning/data.ts` `getLearningOverview()` loads the full published syllabus, splits sections vs objectives by `parent_topic_id`, builds per-objective readiness with real exam weights, applies SRS decay (`bands.ts` `effectiveMastery`), and counts the live gated bank via `loadServableQuestionIndex` (the 3,487 set — nothing hardcoded). Weighted mastery (`readiness.ts` `weightedMastery`) aggregates across every objective of the target class. Surfaced by `learn/page.tsx` (readiness ring, "Objectives solid X/Y").

**STALE / BUG — `/dashboard` Progress page.** `src/modules/dashboard/data.ts:162-167` selects course topics with **no `parent_topic_id` filter**, so ~16 section-parent rows are included; mastery is only ever written per-objective, so every section scores 0. `mastery.ts` `summarizeMastery` (`:62-102`, `joinTopicMastery` `:44-59`) then takes a **flat unweighted average over all of them** → `averageMastery`, `masteredCount`/`weakCount`, and the climb `total` are diluted/skewed (understated mastery, overstated weak count, inflated denominator). This flows to `dashboard/page.tsx:31-36` → `ClimbSummary`. **The Progress page's headline numbers are wrong and disagree with `/learn` for the same learner.**
- **Fix next week:** filter to objectives (`parent_topic_id is not null`) and weight like `/learn` — ideally have the dashboard consume `getLearningOverview()`/`computeReadiness` rather than its own divergent aggregation.

**WORKS — per-attempt EMA.** `src/modules/practice/adaptive/mastery.ts` (difficulty-weighted EMA) is sound; no stale counts.

---

## 2. ADAPTIVE ENGINE — **WORKS at topic+difficulty grain; concept metadata is STALE (write-only); error-patterns MISSING**

**WORKS (real data, not faked/positional):**
- Next-best-action: `src/modules/dashboard/resolver.ts:33-108` routes on real `LearnerState` (diagnostic flag, due reviews, exam date, avg mastery, weakest/next topic).
- Weakest topic = lowest **real** mastery score (`dashboard/mastery.ts:76-82`). Next-unmastered = first sub-target topic by `sort_order` (`:85`) — positional only *within* already-weak topics (acceptable).
- Path/coach focus by `effectiveMastery` + topic weight (`learning/path.ts`, `coach.ts:97-106`).
- Practice selection: `src/modules/practice/adaptive/select.ts:37-59` maps mastery→target difficulty and picks nearest **real** `difficultyValue` (ZPD). Topic scoping via `?topic=` (`practice/page.tsx:34-39`).
- SRS: SM-2 over real card state (`srs/scheduler.ts`), intake on miss keyed `(user_id, question_id)` (`persistence-db.ts:35-61`), due queue by real `due_date` (`data/srs.ts:40-90`).

**STALE (write-only) — concept-tags.** "Concept-tags" live inside `questions.tags string[]` as `concept:<key>`, parsed into `Question.conceptTag` (`practice/data/questions.ts:24-27,43`). The **only** consumer is the lesson beat-placer (`learning/lesson-flow.ts` — places a check after the matching beat; `learning/data.ts:536`). `conceptTag` is **never read** by `select.ts`, `resolver.ts`, `mastery.ts`, `path.ts`, `coach.ts`, SRS, or the grade routes. So the restructure's concept metadata delivers **zero adaptive value below the objective grain** — a learner missing one concept inside an objective gets no sub-objective targeting.

**MISSING:** (a) per-concept / sub-objective mastery store — the engine has one mastery scalar per topic; (b) error-pattern signal in selection — `learner_models.error_patterns` column exists but no selection code reads it; (c) no `cognitive_level`/angle column on `questions` (only `difficulty`, `difficulty_value`, `tags`).
- **Decision for next week:** to make the restructure pay off adaptively, `selectNextQuestion` (and SRS intake / weak-targeting) would need to accept + bias on `conceptTag` + a per-concept miss signal, plus a sub-objective mastery store. This is net-new capability, not a fix. Scope deliberately — the topic-grain engine is correct and shippable as-is.

---

## 3. CHECKPOINTS / consolidation beats — **WORKS**

- **Readiness gate matches spec exactly.** `src/modules/learning/readiness.ts`: every objective ≥65% (`READINESS_TARGET=65`, `gapsFor`, `noHoles`) AND ≥2 timed mocks ≥70% (`MOCK_PASS_THRESHOLD=0.7`, `REQUIRED_MOCKS=2`, `qualifyingMocks`); `ready = noHoles && qualifyingMocks>=2`. Reads real `mastery` rows (SRS-decayed) + `exam_attempts` mocks (`paper_id != null`, `timed = duration_seconds>0`). Surfaced on `learn/page.tsx:142-176`.
- **Consolidation/misconception beats render.** `lesson-flow.ts` `MISCONCEPTION_RE` flags chunks; they're excluded from check placement (consolidation ≠ new retrieval) and rendered with a "Watch out" badge (`lesson-runner.tsx:429`); worked-example beats with a "Worked example" badge (`:428`).
- **Concept-matched checks + mastery feed.** `loadGuidedLesson` passes `conceptTag` into the builder; checks land after the matching beat (`lesson-flow.ts:306-333`). Every check/practice/mastery answer → `recordPracticeAnswer` → per-objective EMA + SRS intake. Mastery completion gate requires ≥2 mastery-check questions AND ≥70% (honest on thin banks). Chapter exams = soft gate (<65% lowers objectives back into rotation).

**Caveats to log (not bugs):**
- Readiness gate is **surfaced only on `/learn`**; `/dashboard` uses a *different, loose* "ready" (`avg≥80`, no mock req — `dashboard/mastery.ts:97`, `resolver.ts:72`). Same learner, two verdicts → unify next week (point dashboard at the real gate).
- **Full `/exam` simulator** (`api/practice/exam/grade/route.ts`) persists the attempt but does **not** update per-objective mastery (chapter + mock routes do). Decide: rehearsal-only (intended) vs should-feed-mastery.
- `timed = duration_seconds > 0` is fragile vs the contract's `nonnegative` duration (a 0-second submit reads as untimed). Minor.

---

## 4. ORGANIZATION — **MIXED**

**WORKS — `sort_order` honored in:** marketing catalog tree (`catalog/syllabus.ts:26-72` `byOrder`, `catalog/data.ts:88-89`), engine path (`learning/path.ts:175,185`, `data.ts:242-244`), chapter/mock exam pools + mock picker (`data.ts:347,386,556`, with real weights). **The S7 4A reorder renders correctly everywhere today** (it's intra-section).

**STALE / BUG — `/learn` Class Home section order.** `src/app/(app)/learn/curriculum-map.tsx:60-87` re-sorts **sections** by parsing the section **title's** leading number ("13. Boilers"→13), ignoring `sort_order` (a deliberate view-only override per its comment). Objectives within a section keep engine order, so the S7 4A intra-section reorder survives — but **any future section-level `sort_order` change not mirrored in the title prefix will be silently ignored on `/learn`** (divergfrom `/courses` + engine). Titles lacking a `"N. "` prefix collapse to MAX_SAFE_INTEGER (inconsistent basis). **Fix next week:** sort by `sortOrder`, drop the title-prefix parse.

**MISSING — practice "drill by paper/unit".** `/practice` scopes only by `?topic=<objectiveId>` (`practice/page.tsx:34-39`); the `TopicPicker` is a flat list of objectives **sorted alphabetically** (`page.tsx:47`), not grouped by paper (3A1/3A2/3B1/3B2) nor by `sort_order`. Paper/section-organized sourcing exists **only for exams** (chapter/mock). If "drill a 3A1 unit" is desired, it's net-new: add a paper/section practice entry that sources from `loadSectionExamPool`-style pools and group/order the picker by paper + `sort_order`.

---

## 5. INTERACTIVES / UI — **MIXED**

**WORKS:**
- Authed lesson `/learn/[objectiveId]` uses the full 8-element **beats** (LessonRunner; worked-example + misconception badges; concept-tagged checks; elaborated feedback; derived counts, nothing hardcoded).
- **KaTeX asymmetry is correct:** lesson bodies render `$$…$$` via react-markdown + remark-math + rehype-katex (`lesson-runner.tsx:56-87`, public `lessons/[lessonSlug]/page.tsx:86-91`); question stems/explanations are **plain-text JSX** in all four runners (lesson/practice/exam/review) — no LaTeX applied, no breakage.

**STALE — public marketing lesson view.** `src/app/(marketing)/courses/[slug]/lessons/[lessonSlug]/page.tsx:82-92` renders the entire `lesson.body` as **one long ReactMarkdown essay** (pre-restructure wall-of-text), not beats. Same content, two shapes (authed beats vs public essay). Not broken; decide whether the public preview should mirror beats or stay an SEO essay. (Also gated by the anon-RLS issue in §6 — currently anon can't read it at all.)

**Content-pipeline note (not a renderer bug):** a `$$…$$` accidentally placed in a question stem/explanation renders as literal dollar signs (question renderer is plain text by design). Worth a content-lint.

---

## 6. RLS / PAYWALL (own investigation) — anon read GAP + server-side paywall still owed

**STALE / GAP — anon cannot read lessons or questions.** `supabase/migrations/0012_rls_policies.sql`: `courses`/`papers`/`topics` have `for select to anon, authenticated` (lines 26/34/45) — so anon reads the catalog/SEO tree. But `lessons_read` (`:56`) and `questions_read` (`:69`) are **`to authenticated` only** — no anon policy. So a logged-out user gets the tree but **every lesson body + question 404s** (the "Lesson not found" report). This is a real **policy gap**, NOT data loss and NOT the paywall.
- **Fix next week is a design decision, not a one-liner:** a naive `anon SELECT all published lessons` exposes the entire paid library. The intended "first-lesson-free + SEO preview" needs a **free-tier/preview flag** (e.g. a `preview`/`free` boolean on lessons or a per-course free-objective allowlist) and an anon policy scoped to it. Until then, public lesson pages and SEO indexing of lesson bodies do not work for anon.
- **Note:** the authed `/learn` path works for entitled users because `lessons_read`/`questions_read` require `has_course_access` (subscription/enrollment). That's also why granting the founder an `all_access` subscription opened everything for him. The "first-lesson-free" model is **not enforced at RLS** today — verify whether the app-layer free-lesson actually renders for a *non-entitled authed* user (likely also blocked by RLS unless served via the service-role content path).

**STILL OWED (from the brief, restated):** server-side paywall enforcement is real for the paid summative surfaces (`access.ts` gates exam sim + mocks server-side), but full RLS coverage on every table + per-fact human verification of safety-critical content remain owed before public users.

---

## Recommended next-week sequencing (serial, most-coupled-first — NOT a swarm)

1. **Progress correctness** — fix `/dashboard` objective filtering + weighting; unify the "ready" definition to the real readiness gate. (§1, §3 caveats)
2. **Checkpoints/readiness polish** — decide full-`/exam` mastery feed; harden `timed` flag. (§3)
3. **Adaptive engine** — *deliberate scope decision*: keep topic-grain (ship) or invest in concept-tag/sub-objective targeting + error-patterns (net-new). (§2)
4. **Organization** — apply remaining reorders (3A2 Ch9/10, 3B1, 4B, 4A↔4F de-dup), fix `/learn` `curriculum-map` to sort by `sort_order`, add practice-by-paper. (§4)
5. **UI polish LAST** — public-lesson beat decision; content-lint for `$$` in stems. (§5)
6. **Separately (security track, before public):** anon free/SEO lesson policy + full RLS + per-fact safety verification. (§6)
