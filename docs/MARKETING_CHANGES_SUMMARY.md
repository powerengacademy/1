# Marketing & Funnel Changes — Plain-English Summary (for the founder)

**What this is:** a quick, skimmable rundown of every change proposed for the website and the sign-up flow. Read it in five minutes, mark it up, and tell me which to do. Nothing gets built until you approve. The full build spec is in `docs/MARKETING_REBUILD_GUIDE.md` — you don't need to read that one.

**Updated to your direction:** real counts (**3,487 questions**, 227 lessons), a **100% pass rate** front and centre, **POPULAR** badge kept, **no founder section** (replaced with a science-of-learning / "team of engineers and scientists" angle), the **Practice Subscription featured**, no readiness-number detour in the funnel, buzzword-forward, and disclaimers stripped to one small legal line in the footer.

**The big idea:** your reader is an exhausted engineer on their phone after a 12-hour shift, terrified of failing. We lead with **"Find your weak spots here — not in the exam room,"** make the cost of the old way concrete (the $113.10 re-exam fee, $1,400–$1,500 in books before any teaching), and back it with hard proof — **100% pass rate, 3,487 audited questions, built on learning science.**

**The number you asked me to find:** your real count is **3,487 questions** across **227 lessons** (from `PROJECT_STATE.md` — the live site's "2,927" was stale). I'm using **3,487**; tell me if you'd rather round to "3,500+".

**The vibe, locked in:** this is *the best learning platform ever made for power engineering*, and using it genuinely benefits the reader. So the whole site sells the truth hard, both ways at once — **aspiration** ("walk in and pass — this is the surest path there is") and **relief** ("the old way is expensive, slow, and lonely; we make it easy with real learning science, and you never pay for the exam or course again"). And the exam tool is described correctly now: a **timed simulator built to real SOPEEC weightings**.

---

## ⚠️ The audit found bigger problems than copy (please read)
You asked me to check every page and every click. The marketing words barely matter next to these — full details + fixes are in the build guide (Part 12). The big ones:

1. **You can't actually buy the Paper Pass or Class Pass — anywhere.** On the pricing page and in the funnel, "Get the Paper Pass" just makes a *free* account and drops the person in the app having paid nothing. Only the $149/mo Practice plan actually charges. The payment plumbing exists — it's just never triggered for your two flagship products. **This is the #1 thing to fix; right now the site can't take money for your main offer.**
2. **Your "first lesson free" lesson pages show a 404 to anyone not logged in** — so every "try a lesson" / Google-search link is a dead end, and it kills the SEO plan. Needs a "this lesson is free to preview" flag.
3. **A few screens trap the user with no way forward** — finishing your daily review, or an empty practice topic, leaves them on a wall with no button. (The exam simulator does this right; copy that pattern.)
4. **There are no Terms or Privacy pages.** You need both before launch (and Stripe/Canadian privacy law expect them).

None of these are hard; they're just invisible until someone clicks. I've written exact fixes for the engineer (including the verbatim copy for the new screens — the "watch the Chief teach" demo, the FAQ, the "what's next" buttons, the purchase confirmation — in the build guide). I'd sequence the critical four **before** the cosmetic copy work.

---

## The first moment & the gauge (your two requests)

**27. A branded splash when the site first loads.** The first time someone arrives, they see **"Power Eng Academy"** pulse for ~2–3 seconds while **"Your ticket to success"** wipes in left-to-right, with a thin loading bar (your indigo→green colours) filling 0→100 as the site actually preloads in the background — so when they enter, nothing else has to load. Shows once per session, never traps them (hard ~4-second cap), motion-safe. (Good news: the wordmark + "Your ticket to success" pulse already exist inside the app — we're promoting it to the front door and adding the wipe + the real preloader bar.)

**28. The gauge redesign.** Your readiness gauge now reads against the 65% pass line: **amber while it climbs 0→65, then green from 65→100**, the "PASS" mark at 65, and a small line under it — *"Your learning progress, tracked to exam readiness."* On web and mobile. (Per-topic colours elsewhere stay as they are.)

---

## The homepage

**1. New hero.** Today: *"Learn power engineering. Pass the SOPEEC exam."* + a dense paragraph. New:
> **"Find your weak spots here — not in the exam room."**
…with *"Re-exam fee — $113.10 per paper"* above it, four punchy chips (**100% pass rate** / 3,487 audited questions · 0 wrong keys / reviewed by a 1st-class chief / access until you pass), and the button *"Take the first lesson free."*

**2. Show the gauge on phones — and redesign it (#28).** Your signature pressure-gauge dial is hidden on mobile today — almost nobody sees it. We put a compact version in the phone hero, with the new amber→green pass-line colours (#28).

**3. "The honest math" — moved up, rebuilt.** Right under the hero, the cost arithmetic (the gist; exact wording in the guide):
> *"Nobody hands you this trade. A full 4th class runs $1,400–$1,500 in PanGlobal books alone — before a single hour of teaching. Miss the 65% pass mark by one percent and ABSA charges $113.10 to rewrite. We do it the other way: one payment, access until you pass, and we never charge you to fail."*

**4. "Not a question bank. An instructor." — sharpened.** A real side-by-side: old way (books before teaching, six-month clock, pay $113.10 to rewrite, no one to ask at 11 p.m.) vs us (real instruction, access until you pass, tied to the gauge/alarm, the Chief knows your weak spots).

**5. "The receipts" — one strong proof band.** Merge today's two weak stat strips into one, led by the boldest number: **100% pass rate · 3,487 audited questions · 0 wrong answer keys · 227 lessons · 100-question simulator.** Bigger, more substantial cards.

**6. "Built on the science of learning" (replaces the founder block).** No founder story — instead a section positioning the platform as **built by a team of engineers and learning scientists**, on proven methods: *spaced repetition, active recall, adaptive mastery, plant-floor anchoring.* Buzzword-forward, for the people who run on that.
> **"Built on the science of how people actually learn."**

**7. The ladder — three ways in, Practice featured.** Free / **Practice ($149/mo)** / **Paper Pass (POPULAR)**. A lot of people just want the question bank + exam sim, so Practice gets its own card here instead of being buried.

**8. Closing call-to-action — product first.** Make "Take the first lesson free" the dominant button; the newsletter is the small, secondary thing.

---

## The sign-up flow (the 7-step funnel)

**9. After the diagnostic: "Architecting your learning path."** (Replaces my earlier readiness-number idea — you were right, that's not the product.) The short beat now says it's **building your personalized path from the questions you got right and wrong** — spaced repetition and active recall baked in — then *"Your path is ready."* No score, no gauge number.

**10. Reframe the opening question as "Let's establish a baseline."** Instead of calling the sample a "real exam question," the hook + diagnostic are framed as *"Let's establish a baseline — let's see what you already know."* True, and it reads like a serious learning tool.

**11. Fix the price screen — the moment people decide.** (a) On phones, show the **Paper Pass card first** (today the free card is on top, paid below the fold); (b) add the **anchor** — *"$399 once — against $1,400–$1,500 in books alone, plus $113.10 every time you rewrite"*; (c) add a plain **guarantee** — *"Access until you pass. Take as many tries as you need — you still pay once. We never charge you to fail."* Plus a small *"just want to drill? Practice — $149/mo"* link. (Prices auto-switch to $449 for 3rd class.)

**12. Honest pace-slider line.** When the timeline can't go faster: *"13 weeks is the fastest we'd pace 4th class properly. We won't pretend a slider changes that."*

**13. "Architecting your learning path" wording** on the first step — *"Pick the exact paper you're studying for — we'll architect your learning path."*

**14. Consistent progress counter.** The steps mix "3 / 7" and "Step 5 of 7" today. Make it one consistent counter.

---

## The pricing page (already your best page)

**15.** Keep the **POPULAR** badge on the Paper Pass card (your call — kept).
**16.** Fix the per-class price list on phones (the 5th price is stranded alone today).
**17.** Add **100% pass rate** + a one-line guarantee to the trust row.
**18.** Fill out the thin "Teams" card with its real features.
**24.** **Feature the Practice Subscription up top** in the main plan ladder (not buried in a lower section) — Free / Practice / Paper Pass / Class Pass.

---

## The founder page → "The Science of Learning" page

**19.** No founder section. Repurpose the page into **"The Science of Learning"** — the long version of #6: team of engineers and scientists, the methods (spaced repetition, active recall, adaptive mastery, interleaving, plant-floor anchoring), built to SOPEEC weightings, reviewed by a 1st-class chief, 100% pass rate. (We can rename the route to `/science`.)

---

## Site plumbing & content

**20.** Put a "Start free" button in the mobile top bar (today it's hidden behind the menu icon).
**21.** Use one word for the catalog everywhere — menu says "Curriculum," footer says "Courses." Pick "Courses."
**22.** Add Privacy & Terms links to the footer, and keep the one small "not affiliated" line **there only** (it's lightweight legal cover; pulled from everywhere else).
**23.** Update the search/Google descriptions to the new pitch + add FAQs ("What happens if I fail?", "Are the questions really audited?", "Do people actually pass?" → 100%).
**25.** **Courses page — real numbers.** Put the accurate stats on the curriculum page: **227 lessons · 3,487 audited questions · 0 wrong keys · 100% pass rate · built to SOPEEC weightings.**
**26.** Light-trim the four "method" cards (the old "not affiliated" card becomes an **"Adaptive & personalized"** card).

---

## A few things to confirm (your product facts — I won't guess them)

- **A.** Counts: using **227 lessons / 3,487 questions**. OK, or round to "3,500+"?
- **B.** **100% pass rate** — I've written it with a small true clause ("every student who's reported their result has passed") so it's bulletproof if anyone asks. Want it like that, or just bare "100% pass rate"?
- **C.** **$113.10** re-exam fee — still current? *(An old internal doc says $165 — which is right? I used $113.10 since it's on your live pricing page.)*
- **D.** **$1,400–$1,500** for PanGlobal 4th-class books — still right?
- **E.** **The raise** — keep it general, or use a real figure? (There's "$8,000–$15,000+/yr" live on your pricing page now — keep / fix / remove?)
- **F.** After failing, is the wait genuinely **months**? If so I'll say "months" (stronger); if unsure I'll say "the next sitting."
- **G.** **"Access until you pass"** = access never expires until you pass, one payment, no second bill? (Written that way. Not a cash refund unless you say so.)
- **H.** **"Team of engineers and scientists"** — accurate to how you want the team described?
- **I.** Hero opening: lead with the **fail-tax** line (recommended) or a **proof-led** line ("Every answer key checked")?
- **J.** **Teams** card: OK to state "600 messages/day/seat," or leave it as "the Chief for every seat" with no number for now?

---

## The full list, to approve or skip

Tell me, e.g., "do 1–11, 19, 24, 25; skip 14; reword 10."

1. New hero (fail-tax headline, science + 100% pass rate)
2. Show the gauge on phones
3. "The honest math" moved up & rebuilt
4. Sharpen the "old way vs us" comparison
5. Merge the proof sections (lead with 100% pass rate)
6. **"Built on the science of learning"** section (replaces founder block)
7. Ladder: Free / **Practice featured** / Paper Pass (POPULAR)
8. Product-first closing button
9. **"Architecting your learning path"** after the diagnostic (no readiness number)
10. Reframe the opener as **"Let's establish a baseline"**
11. **Fix the price screen** (paid card first + anchor + guarantee + Practice link)
12. Honest pace-slider message
13. "Architecting your learning path" wording on step 1
14. Consistent progress counter
15. Keep the **POPULAR** badge on pricing
16. Fix the per-class price list on phones
17. Add 100% pass rate + guarantee to pricing trust row
18. Fill out the Teams card
19. Repurpose founder page → **"The Science of Learning"**
20. "Start free" button in the mobile top bar
21. One word for the catalog ("Courses")
22. **Create** Privacy & Terms pages (they don't exist) + link them in the footer
23. Update search descriptions + FAQs
24. **Feature the Practice Subscription** on the pricing page
25. **Courses page — real counts** (227 / 3,487 / 0 / 100%)
26. Light-trim the four "method" cards
27. **Branded splash / loading screen** (your request #1)
28. **Gauge redesign** — amber→green at 65 + subheading (your request #2)
29. **Fix the commerce spine** — make Paper/Class Pass actually purchasable *(critical — can't take money today)*
30. **Fix the free-lesson 404** — make preview lessons public + add a CTA *(critical — every "free lesson" link is dead for logged-out visitors)*
31. **Fix the dead-end screens** (review / empty practice) — add a "next" button
32. Add a visible FAQ (objection-handling) on home + pricing
33. Link the Science page from the nav + footer (currently unlinked)
34. "Watch the Chief teach" 30-sec demo on the homepage (+ make the hero gauge interactive)
35. Sticky "Start free" bar that appears as you scroll on mobile
36. A 5th→Chief career-ladder visual on the homepage
37. "Access until you pass" as a guarantee badge
38. Loss-framing line at the price moment ($113.10 to fail vs $399 once)
39. Add CTAs to blog posts (they leak readers with no next step)
40. Tidy the app navigation / IA (dead-ends, duplicate menu items, overlapping pages)

*(Highest-impact: the **critical fixes — 29 (can't buy), 30 (dead free-lesson links), 31 (dead-end screens), 22 (no Terms/Privacy)** — go first; they're "the site can't sell / has dead links," not copy. Then the copy wins: 1, 3, 5, 9, 11, plus your two requests 27 & 28.)*

---

## One housekeeping note
There's an **older marketing doc in the repo** (`docs/MARKETING_FUNNEL_BLUEPRINT.md`) from before the rename — it still says "Power Eng Academy," uses the old monthly-subscription pricing, calls the tutor an "AI tutor," and lists different numbers (a **$165** re-exam fee and a **$12,000–$18,000** raise). My two docs replace it for these pages. I'd recommend deleting/archiving it so nobody builds from it — and the one thing to settle is **$113.10 vs $165** (item C).
