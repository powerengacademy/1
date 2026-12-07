# Coach Engine — Phase 1 report (2026-12-06)

The learning engine for the clean-slate product (`docs/REDESIGN_PLAN.md`). Pure TypeScript in
`src/coach/`: no Next.js, no database, no UI. 21 unit tests (`src/coach/__tests__/coach.test.ts`).

## What it does

| File | Job |
|---|---|
| `types.ts` | Course model (Paper → Chapter → Objective → Beat → Fact), learner state, cards. |
| `fsrs.ts` | FSRS-5 memory model per beat: stability, difficulty, recall decaying over time. |
| `grade.ts` | Grades every answer **from correctness + response time vs expected time**: no confidence tap. Wrong → Again; slow right → Hard; normal → Good; fast right on a new question → Easy. Idle times carry no signal. Fast wrong = a confident error. |
| `learner.ts` | Applies answers to memory; exposure memory; traps (misses come back, confident misses sooner); per-learner sealed mock reserve. |
| `planner.ts` | Today's session: traps, due recalls (most marks at risk first), new beats paced back from the exam date, a code-book lookup; interleaved across chapters; 10% of time kept for in-session retries; exam mode in the final 14 days; honest feasibility check. |
| `mocks.ts` | 100-question mocks weighted by chapter, beats sampled in proportion to exam weight, never-seen questions first, no repeats across mocks. |
| `review.ts` | The review page: pick a chapter/objective; misses → fading → new → the rest. Never mock questions. |
| `progress.ts` | Progress tracker per chapter (new / learning / shaky / durable; grey, never red, until real misses), grades page (mocks + cold accuracy per chapter), and an internal exam projection calibrated by mocks. |
| `sim.ts` | Simulated learners whose true memory the engine can't see. |

Run the simulation: `npx vite-node scripts/coach-sim.ts` (full grid, ~75 s), `--quick`, or `--tune`.

## Simulation: a 3A2-sized book

Synthetic course shaped like 3A2: 15 chapters sized by page count, **2,611 beats, 7,669 facts,
5,736 questions** (the generator pilots measured ~10 facts and ~3 beats per page). 24 learners:
3 months or 6 months to the exam, 30–90 min/day, slower/typical/quick memory, 85% of days studied.

| Exam in | Min/day | Book covered | True exam mark (slower / typical / quick) | Pass? |
|---|---|---|---|---|
| 3 months | 30 | ~35% | 36 / 38 / 40 | No |
| 3 months | 60 | ~56% | 47 / 49 / 52 | No |
| 3 months | 90 | ~77% | 59 / 64 / 67 | Borderline |
| 6 months | 30 | ~55% | 44 / 47 / 49 | No |
| 6 months | 60 | ~94% | 64 / 70 / 74 | Yes |
| 6 months | 90 | 100% | 75 / 84 / 88 | Yes, comfortably |

**The headline:** taught to the level of *every fact in the book*, 3A2 needs about **110 min/day for
6 months** or **190 min/day for 3 months** to finish and keep it all. The feasibility check says so
to the learner on day one.

## What the simulation changed in the engine

1. **Mocks were over-predicting by ~11 marks.** They took the heaviest beats first, so every mock
   re-tested the same small set. Those beats were also the ones exam-mode review favoured, and the
   mocks themselves strengthened them. Fixed by sampling beats in proportion to exam weight, as the
   real exam effectively does.
2. **The random source was biased.** The FNV hash isn't uniform on near-identical keys, which skewed
   sampling toward 5-fact beats (52% vs 31%). Fixed with a murmur3 finaliser (`unit()`), with a test.
   Mocks now land within ~1–5 marks of true knowledge.
3. **The review/new split is adaptive.** Behind pace, a 25% review share beat 50% by 3–7 true marks;
   with time to spare, 50% won. The planner switches automatically.
4. **Sessions overran** (30-min days averaged 42 min) because retries after misses weren't budgeted.
   10% of the session is now held back for them.
5. **The raw projection runs 3–12 marks optimistic;** calibrating it against mocks brings it within
   ~1–5. It stays internal (founder decision: no headline number).

## Mastery and exam focus coexist: likelihood changes the order, not the content

Founder goal: a master power engineer who can answer anything SOPEEC asks. Every beat is still
taught and tested. A beat's exam-likelihood tier (core / likely / peripheral) only changes **what
is taught first when the learner is behind pace**. With enough time the order is book order and
everything is covered.

Simulation (3 seeds each; assumes the exam samples core facts 3× and peripheral 0.5× as often per
fact as "likely" ones):

| Scenario | Book order: true mark, book covered | Core-first: true mark, book covered |
|---|---|---|
| 3 months, 30 min/day | 39, 34% | **50**, 34% |
| 3 months, 60 min/day | 53, 59% | **66**, 54% |
| 3 months, 90 min/day | 67, 78% | **79**, 75% |
| 6 months, 30 min/day | 49, 54% | **61**, 52% |
| 6 months, 60 min/day | 76, 98% | 77, 93% |
| 6 months, 90 min/day | 86, 100% | 86, 99% |

Short of time, core-first is worth +11 to +13 marks (a fail becomes a pass at 3 months / 60 min). With
ample time it makes no difference: everything gets mastered either way.

## What this means for content (before the full generation spend)

- **Add exam likelihood to every fact.** When a learner can't cover everything (most learners, per
  the table), the planner should teach the facts most likely to be examined first, instead of book
  order. The generator already reads each page; asking it to rate each fact (core / likely /
  peripheral) costs almost nothing extra. Do this **before** the full run, or it means regenerating.
- The SOPEEC sample papers and the bank questions are the evidence for which facts get examined.

## Caveats

- Learner memory in the simulation is FSRS with default parameters, scaled by ability. Real learners
  will differ. The numbers are for comparing designs and sizing time, not promises. Real review logs
  will refit the parameters.
- Average minutes include mock days (3 hours each in the final two weeks).
- Chapter weights are by page count until the real SOPEEC paper weightings are wired in.
