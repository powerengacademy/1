# Exam-in content: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every paper's content is built from the SOPEEC exam in: every testable concept, known from every angle,
proven on unseen questions, with mocks weighted like the real paper. 3A2 is the pilot, then 3B1.

**Architecture:** The design is in `docs/CONTENT_DESIGN.md` (approved 2026-12-08). There are four layers:
- **App:** exam-weighted mocks now; a tucked-away Proof trial later.
- **Tooling:** blueprint, data fields, lint rules. Built once and reused by every paper.
- **Content:** a "family pass" per 3-page chunk. It restyles the existing questions and adds the missing
  angles. One chapter per push, in exam-weight order.
- **Calc templates:** generated questions.

**Tech stack:**
- Next.js 14 app (`src/modules/coach-app`, `src/coach`)
- Python content pipeline (`workbench/scratch/content/`, `scripts/build-coach-content.py`)
- Vitest

## Global constraints
- Founder decisions, 2026-12-08:
  - Weights are SOPEEC's published exam weights. SOPEEC publishes none (syllabus, sopeec.org and the TSSA
    guide checked), so use the published Power Engineering 101 counts, which a second vendor's estimate
    corroborates. Mark them unofficial in code, and replace them if SOPEEC publishes official figures.
  - Proof stays tucked away until the founder likes it: not on Today, not in the tab bar.
  - Mock misses go to Review (already true: `baking()` reads finished exams).
  - Every testable concept is required, at depth. There are no optional tiers.
- Content rules:
  - Nothing ships as human-verified: status `ai_drafted`, label "Checked".
  - Every item has book page provenance.
  - Lint at 0 BLOCK before every push, and one chapter per push.
  - Never overwrite verified content.
  - Keep existing question ids when restyling, so learner history stays valid.
- Don't commit or edit the other session's files: `scripts/generate_mastery_course.py`, `scripts/mastery_book.py`,
  `scripts/compile_book.py`, `scripts/export-live-bank.mjs`, `src/app/(lab)/`, `src/modules/mastery-pilot/`,
  `next.config.mjs`. Don't commit the user's WIP files listed in the session constraints.
- Commits must end with the Co-Authored-By and Claude-Session lines. Stage explicit paths only, then push to main.

---

## Part A: App (ships first)

### Task 1: Mocks weighted by the exam, not pages (3A2)
**Files:**
- Modify: `scripts/build-coach-content.py` (the `PAGES` weight lives at line ~47 and the chapter weights at line ~113)
- Modify: `src/modules/learning/weightings.ts` (3A2 entry)
- Regenerate: `src/modules/coach-app/data/3A2/index.json` (via the build)
- Test: `src/modules/coach-app/__tests__/exam-weights.test.ts`

**Interfaces:** `course.chapters[].weight` stays a fraction that sums to 1. `buildMock` (`src/coach/mocks.ts`) is unchanged.

- [ ] Write the failing test. The 3A2 chapter weights × 100, rounded, must equal:
  - ch1 5, ch2 3, ch3 19, ch4 6, ch5 4, ch6 4
  - ch7 7, ch8 7, ch9 7, ch10 6
  - ch11 8, ch12 5, ch13 13, ch14 5, ch15 1

  Also, `buildMock(course, state, {length:100})` gives ch3 19 and ch13 13 questions.
- [ ] Run `npx vitest run src/modules/coach-app/__tests__/exam-weights.test.ts`. Expect FAIL (page weights).
- [ ] In the build script, replace the page weights with an `EXAM` table of (category, questions, chapters)
  from PE101. A section that spans several chapters is split by page count:
  - Codes & Legislation 8 → ch1–2
  - Fuels 9 + Flue gas 10 → ch3
  - Piping 7 + Valves & Insulation 7 → ch4–6
  - DC 7 → ch7, AC theory 7 → ch8, AC systems 7 → ch9
  - Elec calcs 3 + 3 → ch10
  - Instrumentation & Controls 13 → ch11–12
  - DCS 13 → ch13
  - Safety programs 5 → ch14
  - Fire systems 1 → ch15
- [ ] Set the 3A2 entry in `weightings.ts` to `{5:5, 6:3, 7:19, 8:14, 9:21, 10:6, 11:26, 12:6}`. Its note
  must say: no official SOPEEC split; PE101 counts; the 5/6 split is estimated by page count.
- [ ] Run `python scripts/build-coach-content.py`, then the test (expect PASS), then the full `npx vitest run`.
- [ ] Commit: "3A2 mocks follow the exam's section counts, not page counts". Push, and confirm the deploy shows success.

