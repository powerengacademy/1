# Power Eng Academy — Marketing Website & Conversion Funnel Blueprint
### powerengacademy.com · A build-ready conversion architecture spec

**Purpose.** A developer and copywriter can implement this tomorrow without a clarifying question. Every customer-facing line is final copy (in blockquotes). Every design choice carries its psychological rationale.

**Governing principle.** This product's moat is honesty. Every claim here is true; the funnel's only job is to make the truth feel as powerful as it already is. The engineer who studies seriously on this platform passes — the spec exists to make a skeptic believe that before they pay.

**Verified facts this spec is built on:** 227 guided lessons · 2,927 original questions · zero wrong answer keys (independently audited) · adaptive AI tutor (150 questions/day) · 100-question / 3-hour SOPEEC-weighted exam simulation with open-book code lookup · a decay-adjusted readiness prediction · reviewed by a 1st-class chief engineer · written SAIT permission · built on PanGlobal materials from NAIT/SAIT/BCIT · $149/mo or $99/mo annual ($1,188, saves $600) · first lesson free, no card · access until you pass · papers 4A · 4B · 3A1 · 3A2 · 3B1 · 3B2.

---

## Part 1: The Marketing Website

### 1. The Hero

**The ONE instant-recognition idea:** *Built by a power engineer writing the same SOPEEC paper you are — for your exact paper, not a generic course.* An engineer recognizes "one of us, not a marketer" in under three seconds, because nobody but a working power engineer says "3A1."

**Primary headline — three alternatives:**

> **Alt A (recommended):** Pass your 3A1. Built by a power engineer writing the same exam.

> **Alt B:** 54% of your 3A1 is thermodynamics. Walk in knowing it cold.

> **Alt C:** Stop studying alone. Get taught until you're ready to write.

- Recommend **Alt A.** It does the whole job in three seconds: names a *paper* (3A1) the way an engineer thinks, states the outcome (pass), and lands the trust wedge (built by someone writing the same exam) — a checkable fact, not a boast.
- Alt B is sharper on a 3rd-class lander but too narrow for the homepage, where 4A/4B traffic also arrives.
- Alt C states the wedge but leads with a feeling instead of the concrete paper — weaker on the specificity mandate.
- Render the paper token (3A1) swapped to the visitor's selected or last paper where known. Default to 3A1 on a cold homepage load: 54% thermo makes it the highest-pain, highest-recognition paper.

**Subhead:**

> 227 guided lessons. 2,927 original questions. A tutor that knows which lesson you're on, knows your weak spots, and explains the exact concept you're missing.

**Supporting line:**

> Built in Canada, for the SOPEEC papers — 4A, 4B, 3A1, 3A2, 3B1, 3B2. Reviewed by a 1st-class chief engineer. First lesson free, no credit card.

**Primary CTA label:**

> Start your first lesson free

**Secondary CTA label:**

> See how it teaches

**Paper-specific entry cue** (above or beside the primary CTA — the funnel is paper-first, so the hero hands the visitor straight into paper selection):

> Which paper are you writing?

> Pick yours: 4A · 4B · 3A1 · 3A2 · 3B1 · 3B2

- Tapping any paper chip routes directly into `ExamSelectStep` with that paper preselected, skipping a redundant choice. This honors the "paper-specific from the first step" mandate.

**Visual treatment:**
- Dark hero on `#0F172A`. Amber accent on the primary CTA and the live `GaugeDial` readout; indigo glow behind the gauge for depth without chrome (Apple HIG deference — content is the hero).
- Right of the headline (stacked above it on mobile), render `HeroGauge` wrapping the brand-signature `GaugeDial` — spring needle settling on a mastery readout with the `useCountUp` count-up. It carries a small **"Illustrative sample"** chip (existing `Badge`, neutral/`amber`) so the gauge reads as honest demonstration, never a fabricated personal score.
- The gauge is the product's signature instrument. Showing it first says: this measures readiness like a plant gauge measures pressure.
- Single primary action, amber, bottom-anchored within the hero block, full-width on mobile (Fitts: large, thumb-zone target). Secondary CTA is a `ghost` Button — visually subordinate, so there is exactly one obvious next move.
- Supporting credentials line sits in small mono `Eyebrow`-weight type — present, scannable, never shouting.

**Entrance micro-interaction:**
- `HeroEntrance` orchestrates the reveal using `pageTransition` for the hero block and `listContainer`/`listItem` (60ms stagger) so headline → subhead → CTA arrive in reading order, never all at once.
- The `GaugeDial` needle uses the `spring {stiffness:260, damping:24}` settle with `useCountUp` on the readout.
- The paper chips fade in last (final `listItem` stagger) so the eye lands on the choice it's meant to act on.
- `useReducedMotionSafe()` gates all of it: with reduced motion, everything renders in final position, the needle is placed (no sweep), and the count-up shows the final number immediately. No exceptions.

