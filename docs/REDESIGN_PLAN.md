# Power Eng Academy — Clean-Slate Product Plan

**Status:** proposal for founder review, 2026-12-06. Nothing here is built yet.
**Founder direction (2026-12-06):** the existing site gets no weight. This is designed from zero,
around one question: what would make someone who opens 3A2 get hooked, work through every point in
the book, and walk into the exam able to score at or near 100%?
**Reused, invisibly:** live accounts and Stripe payments (real customers and money), and the
verified question bank as raw material. No current page, layout, engine, number or navigation is
carried over.

---

## 1. The product in one line

**One paper. One path. One number. One button.**

You pick your paper and exam date. From then on the product does the planning. Every day it gives
you one session sized to your time, and that session holds the most valuable next things to learn,
recall and practise. You watch the book fill in as you master it, and you see one honest number:
the mark you're on track for on exam day.

## 2. The learner's journey (what it should feel like)

**Minute 0 — arrival.** "Which paper are you writing, and when?" Two taps. Then "How much time can
you give it on a normal day?" (15 / 30 / 45 / 60 min). Nothing else is asked.

**Minutes 1–8 — the first session, not a test.** No placement exam. You're taught the first idea of
the paper in under a minute, with its figure, then asked about it. You get it right. Three more beats
like that. On early cards a few probe questions find what you already know, so experienced operators
skip what they've got. The first session ends with a win: *"23 facts learned. You're on the path.
Tomorrow: 25 minutes."*

**Day 2 onwards — the daily session.** Open the app, one button. The session mixes new material,
recall of yesterday's material just before it fades, a trap you fell for, and sometimes a code-book
lookup. It ends on its own after your minutes are used. There's always closure.

**Weeks 3–10 — the book fills in.** The map of the textbook goes from grey to green chapter by
chapter. The projection climbs: 40 → 58 → 66, and crosses the pass line. Milestones mark real
progress: Chapter 4 made durable, first mock above the line.

**Final weeks — exam mode.** The mix shifts automatically toward full timed mocks from questions
you've never seen, exam pacing, and code-book lookup speed. Reviews are timed so recall peaks on
exam day.

**Exam day.** You've seen your projection hold up against sealed mocks, so you walk in knowing your
number. After the exam, one question: "How did it go?" Your result calibrates the model for everyone
who comes after you.

## 3. Five screens

### Today
One phone screen, no scrolling.
- **The number:** "On track for **71%** on 14 March", shown with a range (64–77) against the 65% pass
  line. This is the only readiness number anywhere in the product.
- **The button:** "Start today's session · 25 min". Under it, three short lines on what's inside
  ("12 recalls before they fade · Valves: globe vs gate · 1 code-book lookup").
- **A small strip:** this week's sessions and the streak.

### Session (where 90% of time is spent)
Full screen, one card at a time, answer buttons in thumb reach. Card types:

| Card | What it is |
|---|---|
| **Learn** | One beat: at most 5 facts, the textbook figure big and inline, the *why* before the rule, plant-floor stakes. 1–2 minutes. |
| **Check** | A question on the beat just taught. Before the answer reveals: **"How sure? Sure / Think so / Guessing"**. |
| **Recall** | A question on an earlier beat, timed by the memory model to arrive just before it fades. Mixed across chapters. |
| **Trap** | Picked because you fell for that kind of distractor before (unit swap, gate vs globe, act vs code). |
| **Lookup** | "Minimum safety valve blowdown on a power boiler: which book, which clause?" Timed, trains exam-day tab use. |
| **Exam card** | A cold, exam-format question under a gentle clock: multi-select, calculation, EXCEPT stem. |

**Feedback after every answer:** why the right answer is right, why *the option you chose* is wrong,
the figure if there is one, and "Show me the lesson" (the beat opens in place). **Sure-and-wrong** gets
its own treatment ("You were sure. Examiners love this one.") and comes back sooner.

**End of session:** what moved ("+1.8 marks on track · 14 facts made durable · Valves 62% → 71%"),
when the next one is, done.

### Map
The textbook as a picture: chapters → objectives → beats, coloured by state.
- **Grey:** not started (never red).
- **Blue:** learning.
- **Green:** durable through exam day.
- **Amber:** only after real misses.