### Task 2: Lock in "mock misses go to Review"
**Files:** Test: `src/modules/coach-app/__tests__/model.test.ts`
- [ ] Add a test: finish a mock with one wrong answer. `dueReviews(p, nextDay)` contains that question,
  and `chapterViews` progress is unchanged.
- [ ] Run it (expect PASS; the behaviour already exists). Commit with Task 1 or on its own.

---

## Part B: Tooling (once, for every paper)

### Task 3: The 3A2 blueprint
**Files:**
- Create: `scripts/data/blueprints/3A2.json`
- Create: `scripts/content/blueprint_report.py`

The blueprint is:

```json
{ "paper": "3A2", "source": "SOPEEC Third Class Reference Syllabus, Nov 2022",
  "weights": { "source": "Power Engineering 101 published counts (unofficial)", "sections": [
    { "name": "Instrumentation & Controls", "questions": 13, "chapters": ["ch11","ch12"] } ] },
  "subpoints": [ { "id": "11.a.ii", "text": "on-off, proportional, reset, derivative control strategies",
                    "chapters": ["ch11"] } ] }
```

- [ ] Transcribe every 3A2 sub-point (5.a … 12.b.v) from `workbench/scratch/think/syllabusthirdclass.txt`
  lines 234–420, with the chapter(s) that teach it.
- [ ] `blueprint_report.py 3A2` must print, for each sub-point:
  - facts mapped, questions, and distinct angles
  - the gap flag: no facts, or fewer than 3 questions per fact

  Then per chapter: questions against weight share, and the share of items whose key is the uniquely
  longest option. It reads the finished chunks in `course-content/_mastery/3A2/full-ch*/`.
- [ ] Run it. Expect every sub-point to show "unmapped" (no mapping exists yet). Commit both files.

### Task 4: Data fields for families
**Files:**
- Modify: `scripts/build-coach-content.py`, which passes `subpoint` (per fact) and `angle` (per question) into `index.json`
- Modify: the coach `Question` type (`src/coach/types.ts`), adding optional `angle?: string` and `subpoint?: string`

The chunk fields:
- `topic_inventory[i].subpoint`: a blueprint id
- `topic_inventory[i].concept`: one of
  `component | cause | sequence | value | calc | comparison | figure | rule`
- `blooms_assignments[j].angle`: from the angle list in `docs/CONTENT_DESIGN.md` §4.2

- [ ] Test: `index.json` questions carry `angle` when the chunk has it, and old chunks still build.
- [ ] Commit.

### Task 5: House-style lint rules
**Files:** Modify: `workbench/scratch/content/lint.py`. It stays in workbench because it imports the
other session's `generate_mastery_course.py`.

| Rule | Check | Level |
|---|---|---|
| S1 | "textbook", "the book" or "according to" in a stem | BLOCK |
| S2 | `multi_select_numbered` in a family-pass chunk | BLOCK |
| S5 | more than 1 `negative_except_false` per chunk, or the NOT/EXCEPT word not in capitals | BLOCK |
| S6 | a calculation's `why_wrong` shorter than 15 characters (it must name the mistake) | WARN |
| S7 | a recall or fill stem over 160 characters | WARN |
| S8 | a fact without a `subpoint` that is in the blueprint, or without a `concept` | BLOCK |
| S8 | a question without an `angle` | BLOCK |
| S8 | a fact with fewer than 3 questions, or fewer than 3 distinct angles | BLOCK |
| S9 | the key is the uniquely longest option in more than 25% of a chunk's questions | WARN |

S9 is also counted per chapter by the report.

- [ ] Run the lint on one old chunk. Expect S8 BLOCKs, which proves the rule fires.

### Task 6: The family-pass guide
**Files:** Create: `docs/content/FAMILY_PASS.md`

It is the exact instructions for writing one chunk:
- **Inputs:** the finished chunk JSON, the chapter's blueprint sub-points, the book pages, `local_gen.py prep`
  output, and the figures.
- **Steps:** map each fact to its sub-point and concept type; restyle each existing question, keeping its
  id, key and fact (house style §4.3); write the missing angles (each fact has at least 3 distinct ones);
  give every option its own why-wrong; cite the page in the explanation.
- **Calculation facts** get at least one worked-example beat in the lesson.
- **The run:** write `local/3A2-pAAAA-BBBB.raw.json`, then `autofix.py`, `lint.py` (0 BLOCK), and
  `ok_finish.sh A-B full-chNN` (which runs the crop check).
