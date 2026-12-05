# Question Randomization & Anti-Gaming — Diagnosis, Brainstorm, Creative Direction

**Status:** For founder review, 2026-12-05. Nothing here is built yet.
**Why it matters more now:** under `BUSINESS_PLAN.md` the question bank is the product and the honest
readiness score is the differentiator. If memorizing the bank can inflate the score, the product's
core promise and the Pass Pledge both break.

---

## Part 1 — What's wrong today (from the code and the live data)

Data: read-only queries against the live database, 2026-12-05. Exposure numbers come from only 5
users / 810 answers, mostly one account, so treat them as illustrative.

| # | Problem | Where | Evidence |
|---|---|---|---|
| 1 | **No memory across sessions.** "Seen" questions are tracked only inside one practice session (`seenIds` in React state). Reload or come back tomorrow and everything is fresh again. | `practice-runner.tsx`, `adaptive/select.ts` | **44% of all answers are repeats.** Accuracy on repeats is **86.8%** vs **71.1%** on first sight. Memory is doing about 16 points of the work. |
| 2 | **Mastery and readiness count repeats the same as first sight.** Re-answering a question you've already seen moves the gauge like a cold answer. | mastery + readiness | Same data as #1; the readiness number is inflated by recall. |
| 3 | **Answer options always appear in the same order in practice, review, and lessons.** The shuffle is seeded by question ID only, so a question shows the same A/B/C/D every time. Learners can remember "it's the second one". | `lib/option-order.ts` callers in practice, review, lesson runners | Only the timed exam (per attempt) and lesson retries re-shuffle. |
| 4 | **"Pick the longest answer" works.** When one option is uniquely longest, it's the correct one **68.7%** of the time (chance is ~25%). That's a content tell no shuffle can fix. | question content | 5,647 servable questions checked. |
| 5 | **Stored answers are skewed to A/B.** The key is option A 47% of the time and B 37%. The display shuffle hides this, but any surface that ever renders stored order leaks it. | question content | `answer_index` distribution. |
| 6 | **Mock exams have no memory either.** Each mock is a fresh random draw from the same pool that practice uses, so by the third mock a learner has seen much of it in practice. Their mock score is partly a memory test. | `exam-assembly.ts`, `sampling.ts` | No exposure filter anywhere in assembly. |
| 7 | **Two simulators with different rules.** `/exam` spreads questions evenly across objectives (not SOPEEC-weighted); `/learn` mocks are SOPEEC-weighted. Readiness only counts the weighted one, but learners can't tell them apart. | `exam/page.tsx` vs `learning/exam-assembly.ts` | |
| 8 | **Within a session, ties go to the lowest question ID.** Among questions at the same difficulty, the selector always serves them in ID order. The random 60-question pool per page load hides most of this, but it is a fixed, repeatable order. | `adaptive/select.ts` `closestToZpd` | |
| 9 | **Concept twins count as different questions.** Two questions testing the same fact with different wording are treated as unrelated, so seeing one and then "freshly" answering its twin looks like a cold read. | tags | Only 3,760 of 5,647 servable questions (67%) have a `concept:` tag. |

## Part 2 — Brainstorm (everything worth considering)

**A. Memory of what each learner has seen**
1. **Exposure ledger.** One row per (learner, question): times seen, last seen, last correct, where
   (practice / mock / review / lesson), time taken. Includes timed-exam answers.
2. **Freshness-first selection.** Prefer never-seen → seen long ago → seen recently, within the
   objective and difficulty the adaptive engine wants.
3. **Concept-level exposure.** Seeing any question in a variant group marks the whole group as
   "warm", so twins can't be used to fake a cold read.

**B. Honest scoring ("cold reads")**
4. **Readiness counts only cold reads:** first sight of a question, or a re-sight after 30+ days
   (memory has faded enough to be a fair test again).
5. **Show the fresh supply.** "You've got 1,140 fresh questions left in 3A2." It doubles as goal
   gradient, and as an honest warning when a learner has nearly exhausted the bank.
6. **Confidence band on readiness.** Few cold reads = wide band ("52–71%"); it narrows as evidence
   grows. Stops one lucky mock from reading as "ready".
7. **Speed signal.** A correct answer in under ~5 seconds on a previously seen question counts as
   recall, not understanding.

**C. Mocks that are real tests**
8. **Sealed mock reserve per learner.** On enrolment, set aside a random ~20% of each paper's bank
   (stratified by SOPEEC section) that this learner **never sees in practice**. Their mocks draw from
   it first. Every learner gets a different reserve, so the whole bank still gets used across learners.
9. **No-repeat mocks.** A mock never re-serves a question this learner has already seen in an
   earlier mock, until the reserve runs out (then fall back to least-recently-seen, and say so).
10. **One simulator.** Merge `/exam` into the SOPEEC-weighted mock engine. Same rules everywhere.

**D. Breaking position and wording tells**
11. **Shuffle per serving, everywhere.** Seed option order with learner + question + how many times
    they've seen it. Stable within one viewing (no hydration flicker), different on every re-sight.
12. **Pin position-dependent options.** Keep "all of the above" / "both A and B" last (6 questions
    have these today).
13. **Length-tell cleanup.** Flag every question where the correct option is uniquely longest by a
    wide margin, and have distractors rewritten to similar length. This is a content pass, done
    question by question by a person.
14. **Stem paraphrase variants** for high-exposure questions (human-verified rewrites of the same item).