**Why a skeptic stops scrolling and clicks:**
- **Recognition first.** "3A1" and "SOPEEC papers" tell a power engineer in one glance that this is built for their exact exam, not a global edtech site retrofitted for Canada. Marketers don't say "3A1." Colleagues do.
- **Specificity defeats distrust.** 227, 2,927, six named papers, a 1st-class reviewer — every number is checkable. This audience tests claims immediately; flat verifiable facts read as honest where adjectives read as sales.
- **The credential is shown, not spun.** The gauge's "Illustrative sample" chip pre-empts the "is this a real score or marketing?" reflex. Honesty up front buys trust for everything below.
- **One primary action (Hick's Law).** One amber CTA plus a single paper question. No menu of choices competing for the decision; momentum over deliberation.
- **Reachable target (Fitts's Law).** Full-width, bottom-anchored, thumb-zone CTA — built for an engineer reading this on their phone in a break room between shifts.
- **Zero risk to start.** "First lesson free, no credit card" removes the only friction left after recognition lands.

**Implementation note:** Edit the hero block in `src/app/(marketing)/page.tsx`, `components/marketing/hero-entrance.tsx` (`HeroEntrance` — wire `pageTransition` + `listContainer`/`listItem`), and `hero-gauge.tsx` (`HeroGauge` → `GaugeDial` with the `Illustrative sample` `Badge`). Paper chips read the paper list from `src/data/funnel-questions.ts` (4A, 4B, 3A1, 3A2, 3B1, 3B2) and deep-link into `ExamSelectStep` (`exam-select-step.tsx`) with the paper preselected via `OnboardingFlow` state. Headline paper token defaults to `3A1`. All motion via `src/components/ui/motion.ts` variants, gated by `useReducedMotionSafe()`.

### 2. The Problem

**Eyebrow:**

> THE WAY IT GOES NOW

**Heading:**

> It's 11pm. The exam is in the morning. It's you and a $600 textbook.

**Visceral body copy:**

> You've read the chapter three times. You think you understand it. There's no way to check. The textbook can't tell you you're about to miss the thermo question for the same reason you missed it last time — because the textbook doesn't know you, and it never answers back.

> So you do what everyone does. You read it again. You hope. You walk into the exam and find out, for $165, whether hoping was enough.

> 54% of your 3A1 is thermodynamics. If that's your weak spot, a practice bank full of right answers won't tell you why you keep missing them. It just keeps score.

**The specific cost lines** (render as a tight stacked list — concrete consequences, not abstractions):

> Fail, and it's $165 to rewrite.

> Then months of waiting for the next sitting.

> Months more before the certificate clears — and the raise with it.

> A 3rd-class earns $12,000 to $18,000 a year more than a 4th. Every month stuck a class is money you're not getting back.

> Meanwhile the guy who started when you did is already writing his next paper.

**Visual treatment:**
- Keep the dark ground (`#0F172A`) — this section is the night-before scene; darkness is the mood, not decoration. No amber here. Amber is reserved for the solution side; the problem is deliberately unlit.
- A single quiet image cue: a `Card` (default, low elevation) framed like a closed textbook spine or a lone desk-lamp pool of light — restrained, no stock-photo gloss.
- The cost lines render as stacked rows, each leading with the hard number (`$165`, "months", `$12,000–$18,000`) in a heavier weight, the consequence in body weight beside it. Numbers do the emotional work; they don't need adjectives.
- Generous spacing between the scene copy and the cost lines so the reader feels the beat before the bill.

**Scroll-reveal:**
- Wrap the block in `Reveal` (60ms stagger via `RevealGroup`) so the scene sets first — heading, then the "you read it again, you hope" lines — then the cost lines arrive one at a time as the reader scrolls, each number landing as its own small gut-punch.
- `useReducedMotionSafe()`: with reduced motion, all lines render in place, no stagger, no fade. The pain is in the words; it survives without motion.

**Why this converts a skeptical Canadian power engineer:**
- **Ethical loss-aversion, not manufactured.** The losses are real and already in their world: the $165 rewrite fee, the months of delay, the $12,000–$18,000 gap. We name costs they've felt, never invent urgency. An engineer who's failed before reads this and thinks "that's exactly it" — recognition, not pressure.
- **Identity threat done honestly.** "The guy who started when you did is already writing his next paper" hits the precise fear — stuck a class while colleagues advance — without shaming. It threatens the *situation*, never the person.
- **Specificity beats abstraction.** "Studying is hard" persuades no one. "It's 11pm, the exam's in the morning, it's you and a $600 textbook" puts them back in the chair. The 54%-thermo line proves we know their actual exam, so the pain reads as diagnosed, not pitched.
- **Names the real enemy: hoping.** The section reframes the status quo as "read it again and hope." That's the feeling every customer here has lived. Naming it is what makes the contrast in section 3 land.

**Implementation note:** New problem section in `src/app/(marketing)/page.tsx`, below the hero. Use `SectionHeading`/`Eyebrow` for the header, `Card` (default) for the scene cue, and stacked rows for the cost lines (number in heavier weight). Wrap in `Reveal`/`RevealGroup` from `components/marketing/reveal.tsx`; all reveals gated by `useReducedMotionSafe()`. Keep the `#0F172A` ground; no amber in this section. The 54%-thermo, `$165`, and `$12,000–$18,000` figures are fixed facts — do not parameterize them away on non-3rd-class landings; swap the thermo line for the relevant paper's hardest-topic framing only if a paper-specific variant is built (default copy stays as written).

### 3. The Contrast

**Section heading:**

> Same exam. Two ways to walk in.

**Left column header:**

> Study alone and hope

**Right column header:**

> Get taught until you're ready

**Left column — study alone and hope** (line 1 of each pair):

> Read the chapter. Hope it stuck.

> A practice bank tells you the answer was C. Never why you picked B.

> You guess where you're weak. Usually wrong.

> "Ready" means you finished the book.

> Find out if it worked on exam day, for $165.

> $600 a paper. About $2,400 to study a full 3rd class. Still studying alone.

**Right column — get taught until you're ready** (line 2 of each pair):

> A tutor that knows which lesson you're on and explains the exact concept you're missing.

> Every wrong answer teaches the specific misconception — not "incorrect," but why.

> A mastery grid shows your weak spots, weighted to how the real exam asks them.

> "Ready" is a prediction built from your mastery on every objective, decay-adjusted. When it says ready: ready.

> A full simulation first: 100 questions, 3 hours, open-book, weighted to the real blueprint.

> $149 a month, cancel anytime — or $99 a month billed annually. Access until you pass.

**Column transition / animation:**
- Two-column layout (stacked on mobile, side-by-side from tablet up). The left column renders first and slightly dimmer; as the reader scrolls in, the **right** column reveals line-by-line via `RevealGroup` (60ms stagger), each right-side line animating in *beside* its left-side pair so the eye reads the trade across, pair by pair.
- Right-column lines carry the amber accent (first amber in the page flow since the hero) — the visual signal that this is the lit path. The left column stays on the muted dark palette from the problem section, creating a literal light/dark contrast between "hope" and "taught."
- Connective micro-interaction: a thin `EASE`-timed line drawing left→right between each pair as it reveals (per `motion.ts` `EASE = [0.2,0.8,0.2,1]`, base 0.22s), reinforcing "this becomes that." Reuse the `checkDraw` pattern for a small check appearing on each right-side line as it lands.
- `useReducedMotionSafe()`: reduced motion renders both columns fully, amber still differentiates the right, check marks static, no stagger or draw.

**Why this converts:**
- **Contrast, not a feature table.** A spec sheet invites comparison shopping. A side-by-side of *current reality vs. what's possible* makes the engineer feel the gap they're living in before they price it. The left column is their last attempt; the right is the version where they pass.
- **Every right-side line answers a specific left-side pain.** "Tells you C, never why you picked B" → "teaches the specific misconception." "Ready means you finished the book" → a decay-adjusted prediction. The pairing does the persuasion; the reader draws the conclusion, which beats being told.
- **The money pair reframes price as the cheaper path.** $600/paper and ~$2,400 for a full 3rd class — "still studying alone" — sits directly across from $149/mo (or $99 annually) "access until you pass." Against the incumbent textbook spend plus the $165 rewrite risk, the subscription reads as the disciplined choice, not the expensive one. No claim required; the numbers carry it.
- **The wedge made visible.** Left = materials. Right = teaching. The entire positioning in two columns: every competitor sells you a book; this teaches you until the readiness gauge says ready.
- **Truth holds under inspection.** Every right-side line is a checkable product fact (mastery grid, misconception feedback, 100q/3hr open-book sim, decay-adjusted readiness, access until you pass). A skeptic can verify each one in the free first lesson — so the contrast survives the test they will run.

**Implementation note:** New contrast section in `src/app/(marketing)/page.tsx` below the problem section. Two-column responsive layout (stack on mobile). Right-column lines use the amber `Badge`/accent and `checkDraw` from `src/components/ui/motion.ts`; reveal via `RevealGroup` (`components/marketing/reveal.tsx`, 60ms stagger). Pull price figures from `src/contracts/constants.ts` (`PRICES_CAD`: `ALL_ACCESS_MONTHLY` $149, `ALL_ACCESS_ANNUAL` $1,188/yr ≈ $99/mo) and incumbent anchors from `src/modules/payments/pricing.ts` (`INCUMBENT_PRICE_PER_PAPER_CAD` $600, `INCUMBENT_THIRD_CLASS_CAD` $2,400) — never hardcode. All motion gated by `useReducedMotionSafe()`.

### 4. The Features Showcase

#### Feature 1 — The tutor that knows where you are

- **Psychological trigger:** Personalization-as-proof. A skeptical engineer has been burned by generic prep that treats every student like a blank slate. The conversion lever is specificity — show that this tool tracks *their* exact position, not a one-size pamphlet.

> Headline:
> A tutor that knows the lesson you're on.

> Body copy:
> It knows the lesson you're on. It knows your weak spots from the questions you've missed. Ask it anything and it explains the exact concept you're stuck on — the one you need, not a canned line. 150 questions a day. Any hour — between shifts, or at 3 a.m.

> Proof point:
> Your superheat calc comes out wrong at 11 p.m. on a night shift. Ask why. It answers about the question you just missed — names what you got wrong, not the textbook page.

- **Psychological trigger — naming the position:** The fear is "another generic course." Naming the lesson and the weak spot on screen proves the tool tracks *this* engineer, not a script.
- **Psychological trigger — the real constraint:** "150 questions a day, any hour" answers shift work and a family. The help is there at 3 a.m. because that is when they study.
- **Avoiding the "just a chatbot" dismissal:** Never call it a chatbot, assistant, or "AI." Describe only what it does and tie every line to an outcome — *knows which lesson you're on, knows your weak spots, explains the exact concept you're missing*. The frame is a tutor closing a gap, shown correcting a specific misconception from a question the engineer actually got wrong — never small talk.
- **Visual treatment:** A phone-frame mock over the dark hero (#0F172A). Top of the frame shows a context strip — "Paper 3A1 · Lesson 14: Saturated & Superheated Steam · 2 weak spots flagged." Below, a tutor exchange: the engineer's missed question on the left, the tutor's reply pointing at the specific misconception — the *why*, not the right answer. An amber pill in the corner reads "150 questions today · 6 used." No avatar, no chat-bubble novelty — it reads like a worked correction, not a conversation toy.
- **Micro-interaction / animation:** Wrap the block in `Reveal` (reveal.tsx) so the context strip lands first, then the tutor reply at the 60ms `RevealGroup` stagger — the reply arriving *after* the question mimics the real teach beat. The "6 used" counter animates with `useCountUp()`. All gated by `useReducedMotionSafe()`; with reduced motion the reply renders in place, no slide.
- **Implementation note:** New marketing feature block on `src/app/(marketing)/page.tsx`, built from `Reveal`/`RevealGroup` (reveal.tsx), `Badge` variant `amber` for the daily-question pill, `useCountUp()` from motion.ts. Phone frame is a static `Card` (feature variant); the tutor exchange is illustrative copy, not a live session — label it with the `hero-gauge.tsx` "Illustrative sample" chip pattern so it is never mistaken for a real session.

#### Feature 2 — You can see exactly where you stand

- **Psychological trigger:** Zeigarnik effect and the goal-gradient. Visible, honest progress on incomplete work pulls the engineer back. The deeper trigger is *control* — skeptical operators trust a gauge they can read over a marketing promise.

> Headline:
> Every objective. Mastered, shaky, or not yet.

> Body copy:
> A mastery grid shows every objective in your paper and where you stand on each one. A study log records what you did and when. A progress report lands every week — what you mastered, what is slipping, what to hit next. No guessing whether you are ready.

> Proof point:
> The grid flags the objectives about to slip before they slip — so you review at the right moment, not after you have already forgotten.

- **Psychological trigger — the instrument panel:** Operators live by instruments. A grid that distinguishes *mastered* from *shaky* from *not-yet* is an instrument panel for their own readiness — they trust what they can read off a dial.
- **Psychological trigger — timing they can't manage alone:** "Flags the objectives about to slip before they slip" ties tracking to the spaced-repetition science underneath, not a vanity percentage. It promises timing, the thing they cannot manage on their own.
- **Psychological trigger — the shift worker's reality:** The weekly report respects a shift worker's time. They do not have an hour to audit their own progress, so the tool does it and tells them where to spend the next one.
- **Visual treatment:** A mastery grid laid over the syllabus tree of Paper 3A1 — a dense lattice of objective tiles, each shaded on a three-state scale: indigo-glow for mastered, amber for shaky, muted slate for not-yet. Below the grid, a compact study-log row ("Mon — 42 questions · Tue — review session · Thu — Lesson 14") and a single weekly-report card headline. The thermodynamics block is visibly the largest cluster, quietly signaling the 54% weighting without a word of copy.
- **Micro-interaction / animation:** The grid tiles fill in on scroll using `listContainer`/`listItem` at the 60ms stagger — objectives lighting up one cluster at a time reads like real progress accruing. Use `milestonePop` on the first mastered tile to land it. Reduced-motion: tiles render in final state, no fill.
- **Implementation note:** Marketing feature block on `src/app/(marketing)/page.tsx`. Grid tiles as a `Card` lattice driven by `listContainer`/`listItem` and `milestonePop` from motion.ts; study-log row and weekly-report headline as static `Card` (feature variant). All motion gated by `useReducedMotionSafe()`.

#### Feature 3 — Write the exam before you write the exam

- **Psychological trigger:** Loss-rehearsal and fear-extinction. The engineer's sharpest fear is the room itself — the clock, the unfamiliar format, freezing. Rehearsing the exact conditions converts fear into preparation.

> Headline:
> 100 questions. 3 hours. The real format.

> Body copy:
> A full exam simulation built to the SOPEEC blueprint — 100 questions, a 3-hour clock, weighted the way the real paper weights its topics. Open-book code lookup is included, because the real exam is open-book and you need the reps finding the clause under time. You walk into the exam room having already sat in it.

> Proof point:
> The real 3A1 is 54% thermodynamics — so the sim is 54% thermodynamics. You practise against the exact mix you will face.

- **Psychological trigger — the room is the variable:** Engineers who have failed before know the room is the variable, not the content. Rehearsing the clock, the format, and the open-book lookup attacks the exact thing that beat them last time.
- **Psychological trigger — a checkable build claim:** Matching the sim weighting to the real blueprint (54% thermo on 3A1) is a checkable claim. It signals the build came from someone who read the actual exam breakdown — not a generic question dump.
- **Psychological trigger — format fluency as proof:** "Open-book, because the real exam is open-book" proves the builder knows the format cold. That one detail does more for trust than any adjective.
- **Visual treatment:** A simulator screen on the dark hero — a 3-hour countdown reading "2:14:08" in mono at the top, a question navigator strip (a 10×10 grid of numbered cells, some answered/indigo, some flagged/amber, most open/slate) down the side, and the open-book code-lookup panel docked right showing a clause being searched. A single question stem sits center. No feedback shown — matching the real "no feedback until submit" behavior, which is itself a proof of honesty.
- **Micro-interaction / animation:** The countdown drives down using `useCountUp()` (counting *down* from the 3-hour mark) as the block enters, giving the timer real motion the moment it is seen. The navigator cells stagger in with `listContainer`/`listItem`. Reduced-motion: timer shows static "3:00:00," cells render filled.
- **Implementation note:** Marketing feature block on `src/app/(marketing)/page.tsx`. Simulator frame as a `Card` (feature variant); countdown via `useCountUp()` (descending), navigator via `listContainer`/`listItem` from motion.ts; `Badge` `amber` for flagged cells. All motion gated by `useReducedMotionSafe()`. Illustrative mock — label with the `hero-gauge.tsx` "Illustrative sample" chip.

#### Feature 4 — A readiness score that's a prediction, not a progress bar

- **Psychological trigger:** Authority through honesty (the costly-signal effect). Every competitor shows a "% complete" bar that means nothing. Defining the score as a *prediction* — and saying plainly what it is *not* — is the self-limiting honesty a skeptic reads as credible.

> Headline:
> When it says ready, you're ready.

> Body copy:
> Your readiness score is a prediction, not a percentage of content you clicked through. It is built from your mastery on every objective, weighted by how the real exam distributes its questions, and decay-adjusted for what spaced repetition says you are about to forget. It tells you one thing straight: ready to write, or not yet.

> Proof point:
> Not "how much have you covered." It is "given what you have mastered and what is fading, would you pass today." Two different numbers — and only one of them matters.

- **Psychological trigger — naming the competitor's lie:** It names the competitor's number ("percentage of content you clicked through") and refuses it. Telling a skeptic what your number is *not* is how you earn belief in what it *is*.
- **Psychological trigger — a mechanism, not a decoration:** "Decay-adjusted for what spaced repetition says you are about to forget" is a mechanism-level claim. It signals the score is engineered, not decorative — exactly what an operator respects.
- **Psychological trigger — their own instrument:** The gauge is the trade's own instrument. Rendering readiness on a pressure dial speaks their language before a word is read.
- **Visual treatment:** The brand-signature `GaugeDial` (gauge-dial.tsx), centered and large on the dark hero, needle swept into the upper range with the count-up readout settling on a number — rendered with the "Illustrative sample" chip per the `hero-gauge.tsx` pattern so no one mistakes it for a real score. The dial face is labeled in the trade's language ("READINESS — predicted pass"), not "% complete." Indigo glow behind the dial; amber needle.
- **Micro-interaction / animation:** On enter, the `GaugeDial` runs its spring needle ({stiffness:260, damping:24}) and `useCountUp()` readout — the needle settling is the emotional peak of the showcase, the same instrument they will watch climb as they study. Reduced-motion: needle renders at final position, readout static.
- **Implementation note:** Marketing feature block on `src/app/(marketing)/page.tsx`. Reuse `GaugeDial` (gauge-dial.tsx) with the `hero-gauge.tsx` "Illustrative sample" chip; spring {stiffness:260, damping:24} and `useCountUp()` from motion.ts. All motion gated by `useReducedMotionSafe()`.

#### Feature 5 — 2,927 questions, and every wrong answer teaches

- **Psychological trigger:** Specificity-as-proof plus the testing effect made visible. The number is exact (never "nearly 3,000"), the audit is named, and the wedge is the wrong answers — the thing every competitor neglects.

> Headline:
> 2,927 original questions. Every wrong answer teaches.

> Body copy:
> 2,927 original questions, written for the SOPEEC papers — not borrowed from a textbook bank. The answer keys were independently audited: zero wrong keys. And every wrong option explains the misconception that leads you there — so a miss tells you exactly what you got wrong in your head, not just "incorrect."

> Proof point:
> Pick the wrong distractor and it names the error in your reasoning — the unit you dropped, the gauge pressure you used where the calc needs absolute. A miss becomes the lesson.

- **Psychological trigger — pre-empting distrust of homemade banks:** "Zero wrong answer keys, independently audited" pre-empts the engineer's reflex distrust of homemade question banks. A precise count and a named audit are checkable — they survive the test an engineer runs on the claim the moment they read it.
- **Psychological trigger — the wedge against textbook banks:** Teaching on the wrong answer is the wedge against $600-per-paper textbook banks that only mark you incorrect. It is the difference between a tool that grades and a tool that teaches.
- **Psychological trigger — written by someone who knows the errors:** Naming the *kind* of error in the mock (dropped unit, gauge vs absolute) shows the explanations were written by someone who knows where engineers actually go wrong on these papers.
- **Visual treatment:** A single question card (using `OptionButton` states) mid-answer: one option in the `wrong` state, expanded to show its misconception explanation in plain language ("You used gauge pressure here — this calc needs absolute"); the `correct` option shown below with its reasoning. To the side, a quiet stat block: "2,927 questions · 0 wrong keys · independently audited." The teaching-on-wrong is the hero of the frame, not the right answer.
- **Micro-interaction / animation:** The question card enters with `Reveal`; the wrong-answer misconception panel expands *after* a beat (sequenced via `RevealGroup`) to dramatize the teach-on-miss. The "2,927" and "0" stats run `useCountUp()`. Reduced-motion: panel renders open, counts static.
- **Implementation note:** Marketing feature block on `src/app/(marketing)/page.tsx`. Question card from `OptionButton` `wrong`/`correct` states; `Reveal`/`RevealGroup` sequencing and `useCountUp()` from motion.ts for the stat block. All motion gated by `useReducedMotionSafe()`.

#### Feature 6 — Access until you pass

- **Psychological trigger:** Risk-reversal against the most concrete pain they own — the $165 rewrite, the months of delay, the lost wages. The platform absorbs the timeline risk, so a failed first attempt doesn't cost them the tool.

> Headline:
> Access until you pass.

> Body copy:
> Exams slip. Shifts pile up. Sometimes you write it and it does not go your way. Your access does not expire on a 6-month meter — you keep it until you pass. The clock is the exam's. It is not ours.

> Proof point:
> A re-exam in Alberta is $165, plus months of delay and the wages you lose stuck a class behind. Studying for it costs you nothing extra here.

- **Psychological trigger — the remembered sting:** It targets the exact, remembered sting — the $165 rewrite and the months lost — and removes the fear of paying twice for a tool that timed out before they were ready.
- **Psychological trigger — a flat contrast, no swagger:** "The clock is the exam's. It is not ours." reframes the 6-month-meter incumbent without swagger — a flat contrast an engineer can verify and respect.
- **Visual treatment:** A clean, low-chrome panel on the dark hero — a single line of large type, "Access until you pass," with a small `Badge` (neutral) beneath reading "No 6-month expiry." A muted side-note states the incumbent's expiring meter as a fact, not an attack. Deliberately the quietest frame in the showcase: confidence stated flatly, no decoration.
- **Micro-interaction / animation:** A single `Reveal` fade-up for the whole panel — no stagger, no count-up. The restraint is the message: a fact this strong does not need motion. Reduced-motion: static render, identical effect.
- **Implementation note:** Marketing feature block on `src/app/(marketing)/page.tsx`. Low-chrome panel as a `Card`; single `Reveal` fade-up and `Badge` (neutral) for the "No 6-month expiry" pill. Motion gated by `useReducedMotionSafe()`.

> Implementation note (section-level): Render all six features as sequential `Reveal` blocks down `src/app/(marketing)/page.tsx`, each its own scroll moment (WWDC cadence), separated by `SectionHeading`/`Eyebrow` (mono uppercase accent). Reuse `GaugeDial` (gauge-dial.tsx) for Feature 4 with the `hero-gauge.tsx` "Illustrative sample" chip; `OptionButton` states for Feature 5; `Badge` (`amber`/`neutral`) for pills; `Card` (feature variant) for the phone/simulator frames. All motion via `RevealGroup`, `listContainer`/`listItem` (60ms stagger), `milestonePop`, `useCountUp()`, spring {stiffness:260, damping:24} from motion.ts — every animation gated by `useReducedMotionSafe()`.

### 5. The Founder Story

**Psychological triggers activated**
- **Peer trust / source credibility** — engineers trust the colleague who wrote the same paper over any marketer. The author is one of them, not a vendor.
- **Identity match** — "I'm a serious engineer who doesn't cut corners" is reflected back: the founder is mid-ladder, grinding the same exam, in the same break room.
- **Honesty as the weapon** — admitting he is a 4th-class studying for his 3rd disarms the reflexive "every prep course lies" defence. A claim that costs the speaker something reads as true.
- **Build-in-public as standing proof** — a live log of real work is harder to fake than a testimonial and renews trust every week.
- **Reciprocity of effort** — "I built the tool I wished existed" signals the product solves the founder's own pain first, the buyer's second.

**Visual treatment**
- Section lives on `founder/page.tsx`. Keep the existing dark hero band (`Container as="section"` + `Reveal standalone`), the `Eyebrow` mono accent, and the serif `text-display-1` heading with one `text-accent` span.
- Working-engineer imagery, not stock: a real photo of the founder in plant PPE on the floor, or his study desk with a PanGlobal text open and the app on a phone beside it. Caption it honestly (below). No model-shoot polish. If no photo is cleared yet, hold the existing `Badge tone="live"` build-log marker instead of a placeholder face.
- The story sits in a single-column `max-w-2xl` reading block (`text-sub` / `text-body text-text-secondary`), short paragraphs, generous line spacing — break-room readable on a phone.
- Below the story, the build log renders as `Card` rows with the existing `border-l-4 border-l-accent` treatment (date in `font-mono text-micro text-accent`, then title, then body).

**Micro-interaction / animation**
- Wrap the story block in `RevealGroup` so paragraphs stagger in at the established 60ms cadence (`listContainer` / `listItem` from `motion.ts`), each settling on `EASE = [0.2,0.8,0.2,1]` over `DURATION.slow` (0.42s). This paces the read like someone talking, not a page dumping text.
- The "◉ LIVE" build-log badge uses the existing `tone="live"` treatment; no new motion.
- All of it honours `useReducedMotionSafe()` — reduced motion shows the full story instantly, no movement.

**The copy**

> Eyebrow: WHO BUILT THIS

> Heading: I'm a 4th-class power engineer studying for my 3rd. I built this for me first.

> Body paragraph 1: I'm not a software company that found the power-engineering market. I'm a certified 4th-class power engineer. I work the floor. I'm writing my 3rd class right now — the same papers you are: 3A1, 3A2, 3B1, 3B2.

> Body paragraph 2: I bought the PanGlobal text. Over $600 for one paper. It's a good book. But a book can't tell you which concept you just got wrong. It can't hand you the next question off your weakest topic. It can't explain thermodynamics a second way when the first way didn't land. It sits there. You study alone and hope.

> Body paragraph 3: So I built the tool I wished I had. Lessons that teach one idea at a time. A tutor that knows which lesson I'm on and where I'm weak. A readiness score that predicts whether I'd actually pass — not how much I've clicked through. I built it for my own 3A1. Then I made it good enough to hand to you.

> Body paragraph 4: I'm building it in the open. The log below is real — what shipped, what broke, what I learned writing my own papers. When I have a pass rate worth publishing, I'll publish it. Until then I'll tell you exactly what this is and what it isn't.

> Body paragraph 5: I'm a 4th class. I won't tell you I'm a chief engineer. I'm one rung ahead of where a lot of you are, climbing the same ladder, and I built the thing I needed to climb it.

> Closing pull-quote: I'm not selling you materials. I built the teacher I couldn't buy.

> Image caption: On the floor, and at the desk — the same papers you're writing.

**Why this converts a skeptical Canadian power engineer**
- The line "I'm a 4th class. I won't tell you I'm a chief engineer" is the most persuasive sentence on the page: a marketer inflates; only a real engineer volunteers the lower credential. That honesty buys belief in every other claim.
- "The same papers you are: 3A1, 3A2, 3B1, 3B2" speaks the engineer's own mental model — papers, not classes — and proves the author actually writes these exams.
- The PanGlobal paragraph names the exact pain (a $600+ book that "sits there") so the reader feels understood before being sold to. Recognition precedes trust.
- "I built it for my own 3A1, then made it good enough to hand to you" reframes the product as a tool the founder relies on, not a funnel he profits from. Self-interest aligned with the buyer's is the most credible motive.
- The build log makes the trust renewable: checkable, ongoing, and impossible to fake at volume — the evidence a skeptic respects.

**Implementation note**
- File: `src/app/(marketing)/founder/page.tsx`. Replace the generic hero `h1`/`p` with the heading + story block above; render the five story paragraphs through `RevealGroup` / `Reveal` (60ms stagger) inside a `max-w-2xl` `Container as="section"`.
- Keep the existing `UPDATES` build-log `Card` list and its `border-l-4 border-l-accent` styling; seed real entries as they land (founder task — do not fabricate). Render the pull-quote via `Callout tone="amber"`. Retain the `SITE.notAffiliatedDisclaimer` in its `Callout tone="neutral"` at the foot.
- Every claim traces to the FACTS sheet: 4th-class studying for 3rd; papers 4A/4B/3A1/3A2/3B1/3B2; $600+/paper PanGlobal text; "I built the tool I wished existed." No pass rate, no higher credential, no claim he failed an exam.

---

### 6. The Proof

**Psychological triggers activated**
- **Evidence over assertion** — the skeptic's default is "prove it"; every item here is a checkable fact (an audit, a named reviewer, a written permission, a CC licence), not an adjective.
- **Authority transfer** — a 1st-class chief power engineer is the highest credential in the trade. His verdict carries the authority the 4th-class founder honestly can't claim himself.
- **Third-party validation** — "independently audited" and "found nothing wrong" come from outside the company, defeating the "they're grading their own homework" objection.
- **Provenance / institutional borrowing** — NAIT, SAIT, and BCIT are names a Canadian engineer already trusts; written SAIT permission converts "is this legit?" into "this is sourced."
- **Specificity as proof** — exact numbers (2,927 questions, zero wrong keys) read as measured, not marketed.

**Visual treatment**
- A four-up grid of evidence `Card`s (`RevealGroup` → `Reveal`, `grid sm:grid-cols-2`), each with a lucide icon in `text-accent`, a short serif `text-card-h3` claim, the evidence in `text-body text-text-secondary`, and a one-line "why it matters" in `text-label text-text-muted`.
- Credential chips via `Badge`: the 1st-class review as `tone="amber"`; SAIT permission and CC provenance as `tone="neutral"`. Icons: `ShieldCheck` (audit), `Award` (chief review), `FileCheck` (SAIT permission), `Library` (CC provenance).
- This is a lab report, not a billboard — calm, dense, numeric. No celebratory styling.

**Micro-interaction / animation**
- Cards reveal on scroll via `RevealGroup` (60ms `listItem` stagger, `EASE`, `DURATION.slow`).
- On the audit card, draw the check on the `ShieldCheck` with the `checkDraw` variant on entry (`pathLength` over 0.24s); the "2,927" total can settle via `useCountUp()`. Reduced motion shows the final state with no draw.

**The copy**

> Eyebrow: THE EVIDENCE

> Heading: Don't take my word for it. Check the work.

**Proof element 1 — the audit**

> Card label: THE QUESTION BANK
> Card claim: 2,927 original questions. Zero wrong answer keys.
> Card body: Every question was independently audited for a correct, defensible answer key. The audit found zero wrong keys. And every wrong option teaches the specific misconception behind it — not "incorrect," but why an engineer would pick it and where the reasoning breaks.

- Why this matters: A wrong answer key in prep is worse than no prep — it teaches you to fail. Zero, independently checked, is the floor a serious engineer demands.

**Proof element 2 — the chief's review**

> Card label: REVIEWED BY A 1ST-CLASS CHIEF
> Card claim: A 1st-class chief power engineer reviewed the content. Found nothing wrong.
> Card body: The highest credential in the trade read the lessons and the questions. His verdict: nothing wrong — and the AI teaches it better than the way he learned it.

- Why this matters: The founder is a 4th class, so the content was checked by the rung at the top. That is the credential standing behind it.

**Proof element 3 — the SAIT permission**

> Card label: WRITTEN PERMISSION
> Card claim: Written permission from SAIT to use the curriculum materials.
> Card body: The lessons are built on curriculum materials SAIT gave written permission to use. Not scraped, not borrowed — sourced, in writing, from a Canadian institution.

- Why this matters: Sourced content from a named Canadian school means you study the real curriculum, legitimately — not a knock-off of someone else's textbook.

**Proof element 4 — the CC provenance**

> Card label: BUILT ON CANADIAN MATERIALS
> Card claim: Grounded in PanGlobal materials released under Creative Commons by NAIT, SAIT, and BCIT.
> Card body: The foundation is the PanGlobal educational material released under Creative Commons by NAIT, SAIT, and BCIT — three Canadian institutions. Built for the SOPEEC system, in Canada, on Canadian curriculum. Not a global platform retrofitted for here.

- Why this matters: The names you already trust to train power engineers in this country are the source. This was built for your exam, not adapted to it.

> Footnote line: Independent and not affiliated with SOPEEC or any provincial authority.

**Why this converts a skeptical Canadian power engineer**
- Each card answers a specific "prove it": Is the bank right? (independent audit, zero wrong keys.) Is the teaching sound? (1st-class chief signed off.) Is the content legit? (written SAIT permission.) Is it built for me? (NAIT/SAIT/BCIT, SOPEEC.)
- "Found nothing wrong" from the top of the ladder does the credential work the honest 4th-class founder can't — this is where the authority gap gets covered, truthfully.
- Naming NAIT, SAIT, and BCIT triggers in-group recognition: these are the engineer's own institutions, not strangers. Trust transfers without a single adjective.
- "Zero wrong answer keys" lands harder than any superlative because the engineer can verify it the moment they start practising — and the claim survives the test.

**Implementation note**
- Build as a `Container as="section"` on `pricing/page.tsx` (and reuse on the homepage / `founder/page.tsx`) using `SectionHeading` + `RevealGroup` / `Reveal` over four `Card padding="lg"` elements with lucide icons (`ShieldCheck`, `Award`, `FileCheck`, `Library`). Use `Badge` for the credential chips and `useCountUp()` / `checkDraw` for the audit card per `motion.ts`.
- Every claim is verbatim-true from the FACTS sheet (2,927 questions; zero wrong keys, independently audited; 1st-class chief "found nothing wrong / teaches it better"; written SAIT permission; CC materials from NAIT/SAIT/BCIT). No pass rate, no accreditation claim. Keep the `SITE.notAffiliatedDisclaimer` line.

---

### 7. The Price Reveal (marketing site)

**Psychological triggers activated**
- **Price anchoring** — show the $600+/paper textbook and the ~$2,400 full-3rd-class incumbent path *before* the monthly price, so $149 reads as small against numbers the engineer already believes.
- **Cost of inaction / loss aversion (ethical)** — the $165 re-exam, months of delay, and the $12,000–$18,000 raise reframe "spending $149" as "stop losing money."
- **Annual nudge** — pricing the monthly plan beside the annual makes the annual ($99/mo, saves $600/yr) the obviously rational climber's choice without any pressure tactic.
- **Risk reversal** — "first lesson free, no card," "cancel anytime," and "access until you pass" remove every reason to hesitate before trying.
- **Concreteness** — exact figures everywhere; engineers price-check, so the math must hold up.

**Visual treatment**
- Reuse the existing pricing-page architecture: the `SectionHeading` "honest math" band, the two anchor `Card`s (incumbent struck through in `text-text-muted line-through`, ours in `variant="feature" ring-1 ring-accent` with `text-accent`), then the plan ladder via `PlanCard` + `BillingToggle`.
- Keep the existing "what $149/month buys you" `Card variant="feature"` with the three comparison lines below, ending in a `font-mono text-accent` price line.
- The $12,000–$18,000 raise gets its own quiet `Callout tone="amber"` line above the plans — the upside anchor that dwarfs every price on the page.

**The copy**

> Eyebrow: THE HONEST MATH

> Anchor heading: A textbook costs $600. The raise is $12,000 to $18,000 a year.

> Anchor subhead: Here's what the usual path costs. The PanGlobal text runs over $600 a paper — a book and a practice bank, no teaching. Four papers for a full 3rd class runs about $2,400 in materials alone. Miss the exam and Alberta charges $165 to rewrite, plus months stuck a class while colleagues move up. A 3rd class earns $12,000 to $18,000 a year more than a 4th. Getting there should be the easy part.

> Annual upside callout (amber): A 3rd-class ticket pays $12,000 to $18,000 more a year, every year. The fastest payback in the trade.

**Free plan card**

> Plan name: Free
> Price line: $0 — no card required
> Tagline: See the standard for yourself. First lesson free.
> Included: Placement diagnostic · sample lessons & practice · your instructor (fair-use)
> Not included (muted): Full exam simulator · spaced-repetition review
> Button: Start free

**Monthly plan card**

> Plan name: All-Access
> Price line: $149 CAD / month
> Tagline: Every class, 5th to 1st. Cancel anytime.
> Included: Every objective at real exam weightings · 227 guided lessons · 2,927 questions · full exam simulator (100 questions, 3 hours, open-book) · spaced-repetition review · your instructor, 150 questions a day
> Button: Go All-Access

**Annual plan card (recommended)**

> Plan name: All-Access Annual
> Price line: $99 CAD / month — billed $1,188/year
> Recommended chip: SAVES $600/YEAR
> Tagline: Same access. $600 less. For the engineer climbing the whole ladder.
> Included: Everything in monthly, billed once a year · the best price on the page
> Button: Go All-Access Annual

**"What $149/month buys you" block**

> Line 1: vs. over $600 for one PanGlobal paper — a textbook and a practice bank, no teaching
> Line 2: vs. about $2,400 in materials for a full 3rd class elsewhere
> Line 3: vs. $165 to rewrite a failed exam in Alberta — plus months of delay and the wages you lose stuck a class
> Closing price line: $149/month. Cancel anytime. First lesson free.

**Risk-reversal microcopy (reuse the checkout reassurance row)**

> Reassurance 1: First lesson free. No credit card.
> Reassurance 2: Cancel anytime.
> Reassurance 3: Access until you pass — no six-month clock, no paying twice.
> Reassurance 4: Secure checkout via Stripe. Transparent total, no hidden fees.

**Why this converts a skeptical Canadian power engineer**
- The engineer has already paid $600 for a book that didn't teach. Putting that number first makes $149/month feel like the cheap, smart line item — and it's a number they personally know is real.
- Tying the decision to the $12,000–$18,000 raise reframes price entirely: this isn't an expense, it's the lowest-cost path to the biggest raise in the trade. The math closes itself.
- "$99/mo, saves $600/year" rewards the career climber — the exact buyer who'll write multiple papers over years — with no countdown timer or fake scarcity, which this audience reads as manipulation and rejects.
- "Cancel anytime" plus "first lesson free, no card" removes the trap fear (being locked into prep that doesn't help) that burned them before. The free first lesson lets the product prove itself before any money moves.
- Every figure is checkable and conservative ("over $600," "about $2,400"), so a skeptic who price-checks finds the claims hold — which is what earns the sale.

**Implementation note**
- File: `src/app/(marketing)/pricing/page.tsx`, driven by `PRICING_PLANS` / `PRICES_CAD` in `src/modules/payments/pricing.ts` + `src/contracts/constants.ts`. Use the live constants for every figure: `ALL_ACCESS_MONTHLY` $149, `ALL_ACCESS_ANNUAL` $1,188 / `ALL_ACCESS_ANNUAL_MONTHLY_EQUIV` $99, `INCUMBENT_PRICE_PER_PAPER_CAD` $600, `INCUMBENT_THIRD_CLASS_CAD` $2,400 — never hardcode.
- Developer note: this spec foregrounds the **subscription** path ($149/$99) as the headline decision. The existing per-class `LEVEL_PASS` ladder and the "$1,200 one-time 3rd class" anchor (`PRICES_CAD.LEVEL_PASS['3rd']`) can remain below as a secondary option, but the primary anchor copy must lead with the $600 textbook and the $12,000–$18,000 raise. The annual plan keeps `highlighted`/recommended emphasis via `BillingToggle`.
- The "150 questions a day," "227 lessons / 2,927 questions," and "100-question, 3-hour, open-book sim" copy is verified by the FACTS sheet — these are real and may be stated on the cards. This is a deliberate divergence from the older "coverage as promise, no counts" comment in `pricing.ts`, now that the counts are confirmed. Keep the `SITE.notAffiliatedDisclaimer` and the Stripe/transparency reassurance row.

---

### 8. The Final CTA

**Psychological triggers activated**
- **One primary action (Hick's Law)** — a single button, one decision, zero competing links. The last screen reduces choice to "start or don't."
- **Risk reversal at the point of action** — "first lesson free, no card" sits directly under the button, so the last thought before clicking is "this costs me nothing to try."
- **Goal-gradient** — frame the click as the first concrete step toward the named paper and the raise, so momentum, not money, is top of mind.
- **Self-verification invitation** — "judge it yourself" matches the skeptic's instinct to test rather than trust, and turns skepticism into a reason to click.

**Visual treatment**
- `Container as="section"`, centered `max-w-2xl` `Reveal standalone`: serif `text-display-2` heading, `text-sub text-text-secondary` body, one `Button size="lg"` (solid amber), reassurance in `text-label text-text-muted` beneath.
- A quiet `Stat` row (reuse existing) — the raise and the price side by side — then the `Badge tone="neutral"` not-affiliated line at the very bottom. No second CTA, no nav clutter in the band.

**Micro-interaction / animation**
- The whole band enters via `Reveal standalone` (`pageTransition` / `EASE`, `DURATION.slow` 0.42s) so it lands deliberately. The button uses the design-system hover/press feedback (`tapPress`) only — no gimmicks. Fully `useReducedMotionSafe()`.

**The copy**

> Eyebrow: START WITH THE FIRST LESSON

> Heading: Stop studying alone. Start with the first lesson — free.

> Body: Take the placement diagnostic, sit your first lesson, and let the instructor find your weak spots. If it's not better than the book you already bought, you've spent nothing. The first lesson is free, no card. Then it's $149 a month, cancel anytime — and access until you pass.

> Button: Start free

> Reassurance microcopy: First lesson free. No credit card. Begin in two minutes.

> Stat — raise: $12,000–$18,000 — what 3rd class pays over 4th, per year

> Stat — price: $149 / month — cancel anytime

> Footer line: Independent and not affiliated with SOPEEC or any provincial authority.

**Why this converts a skeptical Canadian power engineer**
- "If it's not better than the book you already bought, you've spent nothing" meets the burned buyer exactly where they are: their objection isn't price, it's "will this actually help?" — so the offer is to test it, free, against the thing that already let them down.
- A single button with the cost-free promise underneath removes the last friction; the engineer's instinct to verify is satisfied by trying, not reading more copy.
- Closing on the raise ($12,000–$18,000) and "access until you pass" leaves the final note on the upside and the safety net, not the bill.
- Plain, flat, no exclamation, no hype — the tone itself proves this isn't another prep course overselling. Restraint reads as confidence to this audience.

**Implementation note**
- File: `src/app/(marketing)/pricing/page.tsx` (final `Container as="section"`); the same block is the shared closing-CTA pattern for `founder/page.tsx` and the homepage. The button routes to `/onboarding` (`Link href="/onboarding"`). Use `Stat` for the raise/price pair and `Badge tone="neutral"` with `SITE.notAffiliatedDisclaimer`. Figures from the FACTS sheet / constants only ($149 = `ALL_ACCESS_MONTHLY`; $12,000–$18,000 raise). One CTA, no secondary links in the band.

---

## Part 2: The Conversion Funnel

### Step 0 — Paper Selection

**Emotional state on arrival**
- Skeptical and guarded. This person has likely seen a competitor's marketing before and assumes this is more of the same. They decide in the first three seconds whether this site knows their world or is another generic platform retrofitted for Canada.
- Goal-locked, not browsing. They are not "interested in power engineering." They have a specific paper, often a specific exam date. They think "I'm writing my 3A1 in March," not "I'd like to study for my 3rd class."
- A flash of judgment: if the first screen talks in "classes" and "levels" instead of the paper they actually sit, they quietly downgrade the whole product as built by someone who hasn't written the exam.

**Psychological goal**
- Signal in-group fluency on the first screen by speaking in papers (4A/4B/3A1/3A2/3B1/3B2), not classes. The screen becomes proof the builder wrote the same exam.
- Turn a vague intention into a named commitment ("I'm here to pass my 3A1"). A named target is harder to abandon than a fuzzy one.
- Capture the optional exam date here so the rest of the funnel speaks to a real deadline, not a hypothetical one.

**Exact copy**

> Eyebrow (Eyebrow component, mono uppercase): YOUR EXAM

> Primary headline: Which paper are you writing?

> Subhead: Pick the paper you sit next. I'll show you one question at the real exam level, then build your path from where you actually stand.

> Group label — 4th Class: 4TH CLASS

> Card — 4A: 4A — Applied Mechanics
> Card 4A supporting line: Strength of materials, drives, pumps, plant machinery.

> Card — 4B: 4B — Applied Science
> Card 4B supporting line: Boilers, steam, combustion, plant operation.

> Group label — 3rd Class: 3RD CLASS

> Card — 3A1: 3A1 — Thermodynamics & Steam
> Card 3A1 supporting line: The heaviest paper on the 3rd-class ticket. 54% of 3rd-class questions are thermodynamics.

> Card — 3A2: 3A2 — Plant & Prime Movers
> Card 3A2 supporting line: Combustion, turbines, engines, plant systems.

> Card — 3B1: 3B1 — Refrigeration & Heat Transfer
> Card 3B1 supporting line: Refrigeration cycles, heat exchangers, controls.

> Card — 3B2: 3B2 — Compressors & Auxiliaries
> Card 3B2 supporting line: Compressors, pumps, water treatment, auxiliaries.

> Coming-soon footnote (Badge neutral, below the 3rd-class group): 2nd and 1st class papers are next. Tell us where you're headed.

> Name input label (slides in after selection): First name
> Name input placeholder: e.g. Dave

> Optional exam-date field label (slides in after name): When are you writing? (optional)
> Exam-date helper microcopy: Give me your date and I'll count your path back from it. You can add or change it later.
> Exam-date "not sure" toggle: I don't have a date yet

> Button — no paper chosen: Choose your paper
> Button — paper chosen, no name: Enter your name to continue
> Button — ready: See a real 3A1 question

> Reassurance microcopy (under button): First lesson is free. No card. No email yet.

**Visual treatment & animation**
- Replace the 5 flat class cards with 6 paper cards in two labelled groups (4th Class, 3rd Class). Each group is introduced by an `Eyebrow` mono-uppercase label so the eye reads structure before options — Cognitive Load Theory chunking.
- Cards are `min-h-[80px]` tap targets (Fitts's Law, thumb zone). Left side: paper code in `font-serif text-h3` (e.g. "3A1"), then the paper name. Below it, the supporting line in `text-text-secondary`. The 3A1 card carries the "54% of 3rd-class questions are thermodynamics" line as an inline `Badge` variant `neutral`, so the exam-weight fact reads as data, not decoration.
- Selection state keeps the existing pattern: `border-indigo-500 bg-indigo-500/10` with the spring checkmark badge top-right.
- Cards enter with the existing `itemVariants` (60ms stagger via the parent's `staggerChildren`), `whileTap={{ scale: 0.99 }}`. The name `Input` and the new exam-date field reveal with the existing `AnimatePresence` height/opacity slide — name first, date second, so disclosure is progressive, never a wall of fields.
- All of it degrades to instant under `useReducedMotionSafe`.

**The trigger & why it works on THIS audience**
- In-group identification: an engineer who reads "3A1 — Thermodynamics & Steam" instead of "3rd Class" clocks in one beat that the builder sits the same exams. That single word choice does more for trust than any testimonial.
- Specificity as evidence: the "54% of 3rd-class questions are thermodynamics" line is a checkable fact they can verify against the SOPEEC blueprint. It says "we know the weighting" without claiming anything.
- Goal-gradient and commitment: naming the exact paper and date turns a browser into a candidate with a deadline. Every later promise now references a real exam, which makes it concrete.
- Hick's Law respected: 6 options grouped into 2 chunks of clear, mutually exclusive choices — no overlap, no "which one is mine?" hesitation.

**Drop-off prevention**
- One decision per screen: pick the paper. Name and date disclose only after selection, so the screen never looks like a form.
- Exam date is explicitly optional with a "not sure yet" toggle — a candidate without a date is never blocked or made to feel behind.
- No credit card, no email at this step, stated under the button — removes the two biggest first-screen exits.
- Keep the existing fast CTA-label state machine so the button always names the single next move.

**Implementation note**
- File: `src/modules/onboarding/components/steps/exam-select-step.tsx` (`ExamSelectStep`). Replace `PRIMARY_CLASSES` (the 5-class `CLASS_LEVELS` filter) with the 6 papers from `FunnelPaper` in `src/data/funnel-questions.ts` (`'4A' | '4B' | '3A1' | '3A2' | '3B1' | '3B2'`), rendered in two labelled groups. Change `onSubmit` to carry the chosen `FunnelPaper` (and optional exam date) up through `OnboardingFlow` in `onboarding-flow.tsx`; map paper → `ClassLevel` for downstream calls and persist `selectedPaper` so Step 1 reads `FUNNEL_QUESTIONS[paper]` directly instead of `getFunnelQuestion(classLevel)`. Add an optional `examDate` field to the funnel state and `createAccountFromFunnel` in `actions.ts` (writes `profiles.exam_date`); surface the date again at Step 5 (Pace). Reuse the existing `itemVariants`, `AnimatePresence`, `Input`, `Button`, `Badge`, and `Eyebrow` — wrap, don't rebuild. Move paper display names into `funnel-questions.ts` (e.g. a `PAPER_LABELS` map) so labels live with the data.

---

### Step 1 — The Hook Question

**Emotional state on arrival**
- Curious but braced. They just committed to a paper; now they want to see if this thing is at the real level or watered down. A soft question here confirms their worst suspicion.
- Quietly testing the product. They judge the question against their memory of the actual exam. If it's trivial, they leave. If it's genuinely hard and fair, they lean in.

**Psychological goal**
- Prove the level. Show one question at true SOPEEC difficulty so the engineer thinks "yeah — that's the real exam," establishing authority before any price is mentioned.
- Demonstrate the teaching, not just the testing. Right or wrong, the reveal explains why the correct answer is right and why their specific wrong choice is a common mistake. This is the wedge — competitors sell the question; we teach the answer.
- Create a small, honest win or a small, instructive miss — both raise engagement and curiosity about what else they don't know.

**Exact copy**

> Eyebrow (dynamic, per paper): 3A1 · REAL EXAM QUESTION

> Headline (name woven in): Here's the level, Dave. This is a real 3A1 question.

> Subhead: Not scored. Answer it the way you would on exam day, then read what happens next.

> Button — before answering: Choose an answer
> Button — after answering: Build my starting baseline

> Reveal heading — correct: Right. That's an exam-level question and you nailed it.
> Reveal heading — wrong: Good. This is exactly the kind of gap we close together.

> Reveal label — explanation (inline bold prefix): Why the correct answer is right:

> Reveal label — distractor (inline bold prefix, on a miss): Why your choice is a common mistake:

> Teaching-close line (under the reveal, both states): Every question here teaches like this — the right answer explained, and the wrong ones explained too. That's the difference between a question bank and a tutor.

**Visual treatment & animation**
- Keep the current single-question layout: stem in `text-body font-semibold`, options via `OptionGroup` + `OptionButton`. On reveal, the chosen-wrong option takes `state="wrong"`, the correct option takes `state="correct"` — the engineer sees both at once, which is the teaching moment.
- The feedback panel uses the existing left-border `Callout`-style block: `border-l-success bg-success-soft` when correct, `border-l-accent bg-accent-soft` (amber) when wrong. Amber reads as "instructive," not "failure red."
- Feedback enters with the existing `AnimatePresence` fade + 8px rise (`initial: { opacity: 0, y: 8 }`, `duration: 0.25`), `role="status"` for screen readers. The persistent teaching-close line sits beneath the explanation so the lesson lands regardless of right/wrong.
- The eyebrow shows the live paper code (`question.paper`), reinforcing they're seeing their paper, not a generic sample.

**The trigger & why it works on THIS audience**
- Authority through difficulty: a skeptical engineer respects a hard, fair question more than any claim of quality. Meeting the real level earns the right to be heard.
- Reciprocity plus the teaching demo: giving real instruction before asking for anything proves the wedge ("we teach, they sell materials") in the one place it can be felt, not just asserted.
- The instructive miss: a wrong answer here is built to feel like learning, not failure — the amber panel and the distractor note turn the sting into "oh, that's why," which is the pull of a good tutor and the hook to continue.
- Honesty: "Not scored" is stated plainly. This audience distrusts fake stakes; telling them it doesn't count makes them answer truthfully and trust the rest.

**Drop-off prevention**
- The CTA is disabled until they answer, then becomes the forward action — no dead-end screen, no "now what."
- One question only. We resist showing two. The hook proves the level; the diagnostic (Step 2) does the volume.
- Amber, not red, on a miss — protects the ego of a proud tradesperson so a wrong answer pulls them forward instead of pushing them out.

**Implementation note**
- File: `src/modules/onboarding/components/steps/hook-question-step.tsx` (`HookQuestionStep`). Once Step 0 carries the chosen `FunnelPaper`, replace `getFunnelQuestion(targetClass)` with a direct `FUNNEL_QUESTIONS[paper]` lookup so the engineer sees the exact paper they chose (e.g. 3B1 sees the refrigeration question, not the generic 3A1). Update the eyebrow to read `${question.paper} · Real exam question` (already wired). Add the persistent teaching-close line as a third `<p>` inside the existing feedback `motion.div`. Keep `OptionGroup`/`OptionButton` and the `correct`/`wrong` state logic as-is — the data already supplies `explanation` and `distractorNotes` per paper. These remain illustrative/unverified per the file header; do not write them to the questions table.

---

### Step 2 — The Diagnostic (Framing + Questions)

**Emotional state on arrival**
- Warmed up but watching for manipulation. They just felt the level and the teaching. Now they're asked to answer ten more — and the cynical part wonders "is this just so they can tell me what they were always going to tell me?"
- Willing to invest a few minutes if the reason is honest. This audience will do real work; they will not tolerate theatre dressed up as personalization.

**Psychological goal**
- Frame the ten questions honestly: this is calibration of where you stand, not a personalization engine. The path covers every SOPEEC objective for your paper regardless — the diagnostic tells *you* where your gaps are and gets you invested in finding out.
- Build investment through effort (the IKEA / sunk-cost effect, used ethically): ten answered questions create ownership of the result and momentum into the path.
- Keep teaching on every question, so the diagnostic itself delivers value — they leave knowing ten real things, not just a score.

**Exact copy**

> Eyebrow: WHERE YOU'RE STARTING

> Headline (name woven in): Ten questions, Dave. Let's find your gaps.

> Subhead: This isn't a test you pass or fail. It shows you — and me — which 3A1 objectives are solid and which need work, so you don't waste a study hour.

> Honesty framing line (small, under subhead — Callout neutral): Straight talk: your path covers every 3A1 objective either way. The diagnostic doesn't shorten it — it's here so you walk in knowing where you stand instead of guessing.

> Progress label (mono): Question 3 of 10

> Reveal heading — correct: Correct — that objective's solid.
> Reveal heading — wrong: Not quite — and that's useful. Here's the gap.

> Reveal label — explanation: Why the correct answer is right:

> Reveal label — distractor: Why your choice is a common mistake:

> Button — mid-diagnostic: Next question
> Button — final question: Build my path

> Reassurance microcopy (persistent, footer area): Answer honestly. A wrong answer here saves you a wrong answer in the exam hall.

**Visual treatment & animation**
- Keep the one-question-at-a-time flow with the `ProgressBar` and the "Question N of 10 / NN%" mono labels — visible progress is the goal-gradient engine. Each question slides in with the existing `AnimatePresence mode="wait"` horizontal transition (`x: 24 → 0`, exit `x: -24`, `duration: 0.28`).
- Per-question feedback uses the same success/amber left-border panel and `itemVariants` rise as the hook step, so the teaching feel is continuous across the funnel.
- Add the honesty-framing line as a `Callout` (neutral) directly under the subhead on the first question only — it sets the contract once, then gets out of the way (progressive disclosure).
- ProgressBar fill and stagger all reduced-motion-safe via `useReducedMotionSafe`.

**The trigger & why it works on THIS audience**
- Radical honesty as a trust trigger: by stating "everyone gets the same path — this doesn't shorten it," the product refuses the fake-personalization move this audience has learned to smell. Admitting the limit makes every other claim more believable.
- Ethical sunk-cost / investment: ten answered questions create ownership. Having found their own gaps, the engineer wants the tool that closes them — the commitment is theirs, not sold to them.
- Goal-gradient: the `ProgressBar` and "N of 10" counter pull them to completion; the closer the bar gets to full, the higher the completion rate.
- Value in the wait: because every question teaches, the diagnostic is never dead time — they learn while we calibrate, which is how a good tutor runs an intake.

**Drop-off prevention**
- Ten is stated up front ("Ten questions") so there's no "how long is this?" anxiety; the counter confirms the finish line is close.
- The honesty line pre-empts the "is this rigged?" objection that would otherwise cause silent abandonment from the most skeptical (and highest-intent) users.
- Forward button is disabled until they answer, then advances — no stalls. The "Back" affordance only appears on question 1, so they can retreat to the hook without losing the diagnostic mid-stream.
- Amber-not-red on misses keeps a string of wrong answers from feeling like failure and triggering an exit.

**Implementation note**
- File: `src/modules/onboarding/components/steps/calibrate-step.tsx` (`CalibrateStep`). Pulls from `DIAGNOSTIC_QUESTIONS` in `src/modules/auth/diagnostic` and uses `isCorrect` + `scoreDiagnostic` (wrap, never replace — answers still flow to `onComplete` as `DiagnosticAnswer[]`). Add the one-time honesty `Callout` rendered only when `index === 0`. Keep `ProgressBar`, `OptionGroup`/`OptionButton`, the per-question `explanation`/`distractorNotes` feedback, and the `stepIndex={3}` shell. Update the headline/subhead strings to the copy above; weave `firstName` as the existing code already does. The diagnostic does not alter the path — preserve that behaviour so Step 3's "ready to begin" line stays honest.

---

### Step 3 — The Processing Moment (3.5s)

**Emotional state on arrival**
- Spent and slightly proud. They just answered ten real questions and learned from each. There's a beat of "okay — so what's the verdict?"
- Primed for a payoff. The brain that just did work expects something to have happened with that work. A blank or instant jump feels cheap and breaks the momentum built across Steps 1–2.

**Psychological goal**
- Honour the work with a brief, honest processing beat (the labor-illusion effect, used truthfully): the system genuinely is assembling their path against their answers, so the 3.5 seconds is earned, not theatrical.
- Convert effort into anticipation, then relief — the green check is the emotional peak before the path reveal in Step 4.
- Resolve the "verdict?" tension with a confident, non-scoring statement: you're ready to *begin*, not graded.

**Exact copy**

> Phase 1 heading (over the wave): Building your 3A1 path…

> Scrolling status lines on the wave (cycle through, ~0.9s each, honest to what's happening):
> Line 1: Reading your ten answers.
> Line 2: Mapping them against every 3A1 objective.
> Line 3: Weighting by how the real exam distributes its questions.
> Line 4: Ordering your path — foundations first, hardest weightings where they matter.

> Phase 2 result headline (after green check): Path ready.

> Result subline (name + paper): Here's where you stand, Dave — and the route to your 3A1.

> Result body: Your path covers every SOPEEC objective for 3A1, built foundations-first and weighted toward what the exam actually tests. No guessing what to study next — ever.

> Button: See your path →

**Visual treatment & animation**
- Keep the existing two-phase `AnalyzingStep`: Phase 1 the horizontal indigo gradient wave (`linear-gradient #818cf8 → #7c3aed → #818cf8`, `x: -100% → 160%`, `repeat: Infinity`, 1.4s) for 3.5s; Phase 2 the result with the spring-scale `CheckCircle` in `text-success`.
- Replace the single static "Analyzing your diagnostic…" label with the paper-specific "Building your 3A1 path…" heading plus the four scrolling status lines beneath the wave. Each line cross-fades (reuse `itemVariants` fade/rise) on a ~0.9s interval so all four show across the 3.5s window — each line states something the system is genuinely doing.
- The green check enters with the existing spring (`stiffness: 300, damping: 20, delay: 0.1`); headline and body rise with the existing `opacity/y` transition. Under `useReducedMotionSafe` the wave and scroll are skipped, the result shows immediately, and the CTA still requires a click — no auto-advance.

**The trigger & why it works on THIS audience**
- Earned wait / labor illusion done honestly: this audience punishes fakery, so the status lines describe real work (reading answers, mapping objectives, applying the exam weighting). The wait reads as competence, not stalling — and it's true, which is the only version that survives this crowd.
- Peak-end design: the green check is the engineered high point of the whole funnel, placed right before price is ever mentioned. They feel the shift from "I have gaps" to "I have a route" before being asked to pay.
- Closure of the Zeigarnik loop opened at the diagnostic: ten answered questions created an open loop ("what does it mean?"); "Path ready." closes it with relief, and "See your path" immediately opens the next.
- Non-scoring confidence: "ready to *begin*" sidesteps any pass/fail verdict the diagnostic can't honestly give, keeping the claim true while still feeling like a payoff.

**Drop-off prevention**
- 3.5s is long enough to feel substantial, short enough not to bore — and the four moving status lines hold attention so the wait never feels empty.
- The result is unambiguously positive and forward ("Path ready" → "See your path"), so there's no moment of "did I do badly?" that could cause a bounce.
- Reduced-motion users get the result instantly with no penalty; no user is auto-advanced past the payoff — the CTA click preserves agency.

**Implementation note**
- File: `src/modules/onboarding/components/steps/analyzing-step.tsx` (`AnalyzingStep`). Keep the 3500ms `setTimeout` phase switch and both phases. Change `targetClassName` to a paper-aware label so the heading, subline, and body read the paper code (e.g. "3A1") instead of a class name — thread `selectedPaper` from `OnboardingFlow` down as the prop. Add the four scrolling status lines in `WavePhase` driven by a small index timer (cleared on unmount), each cross-fading via the onboarding `itemVariants`. Update the result strings in `ResultPhase` to the copy above. Preserve the `reduced` branch exactly (instant result, CTA still gates). The diagnostic still does not change the path — keep the "ready to begin" framing honest.

**⚠ Build-reality check — verified against the current code. Read before implementing Steps 4–7:**

- **Paper-level data does not exist.** The model is `ClassLevel` ('3rd', '4th') with `CLASS_LABEL` ('3rd Class') and `getClassCurriculum(ClassLevel)`. There is NO 3A1/156-objective data source. The draft's literal "3A1, 156 objectives" copy is unsupported by current data. Per the TRUTH PRINCIPLE and FACTS sheet (which require the funnel to become paper-specific and ExamSelect to become 6 paper cards), paper-specific copy is the target — but every place it depends on a paper code + per-paper curriculum must be built first, with an honest class-level fallback in the meantime. Never hardcode an objective count (e.g. "156 objectives"); template it from data.
- **No exam-date input is collected** anywhere; `targetDate` is read-only in the flow and only set from profile. Step 5's date field is genuinely new — flag it.
- `RevealStep.onContinue(hoursPerWeek)` takes only hours (no examDate) today; `PriceStep` takes `targetClassName` not a paper code.
- `PRICES_CAD`: ALL_ACCESS_ANNUAL = 1188 (exists), MONTHLY 149, EQUIV 99 — confirmed.
- `validateTargetDate` / `estimatePace` / `computePacing` exist; `PACE_HOURS` is intense:12 / sustainable:6 (the draft's reconciliation note is accurate and must stay).
- "54%" thermo is on the FACTS sheet — keep.

### Step 4 — The Path Reveal

**Emotional state on arrival**

- They just watched a 3.5-second processing animation and read "Diagnostic complete." They are leaning in. They spent 10 questions plus one hard exam-style problem to get here. The open loop is loud: *what now?*
- They are still skeptical. They have seen "personalized plan" theatre before. This screen has to read as *their* paper, not a template, or the goodwill drains.
- They are thinking in one paper, not a class. Someone who picked 3A1 is thinking "thermodynamics and steam, exam in the spring." The screen must say 3A1, never "your 3rd class."

**Psychological goal**

- Turn the vague decision ("I might study") into a concrete, finite, visible object: a route with a fixed number of stops that ends at "Exam Ready."
- Fire goal-gradient and endowed progress — make the finish line look reachable and make the first stop feel already started.
- Earn the right to ask for a pace commitment on Step 5 by making the destination real first.

**Exact copy** (all blockquotes)

> Eyebrow (`Eyebrow`, mono uppercase):
> STEP 4 OF 7 · YOUR ROUTE

> Primary headline (first name when known; `{paper}` is the paper code, e.g. 3A1):
> This is your route to {paper}, {firstName}.

> Primary headline (no first name):
> This is your route to {paper}.

> Subhead (counts pulled from data — `{chapters}` and `{objectives}`, never hardcoded):
> {chapters} chapters. {objectives} objectives. The exact ground SOPEEC tests on {paper} — in the order that builds.

> Route caption (mono label, under the SVG route):
> EVERY STOP. NOTHING SKIPPED. YOUR TUTOR AT EACH ONE.

> Thermo weighting callout (3A1 only — `Callout tone="amber"`):
> 54% of 3rd-class questions are thermodynamics. Half your route is the half the exam weights heaviest. Your time gets weighted the way the exam weights its marks.

> First-node label (starting chapter node):
> START HERE

> Final-node label (exam-ready star node):
> EXAM READY

> Endowed-progress line (small, status region under the route):
> Your diagnostic is done. Chapter 1 is open and waiting.

> Reassurance microcopy (mono label, under the route):
> Built on the SAIT and PanGlobal curriculum — the same syllabus your exam is written from.

> Primary button:
> Set my pace →

> Secondary text link (low emphasis, below the button):
> Show me what's in each chapter

**Visual treatment & animation**

- Reuse the existing `HorizontalRoute` SVG in `reveal-step.tsx` (lines 158–279) verbatim in geometry — the subway-map track, numbered circle nodes, the star "Exam Ready" node. The animation is already strong; this redesign reframes copy and sequencing around it, it does not rebuild the SVG.
- Line draw: the accent track `motion.path` draws left→right over `LINE_DURATION = 1.5` with `ease: 'easeOut'` (lines 202–213). Nodes pop in sequentially via the per-node `delay = (i / (N-1)) * LINE_DURATION` spring at `stiffness: 300, damping: 20` (lines 219, 235–239). Either align that spring with the shared `SPRING` / `milestoneVariants` (`stiffness: 260, damping: 24` in `motion.ts` lines 25, 46–49) for system coherence, OR keep 300/20 as a documented, intentionally snappier route-specific spring. Pick one and write it down — do not leave it undocumented.
- The first chapter node should land in `--color-accent` with a one-frame brighter pulse so it reads as "already begun" (endowed progress). The final star node already uses `--gauge-good`, `strokeWidth 2`, `R_LAST 20` (lines 231, 175) — it is the biggest, heaviest stop, so the eye lands on the destination last, exactly when the headline says "Exam Ready."
- Dark hero context (#0F172A), amber accent track, indigo glow behind the final node only — the glow is a destination cue, not decoration.
- Section enter: wrap the section in `stepVariants` (`enter` staggers children at 60ms via `staggerChildren: 0.06`, `motion.ts` line 33) so eyebrow → headline → subhead → route → callout → button rise in reading order. Note: the current `RevealStep` wraps only in a plain `opacity` fade (lines 59–63) and uses `itemVariants` piecemeal — switch the section wrapper to `stepVariants` for the staged cadence.
- The thermo callout fades in *after* the route finishes drawing (delay ≈ `LINE_DURATION + 0.2`) so the "54%" lands as a payoff, not noise during the draw.
- Full `useReducedMotionSafe()` support: route renders with `pathLength: 1` and nodes at `scale: 1, opacity: 1` instantly (lines 208, 233); callout and copy appear without rise. Already wired — preserve it.

**The trigger & why it works**

- **Goal-gradient effect:** a fixed, countable route ("{chapters} chapters, {objectives} objectives") with a visible end makes the work feel finite. Engineers respond to bounded, specified scope — give the count, never "comprehensive coverage."
- **Zeigarnik effect:** the diagnostic opened a loop; the route is the first half of closing it. "Chapter 1 is open and waiting" keeps the loop open *toward action* instead of resolving it (which would let them leave).
- **Endowed progress:** the diagnostic counts as a started route. People who feel they have already begun continue at far higher rates. "Your diagnostic is done" reframes steps 1–3 as progress, not a quiz.
- **Specificity = trust:** "54% of 3rd-class questions are thermodynamics" is checkable against the SOPEEC blueprint. A skeptic who can verify one claim extends provisional trust to the next.
- **Paper-specificity defeats the "generic global platform" objection:** naming 3A1, the real objective count, and the Canadian SAIT/PanGlobal curriculum signals this was built for *his* exam, not retrofitted. That is the wedge.
- **Confident, not arrogant:** every line is a flat checkable fact — chapter count, objective count, weighting, source. No adjectives, no "best route." The guard stays down.

**Drop-off prevention**

- The route must render even with no seeded catalog. `getRevealData` (`reveal-data.ts` lines 100–164) already falls back to a diagnostic baseline (`awaitingContent`), and `getClassCurriculum` returns real chapters per class — the screen is never empty. Never show a spinner here; the route IS the reward for finishing the diagnostic.
- "Show me what's in each chapter" gives the deep-reader a way to satisfy skepticism *without leaving* — expand chapter titles inline (accordion), do not navigate away.
- Keep the primary button bottom-anchored and thumb-reachable (Fitts's Law) so the screen reads as one decision: continue.
- Do not introduce price here. Pace (Step 5) is the low-cost, high-investment commitment that must precede the ask.

**Implementation note**

- **Honest data-gap flag — escalate to the orchestrator before building.** The funnel must become paper-specific (4A/4B/3A1/3A2/3B1/3B2), but the current model is class-level: `RevealData` carries `targetClass: ClassLevel` and `className` ("3rd Class"), and `getClassCurriculum(ClassLevel)` returns class chapters — there is **no paper code and no per-paper curriculum (chapter/objective counts) in the data today**. Two required contract changes: (1) add a paper dimension (`PaperCode` + per-paper curriculum) feeding `RevealData`, and (2) until that lands, the `{paper}` token must fall back to the class label and the `{objectives}` count must come from `getClassCurriculum(...).totalObjectives` — **never hardcode "156 objectives" or "12 chapters."** Do not ship literal paper-specific counts the data cannot back.
- **Split the current component.** `RevealStep` (`reveal-step.tsx`) today does BOTH the route and the pace slider. Split it:
  - New `path-reveal-step.tsx` (`PathRevealStep`) — owns `HorizontalRoute` (lift lines 158–279), the framing copy, the thermo callout, the "Set my pace →" CTA. Props `{ data: RevealData }`. Calls `onContinue()` with no pace argument.
  - New `pace-step.tsx` (`PaceStep`) — owns presets + slider + live date (Step 5).
- Pull `chapters.length` and `totalObjectives` from `getClassCurriculum(data.targetClass)` (already imported, `reveal-step.tsx` lines 8, 49–50). Render the thermo callout only when `data.targetClass === '3rd'` (paper 3A1).
- Change the eyebrow from "Step 3 of 5" (current line 67) to "STEP 4 OF 7" via the `Eyebrow` component. `OnboardingFlow` owns the step index — there is no central step counter today (each step hardcodes its own "Step N of 5"); add one and update the total once, not per-step.
- Keep `useReducedMotionSafe()` and reuse the shared `itemVariants` / `stepVariants` from `motion.ts`.

---

### Step 5 — Pace Commitment

**Emotional state on arrival**

- The destination is real now (they saw the route). The question shifts from "is this for me?" to "can I actually do this?" That is a planning emotion — they are mentally checking their shifts, their family, their exam date.
- This is the first moment the funnel asks *them* for something true about their life: hours, exam date. Done right, it feels like a colleague helping plan. Done wrong, it feels like a form.
- A real exam date is sitting in their head. They want to know: does my pace land me ready *before* the exam, or am I kidding myself?

**Psychological goal**

- Turn the route into a dated, personal commitment: "ready by [date]" against "my exam is [date]." Make the plan a promise to a real exam, not a vague intention.
- Use honest pacing to build trust: if their date is too soon, say so and propose a real one. A platform that tells the truth about timelines is one they will believe about everything else.
- Build consistency pressure (they chose hours, they entered a date) so the price reveal lands on someone already committed to a plan.

**Exact copy** (all blockquotes)

> Eyebrow:
> STEP 5 OF 7 · YOUR PACE

> Primary headline:
> When are you writing {paper}?

> Subhead:
> Give me your exam date and how many hours a week you've got. I'll tell you — straight — whether the math works.

> Exam-date field label:
> My {paper} exam date

> Exam-date helper microcopy (under the field):
> Not booked yet? Put your best guess. You can change it any time.

> Pace preset card — Steady (title + sub):
> Steady · ~4 hrs/week
> A few sessions a week, around your shifts.

> Pace preset card — Focused (title + sub):
> Focused · ~7 hrs/week
> An hour most days.

> Pace preset card — Intensive (title + sub):
> Intensive · ~12 hrs/week
> Date's close and you're going hard.

> Slider label (live, `{hrs}` from slider value):
> {hrs} hrs/week

> Slider range caption (mono):
> 2 – 20 HRS

> Live result — pace lands BEFORE the exam date (`Callout tone="amber"`, `aria-live="polite"`; `{hrs}`/`{date}`/`{buffer}` computed):
> At {hrs} hrs/week, you're exam-ready by {readyDate} — about {buffer} weeks before your exam. That buffer is where the spaced-repetition review locks it in.

> Live result — no exam date entered yet (`Callout tone="amber"`):
> At {hrs} hrs/week, you're exam-ready in about {weeks} weeks. Target date: {readyDate}.

> Live result — pace finishes AFTER the exam date (`Callout tone="amber"`, honest warning):
> Straight talk: at {hrs} hrs/week you're ready in {weeks} weeks — that's after your exam date. Two honest fixes: give it more hours a week, or move your exam to {proposedDate}. Either way you sit it ready, not hoping.

> Honest-floor note (shown only when the grind floor — not the slider — is the binding constraint; `{floorWeeks}` from data):
> {paper} takes real time to pass properly — about {floorWeeks} weeks minimum even full-out. More hours past that won't shortcut the work, so we won't pretend it does.

> Reassurance microcopy (under the result):
> This plan adjusts as you go. Miss a week and the schedule reflows. Nothing here is a contract — it's a map.

> Primary button:
> Lock in my plan →

> Secondary text link:
> ← Back to my route

**Visual treatment & animation**

- Three preset cards in a `role="radiogroup"` (Steady / Focused / Intensive) — reuse the existing card pattern from `reveal-step.tsx` lines 98–118: accent border + `accent-soft` + `shadow-soft` when selected, focus-visible ring on the accent. Large thumb targets (Fitts's Law), one tap.
- The hrs/week slider (`type="range"`, min 2, max 20, `accent-accent`) is already built (lines 121–138). Dragging it deselects the preset visual unless the value matches a preset's hours.
- An **exam-date input** is the new element: a native date field above the presets, labelled "My {paper} exam date." On change it drives the buffer math in the live callout.
- Live result `Callout tone="amber"` with `role="status" aria-live="polite"` (already present, line 141). It recomputes on every slider drag and date change. The number that changes (weeks, date) gets a fast count/cross-fade via `useCountUp()` so the engineer *sees* the plan respond — immediate feedback is the flow-state hook.
- The "too soon" state is visually identical (still amber, never red) — we are advising a colleague, not throwing an error. The warning is in the words, not alarm color. This holds the no-shame principle.
- Section uses `stepVariants` enter; the result callout updates in place (no re-mount) so it reads like a live instrument readout, consistent with the gauge-dial brand language.
- `useReducedMotionSafe()`: the count-up resolves instantly to the final number; the callout swaps text without animation.

**The trigger & why it works**

- **Commitment & consistency (Cialdini):** entering a real exam date and choosing hours is a public-to-self commitment. Having committed to a dated plan, the engineer reads the paid plan as "the tool for the plan I just made," not a fresh decision.
- **Goal-gradient with a deadline:** "ready by {readyDate} — about {buffer} weeks before your exam" makes the finish line concrete and gives a margin that feels like competence, not luck. The buffer framing ("where spaced repetition locks it in") ties the date to the product's actual mechanism.
- **Honesty as a trust lever:** the "too soon" warning is the single most converting moment in this step. A skeptical, previously-burned engineer has never seen prep *tell them no*. A platform that says "that timeline won't work, here's the real one" earns the credibility every competitor's marketing forfeits. This is the burned-before audience's exact unmet need.
- **Loss-aversion, ethically:** the cost of a too-soon date is the $165 re-exam plus months of delay (established in Step 6). We don't shame; we offer two honest fixes. Agency, not fear.
- **Self-efficacy without a fake stat:** the Focused default ("An hour most days") gives a defensible, achievable middle without claiming "the pace most people pass on" — we have no pass-rate data, so that claim is banned. The default still signals "this is normal and doable."

**Drop-off prevention**

- Exam date is **optional**. The "no date" callout works without it. Never block "Lock in my plan →" on a missing date — most candidates have not booked yet, and a required field here loses them.
- Default the slider to 7 (Focused) and pre-select that card (matches current `useState(7)`, line 47) so the screen has a sensible answer before they touch anything — no blank state.
- The "too soon" state must never feel like rejection. It always offers a forward path (more hours OR a later date) and the button stays enabled — they proceed with either honest option.
- Keep "← Back to my route" available; some will re-check the route before committing. Going back must preserve their slider/date state.
- Bottom-anchored primary button, thumb-zone, one primary action (Hick's / Fitts's).

**Implementation note**

- Create `pace-step.tsx` (`PaceStep`) from the pace half of `reveal-step.tsx` (lines 88–152): the `PRESETS` array (lines 26–30), the radiogroup, the slider, the live `Callout`.
- **Replace the simplified formula** at lines 52–56 (`Math.ceil(studyHours / hoursPerWeek)`, floored) with the honest pacing engine in `pacing.ts`: `addWeeksIso`, `daysBetween`, and especially `validateTargetDate(input, targetDate)` for the buffer / too-soon logic. The engine returns `proposedDate`, `proposedWeeks`, and an honest `message` (lines 152–198) — wire those directly into the three callout states; prefer the engine's `message` over re-deriving copy. **Contract reconciliation — flag to the orchestrator before changing `pacing.ts`:** the engine's `PACE_HOURS` is `intense: 12` / `sustainable: 6` (lines 23–26), but the UI presets are Steady/Focused/Intensive at 4/7/12. Either map the slider value through `remainingHours` + `GRIND_FLOOR_WEEKS` (lines 108–114, 39–48) so any hours value works, or extend `PACE_HOURS` to three named paces. Do not silently diverge the two.
- The pacing engine consumes `readiness` (0–100) from `RevealData`; `getRevealData` already computes it honestly (real engine when seeded, diagnostic baseline otherwise — `reveal-data.ts` lines 118–146). Feed `data.readiness`, not a fresh estimate.
- **Exam-date is net-new to the funnel.** Today `targetDate` is held read-only in `OnboardingFlow` (`const [targetDate]`, line 81) and is only ever populated from the profile in `getRevealData` (line 106); the funnel never collects it. Add an `examDate` state to `OnboardingFlow`, set it from this step, and change `onContinue(hoursPerWeek)` (current signature, lines 44, 126–129) to `onContinue(hoursPerWeek, examDate)` so the price step can show the real `weeksToReady`. Persist `examDate`, `studyPace`, and `hoursPerWeek` at Step 7 via `createAccountFromFunnel`; until then hold them in `OnboardingFlow` state.
- Reuse `GRIND_FLOOR_WEEKS` for the honest-floor note; `floored: true` from `estimatePace` (line 128) is the exact flag to gate that copy.

---

### Step 6 — The Price Reveal (Two Cards)

**Emotional state on arrival**

- They have a route and a dated plan. They are the most committed they will be in the whole funnel. They are also bracing — they know the ask is coming and the skeptic re-arms: "here's where they get me."
- They carry a live anchor already: the $600+ textbook they have priced, maybe the ~$2,400 to do a full 3rd class the incumbent's way. The number on this screen gets judged against those, and against the raise a 3rd-class ticket pays.
- They want a reason to believe the price is *fair*, not a reason to feel pressured. Pressure loses this audience instantly.

**Psychological goal**

- Make the price feel small against three real, checkable numbers: the $600+ textbook, the $165 re-exam, and the $12,000–$18,000/yr raise. Anchor high, present low, let the math persuade.
- De-risk completely: first lesson free, no credit card, cancel anytime, access until you pass. Remove every reason to say "not yet."
- Keep one primary action and make Full Access the calm, obvious choice — without a dark pattern.

**Exact copy** (all blockquotes)

> Eyebrow:
> STEP 6 OF 7 · YOUR PLAN

> Primary headline (dated, from Step 5; `{weeks}` and `{paper}`):
> You're {weeks} weeks from your {paper} ticket. Here's what it costs to get there.

> Subhead (the anchor, stated flat):
> The PanGlobal textbook for one paper is $600 and up. It hands you the material and wishes you luck. This teaches you.

> Free card — label:
> FREE

> Free card — price:
> $0

> Free card — price sub:
> No credit card

> Free card — feature list:
> Your first full lesson — the real thing, not a preview
> Your route and dated plan, saved
> Your diagnostic results

> Free card — button:
> Start free →

> Full Access card — top badge (`Badge tone="amber"`):
> ACCESS UNTIL YOU PASS

> Full Access card — label:
> FULL ACCESS

> Full Access card — price (monthly default):
> $149 /month

> Full Access card — price (annual toggle on):
> $99 /month

> Full Access card — annual sub (shown when annual on, tone success; `{annual}` and `{saved}` computed):
> Billed annually — $1,188/year. Saves $600 vs monthly.

> Annual toggle label:
> Pay yearly ($99/mo) — save $600

> Full Access card — feature list:
> 227 guided lessons — built so each one makes the next one stick
> 2,927 original questions — every wrong answer tells you the exact misconception, not just "incorrect"
> Your tutor — knows which lesson you're on, knows your weak spots, explains the concept you're missing. 150 questions a day, any hour.
> Full exam simulation — 100 questions, 3 hours, weighted to the real SOPEEC blueprint, open-book code lookup included
> A readiness score that's a prediction, not a progress bar — when it says ready, you're ready
> Spaced repetition that schedules each review the moment a concept is about to slip

> Full Access card — button:
> Start learning →

> The math line (under both cards, `Callout` neutral):
> Re-writing in Alberta is $165 plus months of delay and the wages you lose waiting on the ticket. A 3rd-class earns $12,000 to $18,000 a year more than a 4th. A year of Full Access is $1,188.

> Credential note (small, honest, under the math):
> Built by a 4th-class power engineer studying for his 3rd. Reviewed by a 1st-class chief engineer — he found nothing wrong and said the AI teaches it better.

> Risk-reversal footer (centered, mono label):
> First lesson free. No credit card to start. Cancel anytime. Access until you pass.

**Visual treatment & animation**

- Keep the existing two-card layout from `price-step.tsx`: Free (ghost CTA) left, Full Access (`border-2 border-accent` + the `shadow-[0_0_0_4px_var(--color-accent-soft),0_4px_24px_rgba(99,102,241,0.15)]` indigo glow) right; stacked on mobile with Free on top (lines 67–159).
- **Change the top badge** from "MOST POPULAR" (line 105) to "ACCESS UNTIL YOU PASS." The current badge is a social-proof claim we cannot substantiate — we have no user counts to cite — and is therefore banned. The guarantee is true, ownable, and far stronger for this audience. This is a truth-principle fix, not just polish.
- Annual toggle: keep the existing `role="switch"` (lines 122–144). When on, the price count-changes 149→99 via `useCountUp()` and the green "Saves $600 vs monthly" line fades in (`itemVariants`). Default OFF (monthly) so the headline number is the honest standard price, not a discount-anchored one.
- Feature checks: Free uses muted checks; Full Access uses `--color-success` checks (already wired, lines 81, 149) — green reads as "yes, included."
- The math `Callout` and credential note enter last, after the cards, via `stepVariants` stagger — the anchors land as the closing argument, not upfront pressure.
- The indigo glow on the Full Access card is the only strong visual emphasis on screen — deference everywhere else (Apple HIG). The eye goes to the recommended choice without a flashing arrow.
- `useReducedMotionSafe()`: price swaps instantly on toggle, callouts appear without rise.

**The trigger & why it works**

- **Anchoring:** the screen opens against $600+ (textbook) and closes against ~$2,400 (full incumbent 3rd class) and the $12,000–$18,000 raise. $1,188/year sits between a sunk textbook cost and a five-figure raise — the price reads as the cheapest number in the engineer's own cost stack.
- **No decoy, on purpose:** we use a true Free tier, not a fake "bad middle option." The Free card removes risk; it does not manipulate. This audience detects and punishes decoys.
- **Risk reversal kills the main objection:** "burned before by prep that didn't help" is answered by "first lesson free, no credit card, cancel anytime, access until you pass." No money is at risk to find out if it works — the exact antidote to their fear.
- **Loss-aversion, honestly framed:** "$165 plus months of delay and lost wages" makes the cost of *not* preparing properly concrete and larger than the subscription — with no invented pass rate and no shaming.
- **The credential note converts skepticism into trust:** "4th-class studying for his 3rd" is the honest credential the brief insists on — it makes the founder a *peer*, not a vendor. "1st-class chief reviewed it, found nothing wrong, said the AI teaches it better" is a real, checkable endorsement from the highest credential in the trade. That one line beats any star badge for this audience.
- **Specificity throughout:** every feature line is a number or a capability, never an adjective (227; 2,927; 150/day; 100 questions / 3 hours; SOPEEC blueprint weighting). The skeptic can verify each inside the product within minutes — and the free first lesson invites exactly that.

**Drop-off prevention**

- "No credit card to start" (already line 162) must stay visually prominent at the bottom and be true — both buttons route to account creation, neither asks for a card. The Free button is a real, full first lesson, not a teaser.
- Do not hide or visually starve the Free option — a dignified, present free path *increases* paid conversion here because it removes the fear of commitment; the engineer who starts free and sees the product converts later on evidence.
- Default monthly, not annual — leading with a "discount" makes the skeptic hunt for the catch. Show $149 as the honest price, then reveal the annual saving as a reward for looking.
- Never use a countdown, "spots left," or urgency theatre. This audience treats manufactured urgency as a lie and leaves. The only real urgency is their exam date, already established in Step 5.
- Both CTAs bottom-of-card, full-width, thumb-reachable.

**Implementation note**

- File: `price-step.tsx` (`PriceStep`). Pricing comes from `PRICES_CAD` (already imported, line 7): `ALL_ACCESS_MONTHLY` (149), `ALL_ACCESS_ANNUAL_MONTHLY_EQUIV` (99), `ALL_ACCESS_ANNUAL` (1188 — confirmed in `contracts/constants.ts` line 67). **Do not hardcode "$1,188" or "save $600"** — surface the annual figure from `PRICES_CAD.ALL_ACCESS_ANNUAL` and compute the saving as `ALL_ACCESS_MONTHLY * 12 − ALL_ACCESS_ANNUAL` so it stays correct if prices change. The current card hardcodes "save $600/year" (lines 117, 142) — replace with the computed value.
- The $600 / $2,400 anchors come from `INCUMBENT_PRICE_PER_PAPER_CAD` (600) and `INCUMBENT_THIRD_CLASS_CAD` (2400) in `modules/payments/pricing.ts` (lines 23, 30) — import them; do not inline the numbers.
- Replace the `MOST POPULAR` badge string (line 105) with `ACCESS UNTIL YOU PASS`.
- Update `FREE_FEATURES` / `PAID_FEATURES` (lines 21–34) to the copy above. The tutor bullet must avoid "chatbot/AI-powered" — describe what it does; tighten the current "Your adaptive tutor — available at every step, knows what you're studying" (line 30) to the "knows which lesson you're on, knows your weak spots, explains the concept you're missing. 150 questions a day, any hour" version.
- Update the eyebrow to "STEP 6 OF 7 · YOUR PLAN" (current line 57: "Step 4 of 5"), and change the headline to consume `weeksToReady` + a paper code rather than `targetClassName` ("3rd Class"). **Paper-code dependency:** `PriceStep` today receives `targetClassName` (lines 38, 42) and `OnboardingFlow` passes `CLASS_LABEL[targetClass]` (line 221) — there is no paper code in props. Until the paper dimension exists (see Step 4 flag), the headline must fall back to the class label; do not print "3A1" the data cannot supply. `onSelectPlan('free' | 'paid')` already routes to Step 7 unchanged (lines 39, 131–134).

---

### Step 7 — Account Creation

**Emotional state on arrival**

- They have decided. They chose a plan (or chose free). The decision energy is spent; what remains is friction tolerance. Every extra field now is a chance to reconsider. The job is speed and reassurance, not persuasion.
- Free-path engineers feel "let me just see it." Paid-path engineers feel "okay, let's go." Both want to be *inside* the product, not filling a form.
- A flicker of the old skepticism: "is this where they spring a credit card, a verification wall, a sales call?" The screen must answer "no" before they ask.

**Psychological goal**

- Get them into `/learn` in the fewest keystrokes. Email + password, nothing else required.
- Make the account feel like the door is already open — "you're in" — not a gate. Verification happens but never blocks.
- Preserve the whole investment (route, plan, diagnostic) by attaching it to the new account, so the first thing they see in `/learn` is the plan they just built.

**Exact copy** (all blockquotes)

> Eyebrow:
> STEP 7 OF 7 · LAST STEP

> Primary headline (free path and paid path):
> You're in. Let's save your plan.

> Subhead (free path):
> Your route, your pace, and your diagnostic are ready in your study space. This just saves them to you.

> Subhead (paid path):
> Set a password you'll remember — it's how you get back to your lessons between shifts.

> Email field label:
> Email

> Email placeholder:
> you@example.com

> Password field label:
> Password

> Password placeholder:
> At least 8 characters

> Consent checkbox (default checked):
> Email me my study schedule and exam-countdown reminders. Useful only — unsubscribe in one click.

> Verification reassurance (under the form, mono label):
> We'll send a confirmation email. You don't have to wait for it — your first lesson opens the second you create your account.

> Primary button (free path):
> Open my first lesson →

> Primary button (paid path):
> Start studying →

> Privacy microcopy (small, under the button):
> Your data is yours. We follow PIPEDA. We never sell it.

> Existing-account line:
> Already studying with us? Sign in →

> Error microcopy (email taken):
> That email already has an account. Sign in instead → — your plan's waiting.

> Error microcopy (generic):
> That didn't go through. Check the email and try once more.

**Visual treatment & animation**

- Reuse `email-step.tsx` (`EmailStep`) structure: two `Input` fields (email, password), one consent checkbox, one full-width `Button size="lg"` (lines 68–107). Minimal, calm, no distractions.
- Section enters with a gentle rise+fade (`initial opacity:0, y:12 → y:0`, already lines 55–57) — a settling motion, the funnel exhaling. No celebration here; the celebration is `/learn`.
- Button shows `loading` state on submit (already wired, line 102) and is disabled until email is non-empty and password ≥ 8 chars (line 103). On success, redirect straight to `/learn` — no interstitial, no "check your email" wall (already wired, `onboarding-flow.tsx` line 162).
- The verification reassurance line sits directly under the form in muted mono — it answers the unspoken "will I have to verify before I get in?" at the moment it arises.
- `useReducedMotionSafe()`: the section appears without the rise. Already handled.
- Reinforce "you're already in" with the button verb — "Open my first lesson" / "Start studying," never "Submit" or "Create account." The action names the destination, not the form. (Current code uses "Create account →", line 105 — change it.)

**The trigger & why it works**

- **Friction minimization (Fogg behavior model):** at the tail of the decision, motivation is fixed and only ability matters. Two fields, no card, no verification gate — ability is maxed, so the behavior happens. Every removed field measurably lifts completion here.
- **Endowed progress, sealed:** "save your plan" frames the account as protecting work *already done*, not starting something new. People complete steps that preserve sunk investment far more reliably than steps that begin fresh effort.
- **"You're already in" reduces the gate feeling:** non-blocking verification means the account is a save action, not a checkpoint. The brief's design principle (enter the learning space immediately) is also the highest-converting choice — the door is open before they finish typing the password.
- **Trust close:** "Your data is yours. We follow PIPEDA. We never sell it." answers the Canadian engineer's privacy reflex with a checkable standard, not a vibe. It costs nothing and removes a real hesitation.
- **No dark pattern at the finish:** no pre-checked upsell, no card capture, no "are you sure you want to leave." The honesty that ran through the whole funnel holds to the last screen — which is what makes the engineer trust the product they are about to open.

**Drop-off prevention**

- **Never gate on email verification.** The verification email sends; access does not wait. The app shell shows a dismissible verify-banner later (per the existing comment, lines 16–19) — not here.
- **Never ask for a credit card on the free path** (and not on paid-start either, per the funnel design — billing is set up inside, after first value). The "no credit card" promise from Step 6 must hold or the funnel's trust collapses.
- Keep the consent checkbox **pre-checked but clearly opt-out** ("unsubscribe in one click") — value-first, honest, one tap to decline. Do not make consent a gate on the button (it is not today — `consent` defaults true, line 38, and is independent of the submit guard, line 103). Preserve that.
- State the password rule in the placeholder ("At least 8 characters", already line 86) so there is no surprise validation error mid-flow.
- The "email taken" error must be a forward path ("Sign in instead → — your plan's waiting"), not a dead end. A returning engineer hitting this should land in their existing account, not abandon.
- Single primary action, bottom-anchored, thumb-zone (Fitts's). Nothing competes with "Open my first lesson →."

**Implementation note**

- File: `email-step.tsx` (`EmailStep`); submission via `createAccountFromFunnel` in `actions.ts` (wired through `onboarding-flow.tsx` lines 140–170). Update the eyebrow from "Step 5 of 5" (line 61) to "STEP 7 OF 7 · LAST STEP", and the headings/subs/button verbs to the plan-saving, destination-naming copy above. The `plan: 'free' | 'paid'` prop already drives conditional copy (lines 40–45) — extend it to drive the button verb too (currently a single static "Create account →").
- `createAccountFromFunnel` must persist the funnel investment onto the new profile in one call. It already receives `firstName`, `targetClass`, `targetDate`, `diagnostic`, and `consent` (`onboarding-flow.tsx` lines 147–154); **it does not yet receive `studyPace`, `hoursPerWeek`, or the funnel-collected `examDate`** (the form sends `targetDate` from read-only state, not a funnel-entered date). Add those fields to the FormData and to the action so `/learn` shows "your plan" immediately and "save your plan" is a true statement. Verify the action actually writes them before shipping the copy.
- On success, redirect to `/learn` server-side (already done, line 162) — no client interstitial. The email-verification banner is the app shell's responsibility; do not add a waiting state here.
- Map the Supabase "user already registered" error to the forward "Sign in instead" copy via the `accountError` prop (already plumbed, lines 77, 138, 157–159) rather than a raw error string.
- Confirm the consent checkbox writes to `email_subscribers` (per the §8 data model) with the value-first default; honor PIPEDA — the privacy microcopy must reflect actual behavior (no data sale), so verify the implementation matches the claim before shipping.

---

## Part 3: The Emotional Arc

### Recognition

**The emotion:** "This is for me. Someone who writes these papers built this."

**Where it happens:** Homepage hero — `src/app/(marketing)/page.tsx`, `hero-entrance.tsx`, `hero-gauge.tsx`. The first 3 seconds before scroll.

**The trigger that creates it:**
- Paper-specific language in the first headline. An engineer thinks "I'm writing my 3A1 in March," not "I'm studying for my 3rd class." Naming the paper signals the builder knows the trade from the inside.
- The founder's real credential, stated flat: a 4th-class power engineer studying for his 3rd. The customer recognizes himself, not a marketing department.
- The signature `GaugeDial` (analog pressure gauge) on a dark `#0F172A` hero. A power engineer watches gauges all shift. The instrument is his world rendered as the interface.
- Concrete numbers over adjectives: 227 lessons, 2,927 questions. Specificity reads as "this person counted," which reads as "this person is real."

**What causes drop-off here:**
- Generic edtech framing ("master your certification") that sounds like a global platform retrofitted for Canada.
- Hype adjectives that trip the skeptic's filter — "best," "revolutionary." This audience distrusts marketing language on contact.
- Burying the SOPEEC paper structure under brand language, so the engineer can't tell in 3 seconds whether this is built for his exam.

**How to prevent it:**
- Lead with the paper and the SOPEEC system, not the brand name.
- State the builder's real credential in the hero or one scroll down — honesty disarms the skeptic faster than any claim.
- Use the `GaugeDial` with its "Illustrative sample" chip so the instrument reads as honest, not faked.

> Primary headline:
> Built for the engineer writing 3A1, by an engineer writing it too.

> Subhead:
> 227 lessons. 2,927 questions. Built by a 4th-class power engineer studying for his 3rd — the same exam you're writing.

**WHY this converts a skeptical Canadian power engineer:**
- He decides in 3 seconds whether a page is built for his exam or retrofitted for it. Naming 3A1 answers that before he scrolls.
- The honest credential disarms the skeptic faster than any superlative. He's been sold to by people who never wrote a paper; "studying for his 3rd" tells him the builder is in the same room.
- The gauge is his instrument, not a stock illustration — recognition is instant and pre-verbal.

**Implementation note:** Render the paper-specific headline in `hero-entrance.tsx`; the headline string should resolve from the selected/most-relevant paper, defaulting to 3A1. Keep the `GaugeDial` in `hero-gauge.tsx` with its "Illustrative sample" chip visible. Dark hero on `#0F172A`.

---

### Curiosity

**The emotion:** "Wait — what is this, actually? How is it different from a textbook?"

**Where it happens:** Homepage second fold (the wedge section) into the funnel entry — `page.tsx` body sections, then the first funnel step `exam-select-step.tsx` (ExamSelectStep), redesigned to 6 PAPER cards.

**The trigger that creates it:**
- The wedge stated flat: every competitor sells materials; this teaches. A $600 textbook never tells you when you're wrong or why.
- Six paper cards (4A, 4B, 3A1, 3A2, 3B1, 3B2) instead of five class cards. The engineer sees his exact paper and clicks it — the platform speaks his unit of work.
- A concrete, checkable difference: "150 questions a day with a tutor that knows which lesson you're on" — what it does, not what it is.

**What causes drop-off here:**
- Vagueness. "Adaptive learning" means nothing to a skeptic; he needs the mechanism.
- Too many choices on the select screen (Hick's Law) — five classes when he wants one paper.
- Feature lists that read as a brochure instead of a difference he can verify.

**How to prevent it:**
- Replace every adjective with the number or the mechanism. Describe the tutor by what it does.
- Make the paper card the single obvious next action — one tap to his exam.
- State the wedge as a fact, not a boast: materials vs. teaching.

> Wedge headline:
> Every competitor sells you materials. This one teaches.

> Wedge body:
> PanGlobal sells you a $600 textbook and a stack of practice questions. Then you study alone and hope it sticks.

> Wedge mechanism line:
> Here you get 150 questions a day from a tutor that knows which lesson you're on, knows your weak spots, and explains the exact concept you're missing.

> ExamSelectStep prompt:
> Which paper are you writing?

> ExamSelectStep card labels:
> 4A · Applied Mechanics — 4B · Applied Science — 3A1 · Thermodynamics & Steam — 3A2 — 3B1 — 3B2

**WHY this converts a skeptical Canadian power engineer:**
- "This teaches" is a claim he can test in the next thirty seconds — and the funnel proves it immediately. He's curious because the claim is checkable, not because it's loud.
- Six paper cards say the unit of work is the paper, the way he thinks about it. A platform that lists classes doesn't know how he writes the exam.
- Describing the tutor by what it does ("knows which lesson you're on") sidesteps the "just a chatbot" reflex — there's nothing to dismiss, only a mechanism to check.

**Implementation note:** Rebuild `exam-select-step.tsx` (ExamSelectStep) from 5 class cards to 6 paper cards (4A, 4B, 3A1, 3A2, 3B1, 3B2). Wedge section lives in `page.tsx` body. One card = one tap to the chosen paper; bottom-anchored on mobile (Fitts's).

---

### Competence Threat

**The emotion:** "I thought I knew this. I don't know it as well as I thought." (The valley — productive discomfort.)

**Where it happens:** Funnel Step — `hook-question-step.tsx` (HookQuestionStep): one hard, real SOPEEC-style question from `FUNNEL_QUESTIONS` for the chosen paper.

**The trigger that creates it:**
- A genuinely hard question, exam-grade, on the paper he just picked. Most engineers miss it or hesitate — the desirable-difficulty moment.
- The distractor feedback teaches the specific misconception behind the wrong answer, not a flat "incorrect." He feels the gap and sees it named precisely.
- This is the testing effect working on him in real time: the miss makes the correction stick, and proves the product's core method before he pays.

**What causes drop-off here:**
- Shame instead of teaching. If a wrong answer feels like a trap or a put-down, a proud tradesman leaves.
- A question too easy to threaten, or too obscure to feel fair — either breaks the "this is the real exam" trust.
- Leaving him in the valley with no immediate path up.

**How to prevent it:**
- Every wrong answer teaches — the feedback names the misconception and corrects it cleanly, the way the product always does.
- Frame the miss as information, not failure: this is exactly the gap the platform exists to close.
- Move him out of the valley fast — the diagnostic and the path are the climb.

> HookQuestionStep wrong-answer feedback (teaching):
> Most people pick that one. Here's the misconception behind it — and the reasoning that gets it right.

> HookQuestionStep reframe microcopy:
> That's the point. The gap you just felt is the thing this closes.

**WHY this converts a skeptical Canadian power engineer:**
- A proud tradesman won't pay to confirm what he already knows. The miss creates the need; without the valley there's no reason to buy.
- The teaching distractor proves the core promise on his own wrong answer — he's experienced the product, not read about it.
- Naming the misconception precisely is the difference between an exam bank and a teacher. He just felt that difference instead of being told about it.

**Implementation note:** `hook-question-step.tsx` pulls one hard item from `FUNNEL_QUESTIONS` keyed to the chosen paper. Wrong-answer feedback must render the misconception-specific explanation, not a generic "incorrect." Tune question difficulty so most miss or hesitate — exam-grade, never obscure.

---

### Reciprocity

**The emotion:** "They taught me something already, for free, before asking for a dollar."

**Where it happens:** Carries from `hook-question-step.tsx` into `calibrate-step.tsx` (CalibrateStep) — the 10-question diagnostic with per-question teaching feedback.

**The trigger that creates it:**
- Real teaching delivered before any ask. Each diagnostic question returns a precise explanation — value given upfront.
- The contrast with the incumbent is stark: PanGlobal takes $600 first and teaches nothing. Here the teaching comes first, free.
- The "first lesson free, no credit card" promise is honored in spirit during the funnel itself — he's already learning.

**What causes drop-off here:**
- Asking for the email or the card before delivering value — reciprocity breaks if the ask comes first.
- Diagnostic feedback that's thin or generic, so it doesn't feel like real teaching.
- Ten questions that feel like a survey, not a lesson.

**How to prevent it:**
- Keep the email step last (`email-step.tsx`), after the value is delivered — the funnel already does this; protect it.
- Make every diagnostic explanation genuinely instructive — short, correct, plant-floor real.
- Let the per-question `ProgressBar` show the climb so the free teaching feels like progress, not a quiz.

> CalibrateStep teaching microcopy:
> Right or wrong, you'll know why after every question. That's how the whole platform works.

> CalibrateStep contrast microcopy:
> PanGlobal takes $600 before it teaches you anything. You're learning here before you've paid a dollar.

**WHY this converts a skeptical Canadian power engineer:**
- He's been burned by prep that took the money first and taught nothing. Getting real teaching before any ask inverts the pattern he distrusts.
- Ten precise explanations are ten small proofs the product does what it says — by the email step he's verified the claim ten times.
- Reciprocity only holds if the value is real. Plant-floor-accurate explanations on his own answers feel like a colleague helping, not a funnel extracting.

**Implementation note:** `calibrate-step.tsx` (CalibrateStep) runs 10 questions, each returning a specific explanation — never a bare correct/incorrect. The email ask stays last in `email-step.tsx`; do not move any ask ahead of the teaching. Drive the per-question `ProgressBar` so the diagnostic reads as a climb, not a survey.

---

### Investment

**The emotion:** "I've put work in now. I want to see what it found."

**Where it happens:** End of `calibrate-step.tsx` into `analyzing-step.tsx` (AnalyzingStep) — the 3.5-second color-wave processing, then the green-check result.

**The trigger that creates it:**
- Ten questions of real effort create sunk-cost commitment (the IKEA effect, honestly applied): he built something, he wants the result.
- The processing animation signals his work is being taken seriously — the color-wave, then the deliberate green check.
- Honest framing: everyone gets the same path. It's real investment in his own diagnostic, not fake personalization theatre.

**What causes drop-off here:**
- The animation reading as fake "calculating your custom plan" theatre — this audience detects and resents it.
- Too long a wait with no payoff, or a result that says nothing he didn't already know.
- Over-claiming personalization the product doesn't actually do — a discovered lie kills trust instantly.

**How to prevent it:**
- Keep the 3.5s `AnalyzingStep` honest: it's processing his answers, not inventing a unique algorithm. Use `checkDraw` for the deliberate green check.
- Respect `useReducedMotionSafe()` so the wave never feels like a gimmick on reduced-motion.
- Land the result as a clear statement of where he stands and what's next, not a vague score.

> AnalyzingStep processing caption:
> Reading your answers.

> AnalyzingStep result:
> Diagnostic complete. You're ready to start studying 3A1.

**WHY this converts a skeptical Canadian power engineer:**
- Ten questions of his own effort make the result his, not a pitch — he wants to see what his work found.
- Honest processing copy ("reading your answers") respects a man who detects manufactured personalization on contact. Over-claiming here would cost everything the funnel just earned.
- The deliberate green check is a clean, earned payoff — confirmation, not a slot-machine reward.

**Implementation note:** `analyzing-step.tsx` (AnalyzingStep) holds 3.5s, color-wave then `checkDraw` green check. Gate the animation behind `useReducedMotionSafe()`. Copy must say what it does ("reading your answers") — never imply a bespoke algorithm the product doesn't run.

---

### Hope

**The emotion:** "I can actually see the way through this. It's a real path, not a pile." (Peak one.)

**Where it happens:** Funnel Step 4 (Path Reveal) — split out of `reveal-step.tsx`: the horizontal animated chapter route (SVG line draws left→right, chapter nodes pop in sequentially).

**The trigger that creates it:**
- The whole paper rendered as a finite, ordered route — chapters as nodes on a line. A pile of 227 lessons becomes a sequence he can walk.
- Sequential node pop-in (goal-gradient): each chapter appearing makes the end feel reachable, the route feel real.
- Paper-specific weighting made visible — for 3A1, thermodynamics is 54% of the questions, so the route honestly shows where the work concentrates.

**What causes drop-off here:**
- A static, lifeless map that lands as "here's a syllabus" instead of "here's your way through."
- Showing the full scale without showing the order — overwhelm instead of hope.
- Animation that's decorative, not meaningful — nodes popping for show, not signposting the climb.

**How to prevent it:**
- Draw the SVG line left→right with sequential node pop-in using `listContainer`/`listItem` (60ms stagger) and `milestonePop` for each chapter node; reduced-motion-safe via `useReducedMotionSafe()`.
- Anchor the route to his paper and its real weighting — name the thermodynamics share for 3A1.
- Make the final node the exam — the route visibly ends at the thing he's writing.

> Path Reveal headline:
> Every chapter of 3A1, in order, from where you are to exam-ready.

> Path Reveal weighting microcopy:
> Thermodynamics is 54% of 3A1. The path puts the weight where the exam puts it.

> Path Reveal final-node label:
> Your 3A1 exam.

**WHY this converts a skeptical Canadian power engineer:**
- 227 lessons is a pile; a pile is overwhelming. An ordered route is a thing he can walk — the same relief as a clear procedure on a chaotic shift.
- The honest weighting (54% thermo) proves the route is built from the real blueprint, not a generic outline. He can check it; it holds.
- Ending the line at "your 3A1 exam" makes the path point at the one thing he cares about — the route has a destination he chose.

**Implementation note:** Split the Path Reveal out of `reveal-step.tsx` into its own step. SVG line draws left→right; chapter nodes use `listContainer`/`listItem` (60ms stagger) with `milestonePop`; gate via `useReducedMotionSafe()`. Pull weighting and chapter order from the paper's curriculum; final node = the exam.

---

### Commitment

**The emotion:** "I'm setting a real date. This is a plan now, not a wish."

**Where it happens:** Funnel Step 5 (Pace) — split out of `reveal-step.tsx`: Steady/Focused/Intensive cards + hours/week slider with live finish-date calculation.

**The trigger that creates it:**
- A live finish-date that moves as he drags the hours/week slider — his commitment rendered as a calendar date, tied to a real exam.
- Three pace cards (Steady/Focused/Intensive) make the choice concrete and small (Hick's Law) while the slider gives him control.
- Implementation intention: choosing hours/week and seeing the date is the psychology that turns intention into follow-through.

**What causes drop-off here:**
- A finish-date that feels arbitrary or impossibly far — hope built in Step 4 leaks away.
- Too granular a slider or too many options — decision fatigue right before the price.
- A pace step that feels like settings, not a commitment to an exam he's actually writing.

**How to prevent it:**
- Compute the finish date from `getClassCurriculum` studyHours and his hours/week; update it live as the slider moves.
- Keep three pace cards plus one slider — bounded choice, real control.
- Frame the output as his date for his paper: tie the calculation to writing 3A1, not to "completing the course."

> Pace step headline:
> How many hours a week? We'll give you the date you're ready.

> Pace step live-date microcopy:
> At 8 hours a week, you're exam-ready for 3A1 by [date]. Move the slider — the date moves with it.

**WHY this converts a skeptical Canadian power engineer:**
- A date on a calendar is a commitment a shift worker can hold; "study harder" is not. The slider turns intent into a fixed point he can plan a 12-hour rotation around.
- Watching the date move with his own hours makes the plan his, not the platform's — the follow-through psychology of an implementation intention.
- Tying the date to "3A1" keeps it tethered to the real exam he's writing, not an abstract course completion he doesn't care about.

**Implementation note:** Split Pace out of `reveal-step.tsx` into its own step. Compute finish date from `getClassCurriculum` studyHours ÷ his hours/week; update live on slider drag. Three pace cards (Steady/Focused/Intensive) + one slider — no more. Label the output with his paper, not "the course."

---

### Certainty

**The emotion:** "The price is honest and the math is obvious. The risk is on them, not me." (Peak two — the conviction peak.)

**Where it happens:** Funnel Step — `price-step.tsx` (PriceStep): two cards (Free vs Full Access), annual toggle.

**The trigger that creates it:**
- The anchor does the work: PanGlobal is $600+ per paper, ~$2,400 for the full 3rd class, and teaches nothing. $149/mo — or $99/mo billed annually ($1,188/yr, saves $600) — and it teaches. The comparison is one line of arithmetic.
- "Access until you pass" puts the risk on the platform. A re-exam costs $165 plus months of delay plus lost wages; a 3rd-class earns $12,000–$18,000/yr more than a 4th. The price is small against the stakes, stated as fact.
- "First lesson free, no credit card" removes the last barrier — he can verify the product before he pays.

**What causes drop-off here:**
- Weak price copy that states a number without the comparison — the skeptic supplies his own objection.
- Hiding the annual math or the "access until you pass" terms — anything that smells like a catch.
- Over-selling the guarantee with adjectives instead of letting the numbers stand.

**How to prevent it:**
- Put the anchor next to the price, plainly: $600+ for a textbook vs. $149/mo for teaching. Pull figures from `PRICES_CAD` and `INCUMBENT_PRICE_PER_PAPER_CAD`/`INCUMBENT_THIRD_CLASS_CAD`.
- State "access until you pass" and "first lesson free, no credit card" as flat facts on the card.
- Show the annual toggle math explicitly: $99/mo billed annually, $1,188/yr, saves $600 vs monthly.

> Full Access value line:
> PanGlobal charges $600 for a textbook that never tells you when you're wrong. This is $149 a month, and it teaches. Access until you pass.

> Full 3rd-class anchor microcopy:
> The full 3rd class through PanGlobal runs about $2,400 in textbooks. Here it's one subscription, and it teaches the whole way.

> Annual toggle microcopy:
> $99/mo billed annually — $1,188 a year, saves $600 over monthly.

> Risk-reversal microcopy:
> First lesson free. No credit card. A re-exam is $165 plus months of waiting; a 3rd-class earns $12,000–$18,000 a year more than a 4th. This is built to get you through the first time.

**WHY this converts a skeptical Canadian power engineer:**
- He does his own arithmetic — so hand him the numbers and let him do it. $600 for a textbook against $149/mo for teaching is a comparison he finishes himself, and the conclusion is his.
- "Access until you pass" moves the risk off the man who's been burned before and onto the platform. That's the line that beats his "prove it."
- The stakes are real money he already knows: $165 to rewrite, months stuck a class, $12,000–$18,000 a year he's not earning yet. Against that, the price argues itself — no adjective required.

**Implementation note:** `price-step.tsx` (PriceStep), two cards (Free vs Full Access) + annual toggle. Pull every figure from `PRICES_CAD`, `INCUMBENT_PRICE_PER_PAPER_CAD`, `INCUMBENT_THIRD_CLASS_CAD` — never hardcode. Anchor sits beside the price; "access until you pass" and "first lesson free, no card" render as flat facts on the card, not fine print.

---

### Action

**The emotion:** "Done. I'm in. Let's start."

**Where it happens:** Funnel Step — `email-step.tsx` (EmailStep): email/password, no card, immediate redirect to `/learn` via `createAccountFromFunnel`.

**The trigger that creates it:**
- Friction stripped to the floor: email and password, no credit card, straight into the learning space. The Zeigarnik effect from the half-built path pulls him to finish.
- The reward is immediate — he lands in `/learn` on his paper, not on a confirmation page. The verification email is sent but never gates access.
- Everything before this earned the click: he was taught, he committed to a date, he saw the honest price. The account is the last small step, not the ask.

**What causes drop-off here:**
- Asking for a credit card here — it contradicts "first lesson free, no card" and breaks the certainty just built.
- A verification wall that blocks entry — momentum dies if he can't start immediately.
- Any extra fields beyond email and password — every added field is a reason to leave.

**How to prevent it:**
- Keep `EmailStep` non-blocking: send verification but redirect to `/learn` immediately via `createAccountFromFunnel`.
- Two fields only — email, password. Nothing else.
- Make the button promise the payoff: he's not "signing up," he's starting his first lesson.

> EmailStep button:
> Start my first lesson

> EmailStep reassurance microcopy:
> No credit card. Your first lesson is free, and you're in the moment you finish this step.

**WHY this converts a skeptical Canadian power engineer:**
- The path is half-built and the date is set; the Zeigarnik pull to finish is stronger than the friction of two fields.
- A credit-card ask here would contradict "first lesson free, no card" and tell him the whole funnel was a setup. Two fields and an immediate `/learn` keep every promise.
- The button names the payoff, not the chore — he starts a lesson, he doesn't "create an account." The reward arrives before any reason to doubt.

**Implementation note:** `email-step.tsx` (EmailStep) — two fields only (email, password). `createAccountFromFunnel` sends verification but redirects straight to `/learn`; never gate access on verification. No credit-card field anywhere in the funnel.

---

### The Shape of the Arc

The arc is a deliberate dip-then-climb. Recognition and Curiosity bring him in level and oriented — he sees his paper and the wedge. Then the floor drops: Competence Threat is the valley, a hard question he likely misses, engineered not to shame him but to make him feel the exact gap the product closes. From the bottom of that valley the climb begins and never reverses — Reciprocity (free teaching) and Investment (ten questions of his own effort) build the first ascent, then Hope crests at peak one when the whole paper resolves into a finite, ordered path he can actually walk. Commitment converts that hope into a real exam date, holding the altitude. Then the line rises to its highest point: Certainty, peak two and the single conviction peak of the arc — the moment the honest price meets the $600 anchor and "access until you pass," and the skeptic's own arithmetic tells him the risk is on the platform, not on him. Action is the release that follows conviction: with the path half-built and the price settled, the only thing left is to start. The valley earns the climb; the two peaks (Hope, then the higher Certainty) carry him over it; and the decision is made at Certainty, one step before he's asked to act.

---

## Part 4: The Copy Principles

This part defines how every word in the funnel gets written. The seven writers who follow obey the voiceRules verbatim. This part explains the reasoning behind them and shows the line between copy that converts a skeptical Canadian power engineer and copy that gets him to close the tab.

### The voice in one line

> Write like a certified power engineer who passed this exam talking to a colleague in the break room: plain, precise, no bullshit, every claim checkable.

### What makes copy land with a skeptical Canadian power engineer

- **Specificity reads as truth.** "227 lessons" is believable; "comprehensive content" is what every brochure says. A number is a claim he can verify; an adjective is a claim he has to trust. He doesn't trust.
- **He's been burned.** Many in this audience paid $600 for a textbook or sat through a prep course and still failed — then paid $165 to rewrite and waited months. Copy that acknowledges that sting earns the right to keep talking.
- **He thinks in papers, not classes.** He says "I'm writing my 3A1 in March." Copy that says "study for your 3rd class" sounds like someone who's never been near the exam. Paper-specific language (4A, 4B, 3A1, 3A2, 3B1, 3B2) signals we're insiders.
- **Plant-floor framing.** Concepts tied to the gauge he watches, the alarm he chases, the safety call he makes. That's the language of the job, and it's the language of the real exam.
- **Honesty about what we are.** Built by a 4th-class engineer studying for his 3rd. He IS the customer. That's more credible than any "industry expert" claim, because it's checkable and it's humble.
- **Evidence with names attached.** A 1st-class chief power engineer reviewed the content. SAIT gave written permission. The materials come from NAIT, SAIT, BCIT. Named sources beat star ratings.
- **The math of the decision laid bare.** $165 to rewrite plus months of lost wages, versus $12,000–$18,000 more a year once he holds the higher ticket. He does cost-benefit math for a living. Show him the numbers; don't sell him a feeling.

### What kills it

- **Adjectives where a number belongs.** "Powerful adaptive learning" tells him nothing. "Knows which lesson you're on and explains the exact concept you're missing" tells him everything.
- **Hype vocabulary.** "Revolutionize," "unlock," "game-changing," "world-class." Every one of these is a tell that the writer has nothing concrete to say. He pattern-matches them to "marketing" and stops reading.
- **Claiming more than we are.** Inflating the credential, implying a pass rate we don't have, hinting at accreditation we don't have. He'll discover the lie in minutes and never come back.
- **"AI" as a magic word.** Say "AI-powered" and he hears "chatbot that wastes my time." The technology is not the pitch; what it does for his exam is the pitch.
- **Generic social proof.** "Trusted by thousands" and anonymous 5-star reviews. He trusts a named PE who used it and passed, not a testimonial carousel.
- **Wall-of-text.** He reads on his phone in a break room between rounds. Long paragraphs don't get read. One idea per sentence.
- **Exclamation marks and emoji.** Instant brochure. Instant dismissal.

### Wrong vs Right

**1. Selling the product category**

> ❌ Wrong: "Unlock your full potential with our revolutionary AI-powered learning platform."

> ✅ Right: "227 guided lessons and 2,927 original questions, built for the SOPEEC exam you're actually writing."

**2. Describing the tutor**

> ❌ Wrong: "Our smart AI assistant is here to help you 24/7."

> ✅ Right: "A tutor that knows which lesson you're on, knows your weak spots, and explains the exact concept you're missing. 150 questions a day, any hour."

**3. The readiness score**

> ❌ Wrong: "Track your progress and see how far you've come."

> ✅ Right: "A readiness score that predicts how you'll do — built from your mastery on every objective, weighted the way the real exam weights them. When it says ready, you're ready."

**4. The exam simulator**

> ❌ Wrong: "Practice with realistic exam-style assessments to boost your confidence."

> ✅ Right: "100 questions. 3 hours. Weighted to the real SOPEEC blueprint. Open-book code lookup, because the real exam is open-book."

**5. Pricing**

> ❌ Wrong: "Affordable plans to fit every budget — incredible value."

> ✅ Right: "$149 a month, cancel anytime. Or $99 a month billed annually — $1,188 a year, $600 less. The textbook alone runs $600 a paper."

**6. The credential / who built it**

> ❌ Wrong: "Created by leading industry experts and master educators."

> ✅ Right: "Built by a 4th-class power engineer studying for his 3rd. He's writing the same exam you are. A 1st-class chief reviewed the content and found nothing wrong."

**7. The wrong-answer feedback**

> ❌ Wrong: "Get instant feedback to accelerate your learning journey."

> ✅ Right: "Every wrong answer tells you which misconception you fell for — not just 'incorrect.' Independently audited: zero wrong answer keys."

**8. The cost of failing**

> ❌ Wrong: "Don't let exam anxiety hold you back from success."

> ✅ Right: "Fail in Alberta and it's $165 to rewrite, plus months stuck a class while your certification waits. A 3rd-class earns $12,000 to $18,000 more a year."

### Writing about the AI without the "just a chatbot" dismissal

- Never name the technology. Name the behaviour. The moment he reads "AI" or "chatbot," he files it under "gimmick." Describe what it does for his specific exam instead.
- Tie every mention to a concrete teaching action: closing a gap, fixing a misconception, explaining the one concept he's stuck on.
- Make it sound like a tutor who knows him, not a feature on a list.

**Before / after 1**

> ❌ Before: "Our AI-powered chatbot answers your questions instantly, 24/7."

> ✅ After: "Stuck on superheat at 11pm? The tutor knows you're on the steam-tables lesson, knows you missed two saturation questions yesterday, and works the exact spot you're weak on. Up to 150 questions a day."

**Before / after 2**

> ❌ Before: "Leverage cutting-edge AI to personalize your study experience."

> ✅ After: "It doesn't reset every session. It remembers which objectives you've mastered and which ones keep tripping you, and it drills the gap — not the stuff you already know."

### Confidence vs arrogance

This audience respects a flat statement of a checkable fact. It rejects swagger. The line: confidence states evidence; arrogance asserts superiority with adjectives. Earned humility — built by a 4th-class studying for his 3rd — is more persuasive than any boast.

**Pair 1**

> ❌ Arrogant: "The best, most advanced power engineering prep on the market. Nothing else comes close."

> ✅ Confident: "Every competitor sells you materials — a textbook and a question bank. This teaches. That's the difference, and you can test it on the first lesson, free."

**Pair 2**

> ❌ Arrogant: "Guaranteed to make you pass. We're the experts — trust us."

> ✅ Confident: "We won't promise a pass — anyone who does is lying. We'll give you a readiness score honest enough to tell you when you're not ready yet. And access until you pass."

### Banned words list

Do not use any of the following. If one shows up in a draft, replace it with the specific number, action, or named source it's standing in for.

- unlock
- revolutionize / revolutionary
- game-changing / game-changer
- supercharge
- empower / empowering
- seamless / seamlessly
- cutting-edge
- world-class / best-in-class
- leverage
- robust
- journey (as a metaphor for studying)
- elevate
- transform / transformative (as hype)
- AI-powered
- smart (as in "smart assistant")
- effortless / effortlessly
- "trusted by thousands" and all anonymous-volume social proof
- exclamation marks
- emoji

### The specificity rule

- When you're tempted to write an adjective, write the number instead. The number is what makes the sentence true and what makes him believe it.
- Use the exact figures, never rounded, never softened: 227 lessons; 2,927 questions; 150 questions a day; $149/mo; $99/mo billed annually ($1,188/year, saves $600); $600+ per paper for the textbook; ~$2,400 for the full 3rd class via the incumbent; $165 to rewrite; $12,000–$18,000/year raise; 100 questions in 3 hours; 54% of 3rd-class questions are thermodynamics.
- Always use paper codes in the funnel: 4A (Applied Mechanics), 4B (Applied Science), 3A1 (Thermodynamics & Steam), 3A2, 3B1, 3B2. Say "your 3A1," not "your 3rd class."

**Specificity in practice**

> ❌ Vague: "Master thermodynamics, a huge part of the 3rd-class exam."

> ✅ Specific: "Thermodynamics is 54% of the 3rd-class questions. Your 3A1 lives or dies here, so this is where the tutor spends your time."

> ❌ Vague: "Save money versus buying expensive materials."

> ✅ Specific: "$99 a month billed annually is $1,188 a year. The PanGlobal textbook alone is $600 a paper — and it can't teach you a thing it gets wrong."

> ❌ Vague: "Lots of practice questions to help you prepare."

> ✅ Specific: "2,927 original questions. Zero wrong answer keys, independently audited. Every wrong answer names the misconception you fell for."

---

## Part 5: The Trust Architecture

### The Trust Sequence — Proof Order Across Site + Funnel

The principle: a skeptical power engineer does not believe a claim until it survives a test. So front-load checkable facts. Defer anything that smells like a brag. Never put a feeling where a number belongs. Proof escalates from "you can verify this yourself right now" to "a person more credentialed than you checked it" to "here is exactly what it costs and what it doesn't do."

The ordering below is the canonical sequence. Each element lists its surface, its placement, and the framing rule.

| # | Proof element | Surface / placement | Framing rule |
|---|---|---|---|
| 1 | The audit: 2,927 questions, zero wrong answer keys | Homepage hero subhead + funnel `hook-question-step.tsx` footer | Lead with the number and the word "independently audited." Never "high quality." |
| 2 | The hook question that teaches whether you're right or wrong | Funnel Step 2 `HookQuestionStep` | Let the product prove itself before any claim. The proof IS the experience. |
| 3 | Built by a Canadian 4th-class PE studying for his 3rd | Homepage `HeroEntrance` byline + founder page | State the honest credential flatly. Do not dress it up. |
| 4 | Built for the SOPEEC system — 4A/4B/3A1/3A2/3B1/3B2 | Homepage section + `exam-select-step.tsx` (the paper cards themselves) | The paper structure is the proof. A generic platform can't name your paper. |
| 5 | PanGlobal materials created by NAIT, SAIT, BCIT | Homepage Canadian-advantage block + footer | Name the institutions. Canadian engineers know them. |
| 6 | Written permission from SAIT | Canadian-advantage block + founder page + footer | "Written permission from SAIT." Full stop. No adjective survives that sentence. |
| 7 | Reviewed by a 1st-class chief power engineer | Homepage proof band + `price-step.tsx` reassurance | Highest credential in the trade checked the work. Quote the finding, don't summarize it. |
| 8 | Real readiness score (prediction, not % clicked) | Funnel `analyzing-step.tsx` → `reveal-step.tsx` + dashboard | "When it says ready: ready." Define it precisely; the definition is the trust. |
| 9 | Transparent pricing + anchor vs $600/paper, ~$2,400 incumbent | `price-step.tsx` + `/pricing` | Show the competitor's price. Honesty about cost signals honesty about everything. |
| 10 | "Access until you pass" | `price-step.tsx` + pricing page | A promise you'd only make if the product worked. |
| 11 | "Not affiliated with any provincial authority" | Footer (site-wide) + first-run disclaimer | The disclaimer that proves we don't hide the disclaimers. |
| 12 | No pass-rate claim (yet), stated plainly | Founder page + pricing FAQ | Refusing to claim it is the claim. |

- **Trigger — front-loaded verifiability:** Skeptics extend trust in proportion to how fast they can falsify a claim. The audit number (2,927 / zero wrong keys) is checkable inside the first lesson, so it earns the right to make the next claim.
- **Trigger — proof-by-experience before proof-by-assertion:** The hook question (Step 2) teaches the engineer something true about their own knowledge before the site asks for anything. Experienced proof outranks asserted proof for this audience every time.
- **Trigger — escalating credential ladder:** The sequence climbs from "you (4th) can check it" to "the founder (4th studying for 3rd) built it" to "a 1st-class chief reviewed it." The proof gets more credentialed exactly as the ask gets bigger (pay).
- **Trigger — the disclaimer-as-proof inversion:** Placing the honesty signals (#11, #12) after the value, not buried, signals we'd rather lose a sale than overstate. That is the single most converting move with a burned, skeptical buyer.
- **Implementation note:** No new component needed. Each proof element maps to an existing surface. Wire the audit number into the `HeroEntrance` subhead and the `HookQuestionStep` footer; the chief-engineer finding into the homepage proof band (`Reveal`/`RevealGroup`, 60ms stagger) and a `Callout` in `price-step.tsx`; the disclaimers into the site footer and a one-time `Callout` on first run.

### The Canadian Advantage — The Central Trust Layer

Every competitor's materials were built either generically or for one province's regulator. Power Eng Academy was built for the SOPEEC system itself — the exact paper structure (4A/4B/3A1/3A2/3B1/3B2) used in every SOPEEC province — on Canadian institutional materials, by a Canadian engineer who writes the same exams under the same body. A generic global platform doesn't compete on this axis. It can't. It would have to be rebuilt from the curriculum up.

**Where it appears:**
- Homepage: a dedicated Canadian-advantage section directly below the hero proof band, before pricing.
- Funnel: implicitly in `exam-select-step.tsx` — the six paper cards are the argument; reinforced in the `reveal-step.tsx` confidence line.
- Footer: institution names + SAIT permission line, site-wide.
- `/founder`: the long-form version in the founder's own voice.

**Exact copy:**

> Eyebrow (mono uppercase, `Eyebrow` component):
> BUILT IN CANADA, FOR THE SOPEEC SYSTEM

> Section headline:
> Not a global platform that happens to cover SOPEEC. Built for it.

> Body:
> SOPEEC sets the exams in most of Canada. Your paper is 4A, 4B, 3A1, 3A2, 3B1, or 3B2 — the same structure in every SOPEEC province. This was built around that structure from the first lesson. The content is grounded in the PanGlobal materials created by NAIT, SAIT, and BCIT — Canadian institutions that teach this trade. We have written permission from SAIT to use the curriculum materials.

> Supporting line:
> The engineer who built it wrote these papers in this country, under this body, on this curriculum. He's a 4th-class PE studying for his 3rd. Same exam as you.

> Card label (paper cards, `exam-select-step.tsx`):
> 3A1 · Thermodynamics & Steam

> Confidence line (`reveal-step.tsx`):
> This path is the SOPEEC 3A1 objectives, in the order that builds on itself. Nothing generic. Nothing padded.

**The contrast block (us vs generic global edtech):**

> Headline above the contrast:
> The difference is what it was built for.

> Left column — "A global platform that also covers SOPEEC":
> Built for a worldwide market. SOPEEC is one syllabus among many. Mapped to your paper after the fact. Doesn't know what 3A1 is until you tell it.

> Right column — "Power Eng Academy":
> Built around 4A/4B/3A1/3A2/3B1/3B2 from the first lesson. Grounded in NAIT/SAIT/BCIT materials. Written SAIT permission. Built by a Canadian PE who writes these exams.

> Closing line under the contrast:
> One was retrofitted for you. One was built for you.

- **Trigger — in-group identity (built by one of us, for us):** Power engineers trust colleagues who've been through it over any marketing voice. "He wrote these papers in this country, under this body" collapses the distance between vendor and peer. The founder isn't selling to the tribe; he's in it.
- **Trigger — specificity as proof of fit:** Naming the exact papers (4A/4B/3A1/3A2/3B1/3B2) proves the platform speaks their language natively. A generic platform can't put "3A1 · Thermodynamics & Steam" on a card without retrofitting. The specificity is the moat, made visible.
- **Trigger — institutional borrowed credibility, Canadian flavor:** NAIT, SAIT, and BCIT are names this audience already respects. Grounding the content in their materials transfers established Canadian institutional trust without claiming accreditation we don't have.
- **Trigger — the retrofit frame ("for you" vs "also covers you"):** "One was retrofitted for you. One was built for you." reframes every global competitor as an afterthought platform, regardless of their feature list. It's a frame the engineer can't unsee once stated.
- **Trigger — permission as a checkable fact:** "Written permission from SAIT" is a flat, verifiable statement, not a claim of endorsement. It signals we did the legal work properly — which a by-the-book engineer reads as "these people don't cut corners either."
- **Why it converts the skeptic:** This audience makes the buy decision on fit and trust, not feature lists. A Canadian engineer choosing between a generic platform and one built by a Canadian PE who wrote the same paper under the same body on the same curriculum is not making a close decision. The copy's only job is to make that asymmetry impossible to miss — using facts, not adjectives.
- **Implementation note:** Build the Canadian-advantage section as a new homepage block in `src/app/(marketing)/page.tsx` using `SectionHeading` + `Eyebrow` + a two-`Card` (feature variant) contrast layout, animated with `RevealGroup` (60ms stagger, reduced-motion-safe). Footer institution line in the shared marketing footer. The paper-card labels already live in `exam-select-step.tsx` once it's redesigned to 6 paper cards; the confidence line goes in `reveal-step.tsx`.

### Evidence, Not Claims

Every trust element below is rewritten from "claim" to "evidence." The test: could the engineer check it, and does it read like something a colleague would actually say? Adjectives are deleted and replaced with the number, the audit, or the name.

**The chief engineer's review** — quote the finding, don't characterize it.

> Proof band copy (homepage + `price-step.tsx` reassurance):
> A 1st-class chief power engineer reviewed the content — the highest credential in the trade. He found nothing wrong. He said the AI teaches it better than the textbook.

> Short-form (funnel reassurance microcopy, `Callout`):
> Reviewed by a 1st-class chief engineer. Found nothing wrong.

- **Trigger — credential asymmetry:** The reviewer outranks both the buyer and the founder. A 1st-class chief is the top of the ladder; his sign-off carries weight no testimonial can.
- **Trigger — the quoted finding beats the summary:** "He found nothing wrong. He said the AI teaches it better" reads like a thing a person said. "Expert-reviewed content" reads like marketing. The verbatim finding is the evidence.

**The audit** — the number does the work.

> Homepage subhead + `hook-question-step.tsx` footer:
> 2,927 original questions. Independently audited for correct answer keys. Zero errors found. Every wrong answer explains the exact misconception — not just "incorrect."

> Compact form:
> 2,927 questions. Zero wrong answer keys.

- **Trigger — falsifiable specificity:** "Zero wrong answer keys" is a binary claim the engineer can disprove with one bad question. Making a falsifiable claim signals we're confident it survives the test.
- **Trigger — the wrong-answer teaching detail:** Stating that every wrong answer teaches the specific misconception proves pedagogical depth a competitor's bank doesn't have — and it's checkable on the first miss.

**SAIT permission** — flat fact, no embellishment.

> Footer + Canadian-advantage block:
> Written permission from SAIT to use the curriculum materials.

- **Trigger — provable, modest, specific:** It claims exactly what's true — permission to use materials — and nothing more. No "endorsed by," no "partnered with." The restraint is the credibility.

**The founder's honest credential** — the 4th-studying-for-3rd as the strongest possible signal.

> Founder byline (`HeroEntrance` + `/founder`):
> Built by a 4th-class power engineer studying for his 3rd. The same exam you're studying for. He built the thing he needed to pass it.

> Founder-page expansion:
> I'm not a 1st-class chief telling you how it's done from the top. I'm a 4th-class PE writing my 3rd, building the tutor I wish I had. When I get something wrong, I fix it — and I had a 1st-class chief check the whole thing, so you're not relying on me alone.

- **Trigger — peer credibility over authority credibility:** "Same exam you're studying for" puts the founder shoulder-to-shoulder with the buyer. A peer who built the tool he needs is more trusted than an authority selling down.
- **Trigger — honesty pre-empts the skeptic's objection:** Stating "I'm not a 1st-class chief" before the buyer can think it disarms the obvious doubt — then resolves it with the chief's review. The honesty earns the resolution.
- **Trigger — never claim up:** Claiming the 3rd-class credential he doesn't yet hold would detonate the moment a buyer checked. The honest credential is unfalsifiable because it's true, and it's more persuasive for it.
- **Implementation note:** Chief-review and audit copy go in the homepage proof band (`Reveal`/`RevealGroup`) and as a `Callout` in `price-step.tsx`. Founder byline in `hero-entrance.tsx` (HeroEntrance); long form in `src/app/(marketing)/founder/page.tsx`. SAIT line in the shared footer. All read as flat statements — no `Badge` "verified" theatrics; the fact is the badge.

### Anti-Marketing Signals

The signals that say "we'd rather tell you the truth than close you." For a buyer burned by expensive prep that didn't help him pass, these are the highest-converting copy on the site — precisely because they read as un-salesy.

**Not affiliated — the disclaimer that proves we don't hide disclaimers.**

> Footer (site-wide) + one-time first-run `Callout`:
> Power Eng Academy is not affiliated with SOPEEC, ABSA, or any provincial regulatory authority. We prepare you for the exams. We don't administer them or grant certification.

- **Trigger — voluntary disclosure signals honesty everywhere:** Stating a limit nobody forced us to state makes every other claim more believable. If we'll tell you what we're not, you'll believe what we say we are.
- **Trigger — defusing the accreditation question up front:** A careful engineer will ask "are they official?" Answering it plainly, before they have to dig, removes a doubt that would otherwise stall the decision.

**Transparent pricing — show the cost, show the competitor's cost.**

> `/pricing` + `price-step.tsx`:
> $149/month, cancel anytime. Or $99/month billed annually — $1,188/year, $600 less than monthly. The PanGlobal textbook runs $600+ per paper and doesn't teach you anything. The full 3rd class through the incumbent runs about $2,400.

> Reassurance line:
> First lesson free. No credit card. Access until you pass.

- **Trigger — price honesty as proxy for product honesty:** Naming the competitor's price ($600/paper, ~$2,400) instead of hiding it tells the skeptic we're not afraid of the comparison. People who hide prices are hiding something.
- **Trigger — the no-card free lesson removes the risk asymmetry:** A burned buyer's first fear is "another prep that takes my money and doesn't work." "First lesson free, no credit card" lets him test the claim before he risks a dollar.

**Naming the competition fairly — credibility through fairness.**

> Comparison context (pricing page / blog):
> PE101 is the established, ABSA-accredited choice in Alberta. That's a real advantage and we won't pretend otherwise. PanGlobal's textbooks are the standard reference. What neither does is teach you, adapt to your weak spots, or tell you when you're actually ready. They sell materials. We teach.

- **Trigger — steel-manning the competitor builds trust:** Acknowledging PE101's real accreditation advantage proves we're being straight. A buyer trusts a comparison more when the seller concedes the other side's strengths.
- **Trigger — the wedge restated as a fact, not a boast:** "They sell materials. We teach." is a flat distinction, not a superiority adjective. It lands harder than "the best prep platform" ever could.

**No pass-rate claim — refusing to claim it is the claim.**

> Founder page + pricing FAQ:
> We don't publish a pass rate yet. We haven't been around long enough to have an honest one, and a number we can't stand behind is worse than no number. When we have real outcomes from real students, we'll publish them — good or bad.

- **Trigger — the refused claim is the most credible thing on the page:** Every competitor implies success. Explicitly refusing to fake a statistic — and saying we'll publish it good or bad — signals a standard of honesty that makes the rest of the site believable.
- **Trigger — pre-commitment to transparency:** Promising to publish real outcomes "good or bad" stakes the brand's credibility on future honesty. A skeptic reads that as someone with nothing to hide.
- **Implementation note:** Not-affiliated and pricing-honesty lines live in the shared marketing footer and `price-step.tsx` (use `Callout`, neutral `Badge` — never `live`/`amber` for disclaimers). The fair-competition and no-pass-rate copy belong on `/pricing` (FAQ) and `/founder` as body copy, not styled callouts — they should read as plain prose from the founder, not designed marketing.