Each chapter shows its share of the exam and your expected marks in it. Tap any beat to read it. Tap
a chapter to drill it. This is the screen people screenshot.

### Exam
- **Mocks:** full length, timed, weighted like the real paper, drawn from a sealed reserve that
  practice never shows you.
- **Exam-day simulation:** a full paper with your tabbed code books, the real clock, and a pacing
  coach (time per question, flag and return).
- **Results** by chapter against your projection ("you scored 68, we projected 64–77"), every
  question reviewable.
- **After the real exam:** report your result.

### Me
Exam date, minutes per day, days per week, reminders, account, billing, help. The **tutor** isn't a
screen: it's an "Ask about this" button on every card.

## 4. The engine: what makes it intelligent

### 4.1 Built on the book's own structure
`Paper → Chapter → Objective → Beat (≤5 facts, 1–4 questions) → Fact`

The mastery content gives every textbook fact an ID: about **8,000 facts and ~5,000 questions for
3A2** (estimated from the pilots, ~10 facts per page).
- **Coverage is counted per fact:** "6,212 of 8,040 facts mastered" is the "every point in the book"
  promise, made visible.
- **Memory is modelled per beat:** a beat is small enough to be one memory, and has questions to
  measure it.

### 4.2 A modern memory model (FSRS)
Each beat carries **stability** (how long it lasts), **difficulty**, and **retrievability** (the
chance you recall it now, decaying over time). FSRS is the open, heavily benchmarked spaced-repetition
model (Anki's modern scheduler). That gives us:
- recalls that arrive **just before** a beat fades;
- **workload forecasting**, so the review pile never snowballs: new material slows down instead;
- recall predicted **on exam day**, not just today.

### 4.3 One honest number: projected mark on exam day
```
projected mark = Σ over beats ( exam weight × predicted recall on exam date × P(correct | recalled) )
```
- **Earned, never assumed:** unstarted beats count zero.
- **Cold reads only:** right answers on recently seen questions count for little, so memorizing
  answers can't inflate it.
- **Honest uncertainty:** a range that narrows as evidence grows.
- **Calibrated:** every sealed mock checks the projection and corrects it; real exam results do the
  same.

### 4.4 The session planner
Given today's minutes, it picks the cards that **add the most expected marks on exam day per minute**:
- a recall is worth `weight × recall gained by reviewing now`;
- a new beat is worth `weight × recall it will have on exam day`;
- a trap is worth more after a sure-and-wrong miss;
- a lookup is worth more for facts that live in the code books.

**Constraints:**
- Daily recall load stays sustainable.
- New material is paced backward from the exam date.
- Chapters are interleaved, but a beat is never split.
- As the exam nears, the mix shifts toward cold mocks and lookup speed.

**Back-planning, said plainly:** "8,040 facts, 98 days, 30 min/day → ~82 new facts a day. That fits."
If it doesn't fit, it says so and offers options: more minutes, a later date, or focus on the
heaviest chapters.

### 4.5 Learning from *how* you're wrong
- **Confidence:** sure-and-wrong errors are corrected best after feedback but tend to return, so they
  come back sooner and more often.
- **Misconceptions:** every wrong option carries a reason it fails. Repeatedly choosing the same
  *kind* of wrong option becomes a named pattern the planner attacks with Trap cards.
- **Speed:** a right answer that took unusually long counts as fragile.

### 4.6 Integrity
Each learner gets a sealed mock reserve, an exposure memory across sessions, and serving limits
against scraping. The number is only valuable if it can't be gamed.

## 5. Engagement without manipulation

- **Real progress you can see:** the book filling in, facts made durable, marks gained.
- **Closure:** a daily session that ends.
- **Streaks with slack:** a weekly target with freezes, kept separate from the daily goal. Duolingo's
  own A/B test found separating the two raised 14-day retention.
- **Milestones that mean something:** chapter durable, projection crossing 65 / 80 / 90, first mock
  above the line.
- **A weekly report:** marks gained, facts made durable, the trap you beat.
- **Never:** red walls on day one, "you're slipping" messages, guilt badges, loss-framed nags.

## 6. Design language

A calm, confident instrument. White space, one accent colour, large type for questions, textbook
figures shown big and sharp. One signature gauge, used once, on Today, for the one number. Motion
only where it explains (a beat turning green, the projection ticking up), with reduced-motion
respected. Designed at 390px first; on desktop the session gains a side panel (the beat beside the
question, the code-book tab guide). A new design system written from zero for this product.

## 7. How payment fits

| | Free | Question Bank | Academy |
|---|---|---|---|
| Sessions | 10 cards/day | Unlimited recall, check, trap, exam and lookup cards | Everything, including Learn cards |
| Map | See it | See your mastery on it | Plus read every beat |
| Mocks | One 25-question mini-mock | Full sealed mocks + exam-day simulation | Full |
| Tutor | — | — | "Ask about this" |

Prices follow `BUSINESS_PLAN.md`. The upsell isn't an ad: it's the locked Learn card right next to
the question you just missed.

## 8. Build plan: prove it on one chapter before paying for all of them

Built as a **new app** in the repo with its own design system. The old site keeps running untouched
until the new one replaces it.

| Phase | What | Founder checkpoint |
|---|---|---|
| **0 · Decide** | The decisions in §10. | Approve this plan. |
| **1 · Engine** | Pure TypeScript with tests: content model, FSRS beat memory, projected mark, session planner. Tuned with **simulated learners** (does a learner who follows it reach the target by exam day? does workload stay flat?). | Review the simulation report. |
| **2 · Design system + Session + Today** | On 3A2 Chapter 1 (already generated) and the Valves pilot. You use it daily for a week. | "Is this the feeling?" |
| **3 · One full chapter of content** | Top up the API; run 3A2 Chapter 6 through generate → verify → compile (~20 chunks, ~$8–10). | Read it inside a session. |
| **4 · Map, Exam, Me, payments** | The remaining screens, sealed mocks, tier gating on the live Stripe products. | Full walk-through. |
| **5 · Launch** | The new app replaces the old one; move accounts; then the full 3rd Class content run (~$400). | Go / no-go on the spend. |

The hundreds on content are spent only after you've used the new product on real chapters and love
it.

**Needs your permission when we get there:** database migrations (beat/fact tables, memory state,
confidence on answers) and any live Stripe change. None happen without your OK.

## 9. Research basis

| Area | Finding |
|---|---|
| Retrieval practice | Practice tests beat restudying across 118 articles / 272 effect sizes (Adesope et al., 2017). |
| Interleaving | Moderate overall benefit (g = 0.42, 59 studies), strongest for similar categories that must be told apart, like valve types or fuel analyses (Brunmair & Richter, 2019). |
| Spacing | FSRS models difficulty, stability and retrievability per item with continuously decaying recall; benchmarked on hundreds of millions of reviews. |
| Knowledge graphs | Math Academy schedules review across thousands of linked topics, letting practice on advanced topics count as review of simpler ones. A later addition once beats have prerequisite links. |
| Hypercorrection | High-confidence errors are corrected more after feedback but recur at a delay, so they need re-testing. |
| Score prediction | AMBOSS shows an expected score with a range that narrows with evidence. |
| SOPEEC format | 100 multiple-choice questions per paper, 65% pass mark (TSASK). Verify the time limit and permitted references against official policy. |

## 10. Founder decisions (2026-12-06)

1. **New app, clean slate**: yes, provided it is genuinely nice, and the tutor must be good (the old
   one was bad). The tutor gets its own quality bar and eval before it ships.
2. **Design**: the most intelligent colour and design choices available; research-led design system.
3. **No headline readiness number.** The learner-facing surfaces are:
   - **Progress tracker**: where you are in the book, chapter by chapter.
   - **Intelligent mock exams**: sealed, weighted, never-seen questions.
   - **Grades**: results by mock, chapter and objective.
   - **Review by topic/chapter**: pick a chapter or objective and work its questions.
   (The engine may still compute an exam projection internally to plan and to build mocks.)
4. **No confidence tap.** Certainty is inferred from response time against how long the question
   should take (and from repeat misses), not asked.
5. **Phase 1 approved**: build the engine (no API spend, no migrations).

## 11. On "100%"

The product teaches and tests every fact in the book and shows the path to 90+. The copy won't
promise 100%; the projection says plainly what the evidence supports.