- Three worked examples of a fact family: a component, a calculation and a look-up.

- [ ] Commit.

---

## Part C: 3A2 content (one chapter per push, heaviest first)

Order by exam weight:
1. ch3 Fuels & combustion (19)
2. ch13 DCS & logic (13)
3. ch11 Control loops (8)
4. ch7 DC (7)
5. ch8 AC theory & machines (7)
6. ch9 AC systems (7)
7. ch10 Electrical calcs (6)
8. ch4 Piping (6)
9. ch12 Instruments (5)
10. ch14 Safety (5)
11. ch1 Legislation (5)
12. ch5 Traps & insulation (4)
13. ch6 Valves (4)
14. ch2 Section I calcs (3)
15. ch15 Fire protection (1)

### Task 7…21: Chapter N family pass (one task per chapter)
- [ ] For each chunk in the chapter, in book order, do the family pass per `docs/content/FAMILY_PASS.md`.
  Lint must be at 0 BLOCK before `ok_finish.sh`.
- [ ] **Gap check:** run `blueprint_report.py 3A2`. For each of this chapter's sub-points with no facts, or
  fewer than the syllabus asks:
  - write a gap chunk from the book first, then the Academic Supplement and the ASME/CSA extracts in
    `course-content/Academic Supplement/`
  - give it new facts, a lesson beat and families, with page provenance from the source used
- [ ] Run `python scripts/build-coach-content.py`, then `npx vitest run`, then the walk
  `node workbench/scratch/cx/access-walk.mjs full 3a2 1280` (no errors).
- [ ] Done when: every fact in the chapter has at least 3 questions from at least 3 angles; no sub-point is
  flagged; S9 is at or under 25% for the chapter.
- [ ] Commit: "3A2 chN: every fact from every angle". Push, and confirm the deploy.

---

## Part D: Calculation templates
### Task 22: Template engine
**Files:**
- Create: `src/modules/coach-app/templates/{index,engine,ids}.ts`
- Modify: `questionById` and the `/api/coach/text` route, to resolve ids shaped `t:<template>:<seed>`
- Test: `src/modules/coach-app/__tests__/templates.test.ts`

Each template has typed parameter ranges, a pure `solve()`, distractors, each one a named mistake, and an
explanation built from the solved steps. A given seed always gives the same question.

- [ ] Tests:
  - The same seed gives an identical question.
  - The key equals `solve()`.
  - The 4 options are distinct, with the numbers in ascending order.
  - Each distractor's `why` names its mistake.

### Task 23: 3A2 templates, then engineer sign-off
The templates cover these sub-points:
- **6.a:** PG-27 tube, drum and head
- **6.b:** safety-valve capacity
- **7.e:** air and excess air
- **8.g.v:** trap flow
- **8.i:** insulation heat loss
- **10.a:** Ohm's law, series and parallel, Kirchhoff, Wheatstone bridge
- **10.b:** energy units
- **10.c:** RMS, average and peak values
- **10.d:** reactance, impedance, kVA and power factor
- **10.e:** poles, frequency and speed
- **10.f:** transformer ratios

Write `docs/content/TEMPLATES_TO_VERIFY.md` for the founder's engineer review. Templates serve learners
only after sign-off; until then they are flagged and limited to practice.

---

## Part E: Proof (tucked away)
### Task 24: Proof engine and trial screen
**Files:**
- Modify: `src/modules/coach-app/model.ts`, adding `proofQueue(p, now)` and `provenFacts(p)`
- Create: `src/modules/coach-app/screens/proof.tsx`
- Modify: the Grades screen, adding one small "Proof check (trial)" link
- Test: `src/modules/coach-app/__tests__/proof.test.ts`

The rules:
- A fact is proven when two different angles of it are answered right, on two different days, on questions
  first seen at that moment, at least two days after its lesson.
- A wrong answer resets the fact and goes to Review as usual.
- Keep-alive: within 21 days of the exam date, a fact proven more than 28 days ago is queued once more.

- [ ] Tests for each rule. The trial screen is reached only from Grades.

---

## Part F: 3B1 and the other papers
- [ ] Do Tasks 3 and 7–21 for 3B1. Resume its paused deepening as family passes, so it's written once in
  the final form. Then 3A1, 3B2, 4A and 4B. Legacy papers first get the native pipeline (prep, then a
  family pass per chunk).