**E. Questions that can't be memorized**
15. **Parameterized calculation questions.** For pure-calculation objectives (thermo, electrical,
    pressure/force, combustion), a verified template plus value ranges generates a fresh question
    each time. The answer is computed and the distractors come from known mistakes (wrong units, a
    missed factor of 2, gauge vs absolute). Memorization becomes impossible, and calc topics are
    where the SOPEEC exams hurt most. **Human verifies every template**; no safety-procedure content.
16. **Two-step items.** Answer the question, then "which reason supports your answer?" Catches
    elimination guessing on recall items.

**F. Calibration and detection**
17. **Data-driven difficulty.** Once there's enough traffic, recalibrate each question's difficulty
    from real correct-rates (start simple, IRT later). Flag items everyone gets right fast (likely
    leaked or giveaway) and items everyone gets wrong (likely a bad key).
18. **Guessing detection.** Bursts of very fast answers, or picking the same position repeatedly.
    Don't punish; just don't count those answers toward readiness, and nudge gently.

**G. Protecting the bank (anti-scraping and sharing)**
19. **Serve one question at a time from the server** for practice (the client already never holds
    answer keys). Cap a page load at the current item, not a 60-question pool.
20. **Daily per-account serving caps** well above any human pace (e.g. 400/day), plus the existing
    rate limiter. **Concurrent-session limit** for shared accounts.
21. **Public sample set is fenced off.** Questions used on free SEO pages are excluded from paid
    practice and mocks, so public answers can never feed a learner's score.
22. **Leak tracing (later, optional).** Per-account invisible variant markers. Only worth it if
    leaks show up.

## Part 3 — Creative direction (recommendation)

**Name the system "Cold Read".** Treat the principle as a product promise, not a hidden
implementation detail:

> **Every score we show you is a cold read.** A question only counts toward your readiness the
> first time you see it, or once it's had time to fade. Your mocks come from a reserve set aside
> just for you that practice never touches. Memorizing our bank can't fake readiness, so when we
> say you're ready, you are.

This turns anti-gaming from a defensive chore into the headline differentiator: the free bank and
the $75/month incumbent can't say it.

**Three modes, three honest rules (what the learner sees):**

| Mode | Purpose | Repeats? | Counts toward readiness? |
|---|---|---|---|
| **Drill** (practice + review) | Learn and remember | Yes, on purpose (spaced review brings back misses) | Only the cold reads inside it |
| **Mock** | Measure | Never: drawn from your sealed reserve | Yes, the main input |
| **Free daily set** | Taste + habit | Fresh first | Yes (cold reads) |

**UI touches:** a small "fresh" / "seen before" chip on each question; "fresh questions left" on the
paper card; the readiness gauge shows its confidence band; the mock intro states "100 questions
you've never seen." Each of these makes the honesty visible.

### Phased plan

**Phase 0 — quick wins (about 1–2 days, no schema change)**
- Per-serving option shuffle on every surface (#11) + pin position-dependent options (#12).
- Random tie-break in the selector instead of lowest ID (#8).
- Exclude questions answered in the last N days (from the existing `attempts` table) when building
  the practice pool (a first cut of #2).
- Merge `/exam` onto the SOPEEC-weighted engine (#10).

**Phase 1 — Cold Read core (needs the tagging pass)**
- Exposure ledger (#1) including mock answers; concept-group exposure (#3).
- Readiness from cold reads only, with confidence band (#4, #6); "fresh questions left" (#5).
- Sealed per-learner mock reserve + no-repeat mocks (#8, #9).
- Server-served one-at-a-time practice + daily caps (#19, #20).

**Phase 2 — Unmemorizable content**
- Length-tell rewrite pass (#13), starting with the worst offenders.
- Parameterized calc templates for the heaviest calc objectives (#15).
- Data-driven difficulty and leak/bad-key flags once traffic exists (#17).

## Part 4 — What this means for tagging (step 3)

Your next step is "keep the old 3A2 questions, add the 600, then tag everything". The tags should be
exactly what Cold Read needs, so they're defined here. Every question gets:

| Tag | Purpose | Today |
|---|---|---|
| `objective:<slug>` | SOPEEC objective (weighting, drills) | 100% |
| `concept:<slug>` | The single fact/skill tested | 67%, needs backfill |
| `variant:<group-id>` | **New.** Near-duplicate / twin cluster. Exposure to one = exposure to all (#3, #9) | 0% |
| `cognitive:recall \| apply \| calc \| analyze` | Mix control in mocks; calc items feed the template program | 100% (re-check `calc` split) |
| `difficulty` (1–5) | Existing column; later recalibrated from data | 100% |
| `cue:length` | **New.** Correct option is a length tell (#13 rewrite queue) | computed, not stored |
| `pinned-options` | **New.** Has position-dependent options (#12) | 6 questions |
| `source:<founder-bank \| original \| …>` + `prov:` | Provenance (IP audit, see BUSINESS_PLAN risk 1) | partial |
| `pool:public` | **New.** Reserved for free SEO pages, never served in paid modes (#21) | 0% |

**Order of work for step 3:**
1. Finish the 420 un-authored 3A2 founder questions (explanations + tags). Exams 1 and 2 (questions
   1–80) are done: 180 of 600.
2. Near-duplicate check of the 600 against the existing 889 3A2 questions. Twins get the same
   `variant:` group (keep both; Cold Read handles them) and exact duplicates are dropped.
3. Bank-wide tagging pass: `concept` backfill (~1,900 questions), `variant` clustering across every
   paper, `cue:length` and `pinned-options` computed automatically, `pool:public` chosen per objective.
4. Insert the 600 as drafts (`commit_bank.mts`, now "add, don't replace"), then publish only that batch.

**Blocked on the founder:** the provenance question in `BUSINESS_PLAN.md` §9 (risk 1) must be
settled before step 4 publishes anything.
