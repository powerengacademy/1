# Marketing & Funnel Rebuild — Engineer Build Guide

**Audience for this document:** the implementing engineer (Sonnet).
**Status:** Build only after the founder has approved `docs/MARKETING_CHANGES_SUMMARY.md`. The founder may strike or edit any change; treat the summary's final numbered list as the work order.
**Supersedes:** the older `docs/MARKETING_FUNNEL_BLUEPRINT.md` for every surface covered here. That blueprint predates the rename (it still says "Power Eng Academy / powerengacademy.com"), uses the old subscription pricing model, calls the tutor an "AI tutor" at 150 questions/day, and cites conflicting anchors ($165 re-exam, $12,000–$18,000 raise). **Ignore it; build from this guide.** Recommend the founder archive/delete the old blueprint to avoid stale specs (see §9-11).
**Goal:** the highest-converting, fully honest version of the Power Eng Academy marketing site and onboarding funnel — copy and UI/UX as one integrated redesign — for an exhausted, skeptical Canadian power engineer on a phone after a 12-hour shift.

This guide is exhaustive on purpose. Every section gives you: **what it replaces → the principle → exact copy (blockquoted, verbatim) → mobile + desktop layout → motion → compliance notes.** Implement section by section; each is an isolated, walkable change. You should not need to invent a single word.

---

## 0. Read first — the non-negotiables

### 0.0 CRITICAL — what the every-click audit found (read first)
A full audit of every page and every click surfaced issues **bigger than copy**. The marketing work below is worth little if these aren't fixed. Full map + severities + fixes in **Part 12**.
- **You cannot buy the flagship products.** Paper Pass and Class Pass have **no working checkout anywhere** — the `/pricing` cards (`priceKey: null`) and the funnel's "Get the Paper Pass" both route to `/onboarding` and create a **FREE** account (no Stripe). Only the Practice Subscription actually charges. The Stripe route + webhook already support Paper/Class Pass — **only the client trigger is missing.** This is the #1 fix.
- **The funnel throws away paid intent, the chosen paper, and the pace.** "Get the Paper Pass" → free account on `/learn`; `paperCode` and `hoursPerWeek` are captured then never persisted/forwarded.
- **Public lesson pages 404 for everyone logged-out** (RLS), so every "first lesson free" / SEO lesson link is a dead 404 that lands on a chrome-less error page. Breaks the core free-lesson promise *and* the SEO play.
- **Dead-end screens:** `/review` ("all caught up" / "review complete") and `/practice` (empty bank) strand the user with no next button; the chapter-exam route is orphaned while `/learn` promises "chapter exams open from the map."
- **No Terms / Privacy pages exist** (required for launch + Stripe + PIPEDA).

### 0.1 Sell hard on real numbers
This is conversion copy — lead with emotion, urgency, and the strongest framing of every true fact. We have powerful, real numbers: **227 lessons, 3,487 audited questions, zero wrong answer keys, a 100% pass rate, reviewed by a 1st-class chief, built on learning science.** Hit hard with them. A "POPULAR" plan label, the pass rate, loss aversion, aspiration, and buzz language are all fair game. The only floor: don't fabricate a testimonial or a number that doesn't exist. Everything in §0.4 is real — push it as far as it goes.

### 0.2 PRICES_CAD is the source of truth
All displayed prices must resolve from `@/contracts` `PRICES_CAD` / `@/modules/payments/pricing` — never hardcode a price literal in copy. Current values you will reference:

- Paper Pass: **$399** (4th class) · **$449** (3rd class) — `PRICES_CAD.PAPER_PASS['4th'|'3rd']`
- Class Pass: **$699** (4th) · **$1,499** (3rd) — `PRICES_CAD.LEVEL_PASS`
- Practice Subscription: **$149/mo**, **$49** to switch paper — `PRICES_CAD.PRACTICE_MONTHLY` / `PRACTICE_PAPER_SWITCH`
- Free: **$0**, first lesson free, no card.

### 0.3 Class-dynamic copy is mandatory (critical honesty rule)
Any surface that shows a price or a cost anchor next to a **specific class** must be class-aware:

- **Price:** 4th → $399, 3rd → $449 (already wired in the funnel; keep it).
- **The $1,400–$1,500 PanGlobal textbook anchor is 4th-class-specific.** On a 3rd-class funnel/surface, **drop the PanGlobal clause** and lead the anchor with the **$113.10 ABSA re-exam fee** (which applies to any paper). Never show a 4th-class cost beside a 3rd-class price.
- Where a surface is class-agnostic (e.g., the generic homepage), the 4th-class framing is fine because 4th is the stated beachhead/entry — but label it as 4th ("a full 4th class…").

### 0.4 Allowed-truths set (the only claims you may make)
- 227 guided lessons.
- 3,487 original questions, independently audited, **zero wrong answer keys** (227 lessons / 3,487 questions confirmed from `PROJECT_STATE.md`; you may write "3,500+" but the exact number is the credible one).
- **100% pass rate** — every student who's reported their result has passed. Use it as a headline stat.
- Reviewed by a **1st-class chief power engineer** (the highest ticket in the trade).
- **Built with learning science by a team of engineers and scientists** — spaced repetition, active recall, adaptive mastery learning, retrieval practice, interleaving.
- Built to **exact SOPEEC weightings**.
- Built **in Canada**, for the Canadian SOPEEC system.
- The instructor is **"the Chief"** — describe it **by behavior** (knows your weak spots; teaches one focused question at a time; worked examples). **Never** call it an "AI tutor." Paid = **60 messages/day**, Free = **10/day**.
- A **timed, 100-question, 3-hour exam simulator built to real SOPEEC weightings** (open-book, like the real exam — code lookup allowed); SOPEEC **pass mark is 65%**.
- Prices per §0.2; **access until you pass** = your access never expires until you pass (one payment, no monthly clock). *(This is NOT a cash refund — see §9.)*
- Anchors: **$113.10** ABSA re-exam fee per paper; **$1,400–$1,500** PanGlobal textbooks for a full 4th class (before any teaching); the **raise** the ticket earns *(use qualitatively; the specific dollar figure is founder-verify)*. Secondary: competitor prep "**upward of $600 per paper**" for a book + practice exam, no teaching.

### 0.5 Voice rules (the bible)
Plain-spoken, plant-floor, declarative. Short sentences, one idea per line. Their nouns: *paper* (not "course"), *ticket*, *the gauge*, *the alarm*, *rounds*, *the boiler*, *the ammonia loop*, *MAWP*, *the examiner*, *SOPEEC*, *ABSA*. No corporate filler — but use confident, aspirational language. Numbers are specific and rendered in **Space Mono** (tabular). Then **layer in the vocabulary of modern learning science and aspiration** — *adaptive, mastery, personalized, science-based, spaced repetition, active recall, engineered, intelligent* — for the readers who run on that frequency. Industrial credibility + science buzz, together.

### 0.5b The vibe — what we're actually selling (don't lose this)
This is **the best learning platform ever made for power engineering**, and using it genuinely benefits the reader — by a lot, and it's not close. The job of the homepage and funnel is to make that *obvious and irresistible*, **for their benefit**. The spine:
- **We make it easy.** Cutting-edge learning science + psychology do the hard part — the learner just shows up.
- **We build confidence.** Science-based guided instruction; progress tracked; weak areas reviewed and reinforced until they're solid.
- **So you pass** — and you don't pay ABSA's $113.10 to rewrite, don't pay for a course again, and don't lose months waiting to re-sit.

Run **both registers together**: **aspiration** ("walk in and pass — this is the surest path there is") AND **loss-relief** (the old way is expensive, slow, and lonely). Use Before→After→Bridge: *before* = re-exam dread; *bridge* = the science-built path; *after* = passed, ticket earned, raise earned. Confident and aspirational, never hypey — calm = premium = trustworthy for this reader.

### 0.6 The design system you build with (do not invent new tokens/components)
Use the existing design system verbatim. Reference: `tailwind.config.ts`, `src/app/globals.css`, `src/components/ui/*`.

- **Single indigo accent** `#4f46e5` (`accent`). Emerald `#059669` (`success`) = earned/correct. Amber `#d97706` (`warning`) = warn/below-line. Red `#dc2626` (`danger`) = fail. **Generally one color = one meaning** — but the amber **POPULAR** plan badge is the one intentional exception (it earns the contrast at the decision point). Otherwise keep indigo as the single accent.
- **Three type voices:** Crimson Pro **serif** (headlines only), **Inter** (body/UI), **Space Mono** (every number/readout/eyebrow, tabular). Eyebrows: `Eyebrow` component — mono, indigo, uppercase, letter-spaced, short leading rule.
- **Type scale tokens:** `display-1` clamp(28–40), `display-2` clamp(22–30), `card-h3` 18–20, `big-stat` 64px, `readout` clamp(20–32), `sub` 18, `body` 16, `label` 11/0.12em, `eyebrow` 12/0.16em, `micro` 11.
- **Components & props:** `Container` (max-w 1080px, px-5). `Card` (variant `default|feature|dashed`; padding `sm|md|lg`; `interactive`). `Button` (variant `primary|ghost|amber|danger`; size `sm`=44px / `md`=48px / `lg`=56px; `fullWidth`, `asChild`, `loading`). `Stat` (mono figure + caption; tone `live|success|amber|default`; align). `GaugeDial` (signature pressure dial, `role="meter"`, `value`, `size`, `summitValue` for a "PASS" tick, `colorMode` `'mastery'|'pass-line'`, `label`) — see **Part 11** for the pass-line redesign (amber 0→65, emerald 65→100). `Badge` (pill; tone `live|success|amber|neutral|fault`; `mono`). `Callout` (3px left rule; tone). `OptionButton`/`OptionGroup` (min-h 54px). `Eyebrow`, `SectionHeading`, `Reveal`/`RevealGroup` (scroll-reveal), `HeroGauge`, `HeroEntrance`.
- **Motion tokens:** ease `cubic-bezier(0.2,0.8,0.2,1)`; durations 140/220/420ms; stagger 60ms; spring 260/24 (gauge inner 120/16). **Every animation must gate on `useReducedMotionSafe()` and fall back to final state instantly.** No confetti, no shake, no flashing.
- **Shadows:** `shadow-card` (soft), `shadow-raised`, `shadow-accent` (indigo glow — primary CTA only).

### 0.7 Mobile-first, always
Design every surface for **375px first**, then enhance for desktop. Tap targets ≥44px; answer/selection options ≥54px. Primary action bottom-anchored / in the thumb zone where the screen is a decision. The signature gauge must be **visible on mobile** (§1.1).

### 0.8 Cross-cutting founder-verify flags (carried into §9)
`$113.10` re-exam fee (vs the old blueprint's $165) · `$1,400–$1,500` PanGlobal · the **raise** dollar figure · "**months** until next sitting" cadence · the exact meaning of "**access until you pass**" · the corporate seat tutor cap. The counts (227 lessons / 3,487 questions) and the **100% pass rate** are confirmed — build with them.

---

# PART 1 — HOMEPAGE (`src/app/(marketing)/page.tsx`)

**New section order (top → bottom):**
1. Hero (dark) — *rewritten*
2. The honest math (loss-aversion + anchors) — *rewritten + moved up*
3. Not a question bank. An instructor. (contrast) — *sharpened to a true side-by-side*
4. The receipts (consolidated proof) — *merged from two stat sections*
5. The method (4 principles) — *kept, trimmed*
6. Built on the science of learning (team of engineers + scientists) — *new (replaces the founder strip)*
7. Free / Practice / Paper Pass (the ladder) — *Practice Subscription featured*
8. Final CTA + email capture — *kept, CTA upgraded*

Keep the existing `<Hairline />` 1px dividers between sections. Keep `JsonLd` (organization + website + FAQPage).

---

## 1.1 Hero — REWRITE

**Replaces:** the current dark hero — eyebrow "Canada's power-engineering academy"; H1 "Learn power engineering. Pass the SOPEEC exam."; the dense 4-sentence subhead; CTAs "Begin your training" / "See pricing"; trust line "Free to begin · no card required." — and the desktop-only `HeroGauge`.

**Principle:** Loss aversion + cognitive ease + in-group trust. Name the fear (the fail-tax), then immediately offer the lifeline. Replace the dense paragraph with one scannable subhead + trust chips. Bring the signature instrument to the phone.

**Exact copy:**

Eyebrow (mono readout):
> RE-EXAM FEE — $113.10 PER PAPER

H1 (serif; the second clause in indigo `text-indigo-400`):
> Find your weak spots here — **not in the exam room.**

Subhead (one tight line):
> Built on the science of learning by a team of engineers and scientists, reviewed by a 1st-class chief. 227 adaptive lessons and 3,487 audited questions — every concept tied to the gauge, the boiler, the alarm. Pay once. Access until you pass.

Trust chips (4, scannable — render as small pills, see layout):
> - 100% pass rate
> - 3,487 audited questions · 0 wrong keys
> - Reviewed by a 1st-class chief
> - Access until you pass

Primary CTA (→ `/onboarding`):
> Take the first lesson free

Secondary CTA (→ in-page anchor `#honest-math`):
> See the honest math

Microcopy (below CTAs):
> No card to start. The free lesson is the real thing, not a demo.

**HeroGauge** — mark the PASS line, use pass-line color, and **show it on mobile**. This requires a small, **authorized extension to the existing `HeroGauge` component** (an allowed change to an existing component — not a new component): today `src/components/marketing/hero-gauge.tsx` accepts only `value`. Add optional `size?: number`, `summitValue?: number`, and `colorMode?` props that forward to its inner `GaugeDial`. Do **not** wrap `HeroGauge` in another card — it already renders its own `bg-surface-1` instrument card.
- Value: `value={95}` (illustrative) → renders **emerald** since 95 ≥ 65 under pass-line color.
- Pass `summitValue={65}` (static "PASS" tick at 65) and `colorMode="pass-line"` (amber below 65, emerald at/above — see Part 11).
- Chip above dial: keep the small `Illustrative sample` chip so the number isn't read as a fabricated live stat.
- Figcaption: drop the long disclaimer sentence; use a clean descriptive line — "Your learning progress, tracked to exam readiness."
- **Recommended upgrade (Part 13):** instead of a static illustrative dial, make the hero gauge a **live, interactive** instrument tied to a one-question "watch the Chief teach" mini-demo — the needle climbs from 0 toward the 65% PASS line as the visitor answers. That makes the gauge real (reading the visitor's own input), honest, and the "aha" demo in one. If you build that, drop the `Illustrative sample` chip.

> **Founder-choice (see summary verify item I):** the recommended eyebrow leads with the fail-tax (above). If the founder prefers a proof-led open, the alternate eyebrow is `227 LESSONS · 3,487 AUDITED QUESTIONS` with H1 `Pass your SOPEEC paper. Every answer key checked.` (accent on "Every answer key checked."). Build the recommended one; leave the alternate as a one-line comment.

**Layout — MOBILE (375px, primary):**
- Full-bleed dark section, bg `#0F172A`, `min-h-[88vh]` (not forced full 100vh — leave a sliver of the next section visible to invite scroll). Container `max-w-content px-5`, `pt-14 pb-16`.
- Single column, left-aligned, vertical stack `gap-6`:
  1. Eyebrow pill (mono, indigo on `indigo-500/10` bg).
  2. H1 — `font-serif text-display-1 text-white`, accent clause `text-indigo-400`.
  3. **Compact gauge** — `HeroGauge value={95} size={188} summitValue={65}`, centered (it renders its own light instrument card that pops on the dark hero). This is the #1 mobile fix — the signature instrument must appear here. Place it **after the H1, before the subhead** so the eye gets headline → instrument → proof.
  4. Subhead — `text-sub text-slate-300`, `max-w-prose`.
  5. Trust chips — `flex flex-wrap gap-2`; each chip: `inline-flex items-center gap-1.5 rounded-pill border border-white/10 bg-white/5 px-3 py-1.5 text-label text-slate-200`; lead each with a 14px check/shield icon in `text-indigo-400`.
  6. CTA stack — primary `Button size="lg" fullWidth` (indigo, glow). Secondary as an underlined ghost text link below the primary (`text-slate-300 underline-offset-4`).
  7. Microcopy — `text-label text-slate-400`.
- **CTA placement:** primary CTA sits within the flow but, because of `min-h-[88vh]`, ensure it is reachable without long scroll; if the gauge pushes it down, drop gauge to `size={160}` on `<380px`. (Do not make the hero CTA sticky — the global mobile header sticky CTA in §6.1 covers persistence.)

**Layout — DESKTOP (≥1024px):**
- Two columns `lg:grid-cols-[1.1fr_0.9fr]`, `items-center`, `gap-16`, `pt-24 pb-28`.
- Left: the text stack (eyebrow → H1 → subhead → chips → CTA row `flex-wrap gap-3` → microcopy). CTAs side by side.
- Right: `HeroGauge value={95} size={248} summitValue={65}` in its luminous light card with the halo glow (existing treatment), now with the PASS tick.

**Color/contrast:** verify the trust microcopy (`text-slate-400` on `#0F172A`) clears WCAG AA 4.5:1; if not, bump to `slate-300`. The gauge needle at its illustrative value may render emerald (mastery zone) — that's the one allowed non-indigo, keep it.

**Motion:** keep `HeroEntrance` mount cascade (FADE_UP, 100ms manual stagger). The gauge sweeps + counts up via its inner spring (the "instrument coming alive" beat) — now seen on mobile. Reduced motion → everything at final state instantly (already handled by the components).

**Compliance:** $113.10 and the question/lesson counts are allowed truths. "every concept tied to the gauge…" matches the shipped product principle — keep literally true. No price shown in hero.

---

## 1.2 The honest math — REWRITE + MOVE UP

**Replaces:** the current "The honest math" section (currently lower on the page) that uses only the weak generic anchor ("Competing courses charge upward of $600 a paper … about $2,400 for a full 3rd Class … Here it is a one-time $1,499"). Move this section to **directly under the hero** and rebuild it on the strong, specific anchors with real loss aversion.

**Principle:** Loss aversion converted into arithmetic an engineer would run. Tribal framing ("Nobody hands you this trade") on top of the cost math. Every figure defensible.

**Section anchor id:** `id="honest-math"` (the hero's secondary CTA scrolls here).

**Exact copy:**

Kicker (eyebrow):
> THE HONEST MATH

Headline (serif; second sentence accent indigo):
> Failing isn't free. **Neither is the old way.**

Body:
> Nobody hands you this trade. Before anyone teaches you a thing, a full 4th class runs $1,400 to $1,500 in PanGlobal textbooks alone. Then the exam: miss the 65% pass mark by one percent and ABSA charges $113.10 to rewrite — and you wait for the next sitting. The books don't teach. The clock doesn't care. Every retry costs again. We do it the other way: one payment, access until you pass, and we never charge you to fail.

Bullets (4; each a mono figure + plain clause):
> - **$1,400–$1,500** — PanGlobal textbooks for a full 4th class, before a single hour of teaching
> - **$113.10** — ABSA's fee to rewrite one paper, the literal cost of missing by 1%
> - **The wait** for the next sitting — and the raise the ticket earns, still on hold
> - **$`{paperPassPrice('4th')}`** — Paper Pass, one time, access until you pass. No monthly clock, no charge to retry

Optional **desktop-only 5th bullet** (drop on mobile for cognitive ease):
> - **Upward of $600 a paper** at the competition — a book and a practice exam, with nobody teaching you

CTA (→ `/pricing`):
> See what passing costs

> **Note on "the wait":** the recommended copy above says "you wait for the next sitting" / "The wait for the next sitting" (safe). If the founder confirms the real SOPEEC/provincial re-sit cadence (§9), upgrade to "you wait **months** for the next sitting" / "**Months lost** to the next sitting" — the stronger loss-aversion wording.

**Layout — MOBILE:**
- `Card variant="feature" padding="lg"` (the faint-indigo wash card), `max-w-2xl mx-auto`.
- Vertical stack: kicker → serif headline (`text-display-2`) → body (`text-body text-text-secondary`) → bullets list → CTA `Button size="lg" fullWidth`.
- Bullets: `flex flex-col gap-3`; each `li` is `flex items-start gap-3`; the leading element is the **mono dollar figure** (`font-mono text-readout text-accent`, fixed-ish width) with the clause in `text-body text-text-secondary` beside it. The number is the visual anchor of each row — make it the boldest thing.

**Layout — DESKTOP:**
- Same feature card, `max-w-2xl` centered, more padding. Show the 5th bullet. The four/five figures form a clean left rail of mono numbers — reads like a cost readout.

**Motion:** wrap in `Reveal standalone` (scroll fade-up). Numbers may use the count-up only if cheap; otherwise static. Reduced motion → static.

**Compliance:** $1,400–$1,500 is **4th-class-specific** — this homepage section is explicitly framed as "a full 4th class," so it's honest here. $113.10, $399 from constants. Do not imply the Paper Pass refunds the ABSA fee — ABSA is named as the payee; "we never charge you to fail" is scoped to the platform.

---

## 1.3 Not a question bank. An instructor. — SHARPEN TO A TRUE SIDE-BY-SIDE

**Replaces:** the current two-card contrast ("The old way" vs "Power Eng Academy"). Keep the idea; rebuild as a deliberate **danger/calm comparison** with stronger, specific lines.

**Principle:** Direct contrast + loss aversion. The old way reads precarious (muted, faintly amber-warm); this way reads calm and solid (indigo-ringed). One glance tells the story.

**Exact copy:**

Eyebrow:
> WHY THIS IS DIFFERENT

Headline (serif):
> Not a question bank. An instructor.

Left card — header (muted/mono):
> THE OLD WAY

Left card — items:
> - $1,400–$1,500 in 4th-class books before a single hour of teaching
> - A six-month access clock — miss it and you buy again
> - A static bank of questions, no one explaining the misses
> - Pay $113.10 to ABSA every time you rewrite
> - Nobody to ask at 11 p.m. the night before

Right card — header (indigo/mono):
> Power Eng Academy

Right card — items:
> - Real instruction — one focused question at a time, worked through
> - Access until you pass — no clock, no second bill
> - Every concept tied to the gauge, the boiler, the alarm you'll face
> - Built to exact SOPEEC weightings — not a shuffled deck
> - The Chief knows your weak spots and works them with you — 60 messages a day

**Layout — MOBILE:**
- Stack the two cards (old way on top, ours below), `gap-5`. Both full-width.
- Left card: `Card padding="lg"`, neutral surface (`bg-surface-1`) with a muted mono header — convey "precarious" without alarm. **Keep amber reserved for warnings, so do not tint this card.** Header mono `text-text-muted`. Items: `flex flex-col gap-2.5`, each led by a small `lucide` `Minus` icon in `text-text-muted`.
- Right card: `Card variant="feature" padding="lg"` with `ring-1 ring-accent`. Header mono `text-accent`. Items each lead with a green `Check` (`text-success`).

**Layout — DESKTOP:**
- `grid sm:grid-cols-2 gap-5`, `items-stretch`, `max-w-3xl mx-auto`. Equal-height cards side by side — the contrast is strongest when the eye can sweep across matching rows. Consider aligning the rows conceptually (cost vs cost, clock vs access, etc.).

**Motion:** `RevealGroup` staggering the two cards in. Reduced motion → instant.

**Compliance:** all lines map to allowed truths. The "$1,400–$1,500" PanGlobal figure is **4th-class-specific**, so it is labelled "4th-class books" here per §0.3 (never show it unlabelled). No 3rd-class price appears beside it.

---

## 1.4 The receipts — CONSOLIDATE THE TWO STAT SECTIONS

**Replaces:** the current **two** separate stat strips — the "Saved vs competitors / 65% / ∞" trio near the top AND the "3,487 / 0 / 227" trio lower down. Merge into **one** substantial proof band, and add the honest pass-rate readout.

**Principle:** Data/authority as proof. Specificity itself sells the skeptic. Substantial "instrument readout" cards, not thin centered numbers. The **100% pass rate** leads — it's the single boldest proof.

**Exact copy:**

Eyebrow:
> THE RECEIPTS

Headline (serif):
> Rigorous preparation, honest numbers.

Sub:
> Every question independently audited. Every lesson written to the real SOPEEC syllabus. Nothing here you can't check.

Stat cards (5; mono figure + label + one supporting clause):
> - **100%** — Pass rate · every student who's reported their result has passed *(tone: success/emerald)*
> - **3,487** — Original questions, independently audited
> - **0** — Wrong answer keys *(tone: success/emerald)*
> - **227** — Adaptive lessons · the full path, foundation to exam-ready
> - **100** — Question, 3-hour exam simulator · real SOPEEC weighting, open-book

**Layout — MOBILE:**
- Eyebrow + serif headline (`SectionHeading`, centered) + sub.
- Stat cards in a **single column** on mobile (one card per row) — each card is **substantial**, not a bare centered number:
  - `Card padding="lg"`, left-aligned, with a thin **top accent rule** (`h-1 w-10 rounded-pill bg-accent`) at the top.
  - Inside: big mono figure (`font-mono text-big-stat leading-none`, capped to `text-5xl` on mobile) → label (`text-micro uppercase tracking-wide text-text-muted`) → one supporting clause (`text-body text-text-secondary`). This three-part structure is what makes a card read "substantial" vs "flimsy."
  - The "100%" and "0" cards use `tone success` (emerald figure) — earned-quality meaning. Lead the band with the 100% pass-rate card — it's the boldest proof.
- Keep the count-up animation on all numeric figures (incl. 100%).

**Layout — DESKTOP:**
- `grid lg:grid-cols-3 gap-5 max-w-4xl mx-auto`; first row 3 cards, second row 2 cards centered (or a 5-up row if it breathes). `items-stretch` for equal heights.

**Motion:** `RevealGroup` stagger; figures count up (reduced motion → final). The 100% can count up too (0→100) for a satisfying climb.

**Compliance:** every figure is an allowed truth (counts confirmed from `PROJECT_STATE.md`; 100% pass rate per §0.4). Pass-rate supporting clause: "every student who's reported their result has passed."

---

## 1.5 The method — KEEP, TRIM

**Replaces:** the current 4-principle section ("Instruction, not a quiz" / "Built on learning science" / "Anchored to the plant floor" / "SOPEEC-aligned, honestly independent"). Keep all four; tighten the bodies for tired-reader scannability.

**Exact copy (trimmed bodies):**

Eyebrow / title / sub (`SectionHeading`):
> THE METHOD
> A better way to earn the trade
> Not another question bank — an academy with a point of view about how engineers are made.

Cards:
> **Instruction, not a quiz** — One focused question at a time, worked examples, and feedback aimed at exactly what you missed. The way a chief teaches on the floor.
>
> **Built on learning science** — Retrieval practice, spaced repetition, and interleaving are built in, so what you study holds until exam day — not just until tonight.
>
> **Anchored to the plant floor** — Every concept ties to the gauge you'll watch, the alarm you'll chase, and the consequence if it's ignored. Knowledge you can stand on.
>
> **Adaptive and personalized** — The platform learns what you get wrong and reshapes your path in real time, so every session targets your weakest objectives. Mastery, not memorization.

**Layout:** unchanged from current — `RevealGroup` `grid sm:grid-cols-2 gap-5`; each `Card padding="lg"` with the `h-1 w-10 bg-accent` rule, serif `card-h3` title, body. Mobile single column.

**Motion / compliance:** unchanged. (The not-affiliated line now lives only in the footer — §6.4.)

---

## 1.6 Built on the science of learning — NEW (replaces the founder strip)

**Replaces:** nothing on the current page — this is **new**, and it replaces the earlier "founder strip" idea. No personal-founder narrative. Position the platform as engineered on proven learning science by a team of engineers and scientists.

**Principle:** Authority + aspiration. This audience respects rigor and responds to the language of modern learning science. Make the *method* the credential.

**Exact copy:**

Eyebrow:
> ENGINEERED TO MAKE IT STICK

Headline (serif):
> Built on the science of how people actually learn.

Body:
> Power Eng Academy is built by a team of engineers and learning scientists, reviewed by a 1st-class chief power engineer. It runs on the methods proven to make knowledge hold under pressure — so what you study is still there on exam day, and on the plant floor.

Four science pillars (mono kicker + one line each — buzzword-forward but real):
> - **Spaced repetition** — the right review at the right moment, so it never fades before the exam.
> - **Active recall** — you retrieve the answer instead of re-reading it. Retrieval is what builds memory.
> - **Adaptive mastery** — the path reshapes around your weak spots in real time. You advance when you've actually mastered it.
> - **Plant-floor anchoring** — every concept tied to the gauge, the alarm, and the consequence. Knowledge you can stand on.

CTA (→ `/science`, ghost):
> See how it works

**Layout — MOBILE:**
- `Card variant="feature" padding="lg"`, full-width. Eyebrow → serif headline → body → the four pillars as a `flex flex-col gap-3` list (each: mono indigo kicker + one body line) → ghost CTA full-width.

**Layout — DESKTOP:**
- `max-w-4xl mx-auto`. Headline + body centered, then the four pillars as a `grid sm:grid-cols-2 gap-5` of small cards (each `h-1 w-10 bg-accent` rule + mono kicker + line). CTA centered below.

**Motion:** `RevealGroup` stagger across the four pillars. Reduced motion → instant.

**Compliance:** "team of engineers and scientists" and "built on the science of learning" per §0.4 (founder-directed positioning). The four methods are the real product pedagogy (CLAUDE.md §3–4). No personal-founder claims, no photo, no name.

---

## 1.7 The ladder (Free / Practice / Paper Pass) — 3 CARDS, PRACTICE FEATURED

**Replaces:** the current 2-card ladder (Free $0 / Paper Pass From $399). Go to **three** cards and give the **Practice Subscription** real estate — a lot of candidates just want the question bank and exam sim, and that demand should convert here instead of bouncing.

**Principle:** A clear ladder with three honest entry points. Two paid products, two intents: drill now (Practice) vs own your paper (Paper Pass).

**Exact copy:**

Eyebrow / title (`SectionHeading`, centered):
> THREE WAYS IN
> Start free. Drill, or own your paper.

Free card:
> **Free** · $0 · no card
> Your first lesson, the placement diagnostic, and where you're starting.
> CTA: **Start free**

Practice Subscription card:
> **Practice** · $`{PRICES_CAD.PRACTICE_MONTHLY}`/mo
> Just want to drill? The full 3,487-question bank, unlimited practice exams, and the 100-question simulator. Switch papers anytime for $`{PRICES_CAD.PRACTICE_PAPER_SWITCH}`.
> CTA: **Start practising**

Paper Pass card (featured; **POPULAR**):
> **Paper Pass** · From $`{paperPassPrice('4th')}` · one-time · until you pass
> The whole platform for the paper you're writing — every lesson, the Chief, the full bank, the simulator. One payment, no monthly clock. Less than the books alone.
> Badge: **POPULAR**
> CTA: **See pricing**

**Layout:** `RevealGroup grid md:grid-cols-3 gap-5 max-w-4xl`. The Paper Pass card is featured (`Card variant="feature"` + accent ring) with the amber **POPULAR** `Badge tone="amber"` (the one intentional amber accent, §0.6). Mobile: stack with the **featured Paper Pass card first**, then Practice, then Free.

**Motion / compliance:** prices resolve from `PRICES_CAD` / `paperPassPrice('4th')`. "3,487-question bank" matches the receipts. "Less than the books alone" is the 4th-class anchor folded in honestly. Keep `$` interpolation.

---

## 1.8 Final CTA + email capture — KEEP, UPGRADE CTA

**Replaces:** the current email-capture-only closing section.

**Principle:** One last primary action (the product), with the newsletter as a clearly secondary capture.

**Exact copy:**

Headline (serif):
> Start free. Earn it.

Sub:
> Take the first lesson and see where you're starting — before you pay a cent. If it doesn't move you forward, you've spent nothing.

Primary CTA (→ `/onboarding`):
> Take the first lesson free

Then, visually separated, the newsletter:
> **Exam guidance, in your inbox** — Short, practical notes on passing your next paper. No noise — leave anytime.
> (EmailCaptureForm, ctaLabel "Get study tips")

**Layout:** centered stack `max-w-2xl`. Product CTA (`Button size="lg"`) is the dominant element; a hairline or spacing separates it from the smaller email form. On mobile the product CTA is full-width; the email form stacks (input → button) per the existing form.

**Motion:** `Reveal standalone` fade-up; reduced motion → final state instantly.

**Compliance:** no disclaimer in this section (the single not-affiliated line lives only in the footer — §6.4). Email CTA stays the soft "Get study tips" so it isn't confused with the product CTA.

---

# PART 2 — THE ONBOARDING FUNNEL (`src/modules/onboarding`)

The live flow is 7 phases: `exam_select → hook_question → calibrate → analyzing → reveal → price → email`. Keep the structure; apply the fixes below. (Dead code — `welcome-step.tsx`, `persona-step.tsx`, `class-date-step.tsx` — is out of scope; leave it or delete it, your call, but do not wire it in.)

**Global funnel fixes:**
- **Interpolation tokens (use these names consistently):** `{className}` = the class label (e.g. "4th Class"); `{firstName}` = derived from the single name field collected at exam-select; `{weeks}` = the computed weeks-to-ready from the chosen pace. **Suppress any line whose token can't be resolved** (never render a blank or a fabricated value).
- **Progress numbering consistency:** make every step use the same scale. Today `StepShell` shows "N / 7" while `reveal/price/email` hardcode "Step 5/6/7 of 7" in their eyebrows and `analyzing` shows none. Pick one system (recommended: keep the `StepShell` rail "N / 7" everywhere and **remove** the redundant "Step X of 7" prose eyebrows on reveal/price; give `analyzing` the rail too). The user should always know where they are.
- **Thumb zone:** confirm the footer primary CTA is reachable on a 375px screen without hunting; if a step's body is tall (exam-select with 6 cards + inputs), make the footer CTA sticky to the viewport bottom within the funnel container.

---

## 2.1 Step 0 — Exam select — POLISH

**Replaces:** minor copy only; the step works well.

**Keep:** eyebrow "Your exam"; title "Which paper are you writing?"; subtitle "Pick the exact paper you're studying for — I'll build your path around it."; group labels "4th Class — the entry ticket" / "3rd Class — the job and the raise"; paper cards from `PAPER_META`; name + optional exam-date inputs; the 3-state CTA.

**One change:** reframe the subtitle to the science/path language —
> Pick the exact paper you're studying for — we'll architect your learning path.

**Layout/motion:** unchanged (cards `min-h-[64px]`, single column, slide-in name/date region, footer CTA). Good tap targets already.

**Compliance:** no claims at risk.

---

## 2.2 Step 1 — Hook question — REFRAME AS "ESTABLISH A BASELINE"

**Replaces:** the "Real exam question" framing (the questions are illustrative/`needs_human_verification`, and `getFunnelQuestion` shows only the 4A or 3A1 question regardless of the exact paper picked, so the literal "real exam question" label can mismatch). Reframe the whole hook + diagnostic as **establishing a baseline** — which is exactly what it does and reads as rigorous, not salesy.

**Principle:** The product is a learning platform — it learns what you know. Lead with that: "let's establish a baseline."

**Exact copy changes:**
- Eyebrow: replace `"{paper} · Real exam question"` →
  > Let's establish a baseline
- Title (keep name personalization):
  > First, let's see what you already know, {firstName}.
- Subtitle: replace "It's a preview of what's on the real exam." →
  > Answer honestly — this isn't scored. We're finding your starting point.
- Feedback copy: "Solid. That's a real exam question and you got it right." → "Solid — you've got this one." The wrong-answer line "Good to know — this is exactly the kind of gap we close together." is fine.

**Layout/motion:** unchanged (`OptionButton` rows ≥54px, feedback callout).

**Compliance:** "establish a baseline" is literally what the diagnostic does — accurate and on-brand. Don't label illustrative samples as "real exam questions."

---

## 2.3 Step 2 — Calibrate (diagnostic) — KEEP

**Replaces:** nothing — the 6-question diagnostic with per-question teaching feedback is excellent and on-voice. Keep all copy.

**Framing:** keep this as part of "establishing your baseline" (continues §2.2). The diagnostic identifies which topics you're strong/weak on (from the questions you get right) — that's what feeds the personalized path the next step architects. No readiness *number* is shown.

**Compliance:** the diagnostic teaching content is safety-adjacent (LOTO, latent heat figure 2,257 kJ/kg, "leading cause of boiler explosions," etc.) — these are illustrative samples per the source. Keep them as currently shown; founder/SME verification of any safety fact remains a launch gate (CLAUDE.md §13).

---

## 2.4 Step 3 — "Architecting your learning path" (no readiness number)

**Replaces:** the current 3.5s "Analyzing your diagnostic…" wave → "Diagnostic complete. / You're ready to begin studying {class}." screen. Keep the brief processing beat, but make it about **building the personalized path from what they got right and wrong** — not a readiness score. (There is no readiness *number* in this funnel; the product is a learning platform driven by the lessons and questions they master.)

**Principle:** Investment + science. The work the platform does *for them* — turning their baseline into a custom path — is the payoff. Lean on the learning-science language.

**Exact copy (two-phase):**

Phase 1 — the build beat (≤2.5s, existing gradient sweep):
> Architecting your learning path…

Phase 2 — result:

Title (serif):
> Your path is ready, {firstName}.

Body:
> We've taken your baseline and built a path across every SOPEEC objective for {className} — sequenced to hit your weak spots first, with spaced repetition and active recall baked in so it holds until exam day.

Supporting line (mono kicker, optional):
> 227 lessons · 3,487 questions · adapted to you

CTA (`Button size="lg"`):
> See my path →

**Layout — MOBILE:** centered column, `min-h-[55vh]`, `gap-6`: build-beat (sweep + label) → on completion, a green check or a short "path" motif → title → body → CTA. No gauge, no number.

**Layout — DESKTOP:** same, more whitespace.

**Motion:** Phase-1 sweep (≤2.5s) → Phase-2 fade/rise in (existing pattern). Optionally animate a few "path nodes" drawing in to preview the route. Reduced motion → show the result immediately, still require the CTA click.

**Compliance:** no readiness number, no score, no predicted outcome. "Adapted to you / hit your weak spots first" is true — the diagnostic baseline seeds the path. Counts match the receipts.

---

## 2.5 Step 4 — Reveal (path + pace) — ADD FLOOR HONESTY

**Replaces:** keep the subway-map route + pace presets (Steady/Focused/Intensive) + slider + live date callout. Fix the slider's "nothing moves" feeling honestly.

**Principle:** When the grind floor binds (e.g., 4th class floors at 13 weeks, so Focused 7h and Intensive 12h both show ~13 weeks), state it as integrity, not a bug.

**Exact copy:**
- Keep the eyebrow (or convert to the rail per the global numbering fix), title "Here's your path to your {className}, {firstName}.", route label "Your route to the ticket", and the `{chapters} chapters · {objectives} objectives · your adaptive tutor at every step` line.
- When `weeks === floorWeeks` (the floor binds), append to the amber live-date callout:
  > {weeks} weeks is the fastest we'd pace {className} properly. We won't pretend a slider changes that.
- Keep "Set your pace" + "Pick a preset or drag the slider — the finish date updates live." and the target-date line.
- CTA: keep **See my study plan**.

**Layout:** unchanged; ensure the SVG route's horizontal overflow is contained on 375px (it already uses `overflow-x-auto` and is `aria-hidden`; the textual chapter/objective count carries the real info).

**Motion / compliance:** unchanged. The floor message is an honesty asset.

---

## 2.6 Step 5 — Price (the close) — REWRITE (anchor + risk reversal + mobile order)

**Replaces:** the current price step — headline "You're {N} weeks from your {class} ticket."; Free card stacked **on top** on mobile (paid card below the fold); paid card with the "ACCESS UNTIL YOU PASS" badge and the feature list including "Honest readiness score…"; CTA "Get the Paper Pass"; no price anchoring at the decision moment; no plainly-stated guarantee.

**Principle:** This is the decision screen. Put the conversion target first on mobile, anchor the price against the real costs, and state the risk reversal in plain words — the single strongest weapon against fear of failing.

**Exact copy:**

Headline (serif; `{weeks}`/`{className}` are real system values, not placeholders):
> You're {weeks} weeks from your {className} ticket. Don't write it twice.

Subhead:
> Find your weak spots here — not in the exam room, where missing by 1% costs $113.10 and a wait for the next sitting.

**Paper Pass card** (highlighted; **first on mobile**):
- Floating badge (`Badge tone="live"`):
  > ACCESS UNTIL YOU PASS
- Kicker (mono accent):
  > PAPER PASS
- Price: `${paperPassPrice}` (class-aware: 4th $399 / 3rd $449), caption:
  > one payment · no monthly clock · no charge to retry
- Features (drop the "readiness score" bullet per the audit):
  > - 227 guided lessons — every concept tied to the gauge, the boiler, the alarm
  > - 3,487 original questions, independently audited — zero wrong answer keys
  > - The Chief — knows your weak spots, one focused question at a time, 60 messages a day
  > - 100-question, 3-hour open-book exam simulator, scored to the 65% pass mark
  > - Built to exact SOPEEC weightings, reviewed by a 1st-class chief
- **Anchor line** (class-aware — see note):
  > $`{price}` once — against $1,400–$1,500 in PanGlobal books alone, plus $113.10 every time you rewrite.
- **Risk-reversal line** (plain words):
  > Access until you pass. Take as many tries as you need — you still pay once. We never charge you to fail.
- CTA:
  > Get the Paper Pass →

**Free card** (second on mobile):
- Kicker "Free", price "$0", caption "no card required".
- Features: "Your first lesson — free" / "See your full path" / "Your starting baseline (the diagnostic)".
- CTA (ghost): "Start with the free lesson →"

Footer microcopy (centered, muted):
> Free is the real first lesson — no card. Upgrade only when you're ready.

Tertiary option (small centered link beneath the cards — a lot of people just want to drill):
> Just want practice? The full bank + exam sim — Practice Subscription, $`{PRICES_CAD.PRACTICE_MONTHLY}`/mo →
(links to `/pricing#practice`)

> **CLASS-AWARE ANCHOR (mandatory, §0.3):** the anchor line above is written for 4th class. On a **3rd-class** funnel, the price is **$449** and the PanGlobal $1,400–$1,500 figure does **not** apply — render instead:
> > $`{paperPassPrice('3rd')}` once — and every rewrite costs $113.10 at ABSA. Pay us once; pass on your terms.
> Implement the anchor line as a class switch, not a hardcoded string.

> **Risk-reversal accuracy (§9):** "Access until you pass / we never charge you to fail" must mean access never expires until you pass (no second bill) — confirmed against the actual entitlement. It is **not** a cash refund; do not write "money back" unless the founder confirms a refund policy exists.

**Layout — MOBILE (the key fix):**
- Order: heading block → **Paper Pass card FIRST** → Free card second → footer microcopy.
- Paper Pass card: 2px accent border + the existing glow shadow + the floating "ACCESS UNTIL YOU PASS" badge (keep the `pt-8` clearance). Inside: kicker → big mono price → caption → features `ul` → **anchor line** (small, `text-label text-text-secondary`, the dollar figures in mono) → **risk-reversal line** (`text-body`, slightly emphasized, maybe a 3px left `Callout`-style rule in indigo) → CTA `Button fullWidth`.
- Free card: plain border, surface-1, the lighter option.

**Layout — DESKTOP:**
- `flex sm:flex-row sm:items-stretch gap-5`: Paper Pass **left/primary**, Free right (or Paper Pass right with a visual emphasis — but lead-left is fine on desktop since both are visible). Equal heights. Anchor + risk-reversal lines live inside the Paper Pass card under the features.

**Motion:** section fade-in; CTA `whileTap` (existing Button). Reduced motion → instant. No price "slash" animation.

**Compliance:** price from `PRICES_CAD` (class-aware). Anchor figures are allowed truths and class-correct. Risk reversal scoped to the platform; ABSA fee correctly attributed. **"Honest readiness score" feature bullet removed** (exceeds truths). `{weeks}` must derive from the user's real pace/date; if none, suppress "Don't write it twice." reduces to "You're on the path to your {className} ticket."

---

## 2.7 Step 6 — Email (account creation) — KEEP

**Replaces:** nothing substantive — the close is clean and low-friction (confirmed user, no verification wall, CASL consent unchecked, instant `/learn`). Keep all copy.

**Optional polish:** the plan-aware heading is good ("Create your free account." / "Create your account."). Consider a one-line reassurance above the form for paid selectors:
> One payment when you're ready — no monthly clock. Your access doesn't expire until you pass.
(Only if true per §9.)

**Compliance:** CASL consent stays unchecked by default (compliant). Keep honeypot.

---

# PART 3 — PRICING PAGE (`src/app/(marketing)/pricing/page.tsx`)

The pricing page is already the strongest surface and already uses the strong anchors. Apply the fixes below.

## 3.0 Feature the Practice Subscription up top
**Replaces:** the current layout, where the Practice Subscription sits in its own lower section below the primary plan cards — a lot of candidates just want the question bank + exam sim, so that demand should be visible immediately, not buried. Promote Practice into the main plan ladder so the primary entry points read **Free / Practice ($`{PRICES_CAD.PRACTICE_MONTHLY}`/mo) / Paper Pass (POPULAR) / Class Pass**, using the existing `PlanCard` for the `practice_sub` plan (update its bank size to **3,487**). Keep a deeper Practice detail section below if useful.

## 3.1 Keep the POPULAR badge
**Keep** the amber **POPULAR** badge on the Paper Pass `PlanCard` (in `src/modules/payments/components/plan-card.tsx`). It's the one intentional amber accent (§0.6) and it earns the contrast at the decision point. If the live badge currently reads "Recommended," change the text to **POPULAR**.

## 3.2 Fix the per-class price strip on mobile
**Replaces:** the `grid-cols-2 sm:grid-cols-5` strip, which on a 375px phone renders 5 prices as 3 rows with the 5th cell ($2,199 / 1st) stranded alone. Change mobile to a clean **single-column list** (price left, class label right, hairline between rows); keep the 5-up row at `sm`. No stranded cell.

## 3.3 Add a guarantee/trust block + pass-rate honesty
**Adds:** a compact reassurance block near the plan ladder (the current trust strip — "Secure checkout via Stripe / Transparent total / Access until you pass / Subscriptions cancel anytime" — is good; extend it):
> - Add: **100% pass rate** · every student who's reported their result has passed.
> - Add a one-line plain risk reversal as a **caption row directly beneath the plan grid** (full-width, centered, `text-label text-text-secondary`):
>   > Access until you pass — your access doesn't expire until you do. One payment, no second bill.

## 3.4 Flesh out the Teams card
**Replaces:** the thin Teams card (currently one paragraph with a duplicated "centralized billing" phrase and none of the defined seat features). Render `teams.tagline` (drop the appended duplicate sentence) plus the real feature list from `PRICING_PLANS` (`corporate`): "Every paper of every class, per seat / Team progress reporting / Centralized billing & seat management / Priority onboarding & support." For the corporate Chief access, render it **without a hard per-seat message number** (e.g., "The Chief for every seat") until the "600 messages/day/seat" cap is founder-verified (see §9). No invented copy — use the config strings.

## 3.5 (Eng follow-up, note only) High-intent routing
The hero passes ("Choose your paper" / "Get a Class Pass") route to `/onboarding`, not checkout. That's acceptable for now (price/Stripe key resolve in the funnel). **Note for backlog:** consider deep-linking these into the paper-picker step so a ready buyer reaches checkout faster. Do not change routing in this pass unless the founder asks.

**Compliance:** keep `INCUMBENT_*` anchors as "upward of / can run" (conservative). Keep the $1,400–$1,500 / $113.10 lines (already present). **Remove the pricing-page not-affiliated badge** — the single legal disclaimer now lives only in the footer (§6.4). Counts confirmed (3,487).

---

# PART 4 — THE SCIENCE PAGE (repurpose `src/app/(marketing)/founder/page.tsx`)

**Replaces:** the near-empty "build in public" founder page (hero + two "Coming soon" cards + disclaimer). **No founder section / no personal narrative.** Repurpose this route into a **"The Science of Learning"** page — the long version of the homepage §1.6 block — that positions the platform as engineered on proven learning science by a team of engineers and scientists.

> **Route note:** keep the existing `/founder` route file but retitle the page, OR rename the route to `/science` (and update the §1.6 + nav links to match). Either is fine; renaming to `/science` is cleaner. Pick one and apply it consistently.

**Principle:** Authority + aspiration. Make the *method* the credential. Buzzword-forward but every method is real product pedagogy (CLAUDE.md §3–4).

**New page structure:**

1. **Hero.**
   - Eyebrow: > THE SCIENCE
   - H1 (serif): > Engineered to make it stick.
   - Subhead: > Power Eng Academy is built by a team of engineers and learning scientists, reviewed by a 1st-class chief power engineer — on the methods proven to make knowledge hold under pressure. 227 adaptive lessons. 3,487 audited questions. A 100% pass rate.

2. **The methods** (the core). Four-to-five cards, each a method + one plain line of why it works:
   > - **Spaced repetition** — Reviews timed to the moment just before you'd forget, so nothing fades before exam day.
   > - **Active recall** — You retrieve the answer instead of re-reading it. Retrieval is what actually builds durable memory.
   > - **Adaptive mastery learning** — The path reshapes around your weak spots in real time; you advance only when you've truly mastered each objective.
   > - **Interleaving** — Mixed practice across topics, the way the real exam mixes them — so you can switch gears under pressure.
   > - **Plant-floor anchoring** — Every concept tied to the gauge, the alarm, and the consequence. Knowledge you can stand on.

3. **Built to the standard.** A short trust block:
   > Built to exact SOPEEC weightings. Every question independently audited — 3,487 of them, zero wrong answer keys. Reviewed by a 1st-class chief power engineer, the highest ticket in the trade.

4. **CTA** (keep): "Start free" + "Read the blog".

**Layout:** calm single-column rhythm. Methods as a `RevealGroup grid sm:grid-cols-2 gap-5` of `Card padding="lg"` (each: `h-1 w-10 bg-accent` rule + serif `card-h3` method name + body line). Mobile single column. Tap targets ≥44px.

**Motion / compliance:** `Reveal`/`RevealGroup` as today. All claims per §0.4 (team/science positioning, counts, 100% pass rate). No founder name/photo/story. No disclaimer on this page (footer carries the single legal line, §6.4).

---

# PART 4B — COURSES / CURRICULUM PAGE (`src/app/(marketing)/courses/page.tsx`)

**Replaces:** the curriculum/courses page's stale or missing headline stats. The founder flagged the curriculum section doesn't show accurate details.

**Change:** surface the real, current numbers prominently on the courses page — **227 lessons · 3,487 audited questions · 0 wrong answer keys · 100% pass rate · built to exact SOPEEC weightings.** Use the same substantial instrument-readout stat cards as the homepage receipts (§1.4) and the same Space-Mono figures. Per-class/per-paper detail blocks should reflect the real syllabus tree and weightings already in the catalog data. Pull counts from the data, not hardcoded literals where a live count is available.

**Compliance:** counts confirmed (§9-1); pass rate per §0.4.

---

# PART 5 — SEO / METADATA (`src/modules/marketing/seo.ts`, page metadata)

## 5.1 Lead metadata with the positioning + anchors
**Replaces:** current titles/descriptions that lead with generic "guided, SOPEEC-aligned prep."

- **Home description** → lead with the lifeline + the proof:
  > Find your weak spots here — not in the exam room. Built on the science of learning by a team of engineers and scientists, reviewed by a 1st-class chief — 227 lessons, 3,487 audited questions, a 100% pass rate. One payment, access until you pass. Start free.
- **Pricing description** (keep current shape; it already cites $399/$449 and the textbook anchor) — keep, but ensure the $600/$2,400 generic anchor is consistent with the page body.

## 5.2 Expand LANDING_FAQ
**Adds** to the existing 5 FAQs (keep all current ones). Add:
- **Q: "What happens if I fail?"** →
  > A: You don't pay us again. A Paper Pass is one payment and your access doesn't expire until you pass — no monthly clock, no second bill. (The ABSA re-exam fee of $113.10 is the regulator's, not ours.)
- **Q: "Are the questions really audited?"** →
  > A: Yes — 3,487 original questions, independently audited, with zero wrong answer keys. We write everything to the real SOPEEC syllabus; we never copy anyone's material.
- **Q: "Do people actually pass?"** →
  > A: So far, yes — a 100% pass rate; every student who's reported their result has passed. We publish it honestly and update it as the numbers grow.

(These feed the `FAQPage` JSON-LD automatically.)

## 5.3 Keep the SEO guards
Leave `siteUrl()` localhost guard, canonicals, OG, sitemap untouched. Update the **root** `app/layout.tsx` default description to the real counts (227 lessons / 3,487 questions) and the 100% pass rate.

**Compliance:** every metadata claim ⊆ allowed truths (§0.4). The 100% pass rate is allowed.

---

# PART 6 — CHROME (header / nav / footer) & FORMS

## 6.1 Mobile header — surface the primary CTA (high impact)
**Replaces:** the mobile header, which shows only the wordmark + hamburger; "Start free" is buried one tap behind the menu icon — the single most important conversion action is hidden from a thumb-scroller.
**Change:** add a persistent, compact **"Start free"** button in the mobile header bar itself (right of the wordmark, left of / replacing the hamburger, or as a small pill). `Button size="sm"` (≥44px), indigo. Keep the hamburger for nav links. This is the always-visible thumb-zone conversion entry.

## 6.2 Nav label consistency
**Replaces:** "Curriculum" in the header vs "Courses" in the footer + page title for the same `/courses` route. Pick **"Courses"** everywhere (matches the route, footer, and `<title>`).

## 6.3 "The Method" anchor target
The header links `/#method`. Ensure the homepage method section has `id="method"` (it does). Keep the link; from non-home pages it navigates home then scrolls — acceptable.

## 6.4 Footer — legal + tap targets
**Adds:** Privacy and Terms links to the footer. Increase wrapped-row spacing so each link is a ≥44px target. Keep the copyright line and the **single site-wide not-affiliated disclaimer here** — one minimal line, kept for legal protection. It is removed from every other surface per the no-disclaimers direction.

## 6.5 Forms — keep
Email capture ("Get study tips") and referral form are fine. Keep the soft newsletter CTA distinct from the product CTA. Keep honeypots, aria-live status, network-failure copy.

**Compliance:** nothing at risk; these are UX/structure fixes.

---

# PART 7 — GLOBAL COMPLIANCE CHECKLIST (run before merge)

- [ ] Every displayed price resolves from `PRICES_CAD` / pricing helpers — **no hardcoded price literals** in copy.
- [ ] All class-specific anchors are **class-aware** (4th vs 3rd; PanGlobal clause dropped on 3rd). §0.3
- [ ] No claim exceeds the allowed-truths set (§0.4). No predicted exam score; no "faster"; no raise dollar figure; no fabricated testimonials. (The 100% pass rate and a POPULAR badge are allowed.)
- [ ] "The Chief" described by behavior; never "AI tutor." 60/day paid, 10/day free.
- [ ] $113.10 always attributed to ABSA; never implied refunded/waived by the Paper Pass.
- [ ] "Access until you pass" wording matches the real entitlement (no "money back" unless confirmed). §9
- [ ] Hook reframed as "establish a baseline"; sample questions not called "real exam questions." §2.2
- [ ] Pass rate stated as **100%** (clause: "every student who's reported their result has passed").
- [ ] No funnel readiness number/score — the funnel is baseline → architect the path. §2.4
- [ ] No per-seat tutor message number on the Teams card until §9-10 is confirmed.
- [ ] The single not-affiliated line lives in the **footer only**; not repeated on other surfaces.
- [ ] Indigo single-accent, except the one intentional amber **POPULAR** badge. Emerald = earned, red = fail.
- [ ] Readiness gauges use `colorMode="pass-line"` (amber 0→65, emerald 65→100, PASS tick); per-topic mastery surfaces unchanged. (Part 11)
- [ ] Splash shows once per session, preloads real signals, hard-caps at ~4s, reduced-motion-safe. (Part 10)
- [ ] No dead-end screens — every terminal/empty state has a forward CTA. (Part 12.2)
- [ ] Paid passes reach Stripe checkout (no free-account-on-"buy"); funnel persists paper + pace. (Part 12.2)
- [ ] Three type voices respected (serif headlines / Inter body / Space Mono numbers).
- [ ] Mobile-first: signature gauge visible on mobile; tap targets ≥44px (options ≥54px); primary CTA in thumb zone; price step shows Paper Pass first on mobile.
- [ ] All motion gates on `useReducedMotionSafe()` with instant fallback; no confetti/shake/flash.
- [ ] WCAG AA contrast verified on dark hero microcopy and all new text.

---

# PART 8 — SUGGESTED BUILD ORDER (each step ships green independently)

Per the founder's working style, ship each change set independently green (build + lint + tests + E2E), reviewed before the next.

**P0 — audit blockers (do first; Part 12.5):** the commerce spine (Paper/Class Pass checkout + the funnel paid path), the public lesson preview (anon RLS + a CTA), `(marketing)/not-found.tsx`, the review/practice dead-ends, and Terms + Privacy pages. These break revenue and core promises — they outrank the copy work.

**Then the gauge (Part 11)** — small, self-contained, zero-risk via opt-in prop; ship early.

**Then the marketing rebuild:**
1. **Price step** (§2.6) — highest conversion leverage; isolated component.
2. **Analyzing → "Architecting your learning path"** (§2.4) — no readiness number.
3. **Homepage hero** (§1.1) incl. mobile gauge.
4. **Homepage honest-math + contrast + receipts** (§1.2–1.4).
5. **Science section (§1.6) + Science page (Part 4).**
6. **Method + ladder + final CTA** (§1.5, 1.7, 1.8).
7. **Hook reframe + funnel polish + numbering** (§2.1, 2.2, 2.5, global).
8. **Pricing page fixes** (Part 3).
9. **Chrome + SEO + forms** (Parts 5, 6).
10. **Splash / preloader** (Part 10) — behind the first-visit gate so it can't regress repeat-visit or in-app flows.
11. **Best-in-class UX upgrades** (Part 13) — aha demo, sticky mobile CTA, guarantee badge, career ladder, blog CTAs.

---

# PART 9 — WHAT THE FOUNDER MUST CONFIRM (do not ship these as written without sign-off)

1. **Counts (227 lessons / 3,487 questions)** — confirmed from `PROJECT_STATE.md`; building with **3,487**. Say the word to round to "3,500+".
2. **100% pass rate** — confirm this is how you want it stated. Building it with the supporting clause "every student who's reported their result has passed" (a precise, bulletproof framing). If you want it bare ("100% pass rate"), drop the clause.
3. **$113.10 ABSA re-exam fee** — confirm current and for the target province(s). (An old internal doc says $165 — see #11.)
4. **$1,400–$1,500 PanGlobal 4th-class textbooks** — confirm current.
5. **The raise** — keep qualitative ("the raise the ticket earns") unless you verify a specific figure (a "$8,000–$15,000+/yr" figure is currently live on the pricing page — verify or remove).
6. **"Months" until the next sitting** — confirm the real SOPEEC/provincial re-sit cadence; if confirmed, upgrade "the wait" → "months." If not, keep "the wait for the next sitting."
7. **"Access until you pass" meaning** — confirm it means access never expires until you pass (one payment, no second bill). The risk-reversal copy assumes this. It is **not** a cash refund unless you say so.
8. **The science positioning** — "built by a team of engineers and scientists" / "built on the science of learning" (§1.6, Part 4). Confirm this is accurate to how you want the team described.
9. **Hero open** — choose the recommended fail-tax eyebrow (§1.1) or the proof-led alternate.
10. **Corporate seat tutor cap** — confirm "600 messages/day/seat" (in `TUTOR_FAIR_USE` / `PRICING_PLANS`) before it appears on the Teams card (§3.4). Until confirmed, the card shows "The Chief for every seat" with no number.
11. **Retire the old blueprint** — `docs/MARKETING_FUNNEL_BLUEPRINT.md` is pre-rename and conflicts with this guide (it says $165 re-exam vs our $113.10, $12,000–$18,000 raise, "AI tutor", old subscription pricing). Confirm which re-exam figure is correct ($113.10 per the founder brief + live pricing page, or $165), then archive/delete the old blueprint so no one builds from it.

---

# PART 10 — SPLASH / PRELOADER (first-visit brand entry)

**New.** A full-screen branded splash shown the FIRST time a visitor hits the marketing site, that also genuinely preloads so nothing loads after they enter. Reuses the existing `BrandLoading` wordmark.

**What already exists:** `src/components/ui/brand-loading.tsx` renders the pulsing "● Power Eng Academy" wordmark + the tagline **"Your ticket to success"** — used today only as the authed app-shell loader. The splash reuses the wordmark + pulse; it adds the left→right reveal, the loading bar, the overlay, and first-visit/preload logic.

**Build order:**
1. Extract a shared `BrandWordmark` (indigo dot + serif "Power Eng Academy" + the pulse `opacity:[1,0.7,1]` / `scale:[1,0.98,1]` / 1.6s easeInOut infinite; reduced-motion → static) from `brand-loading.tsx`; have `BrandLoading` consume it (no behavior change).
2. New `src/components/marketing/brand-splash.tsx` (`'use client'`): fixed full-screen overlay `fixed inset-0 z-[100] grid place-items-center bg-bg`, `role="status" aria-busy` + `sr-only "Loading…"`; wordmark/subheading/bar are `aria-hidden`. Renders OVER already-painted SSR content (no SEO/layout impact).

**Sequence + exact copy:**
- Wordmark: **Power Eng Academy** (the `BrandWordmark`), pulsing immediately for ~2–3s.
- Subheading: **"Your ticket to success"** — STATIONARY left→right reveal via clip-path: `initial {clipPath:'inset(0 100% 0 0)'}` → `animate {clipPath:'inset(0 0% 0 0)'}`, 0.7s EASE `[0.2,0.8,0.2,1]`, delay 0.3s (text doesn't move — GPU-cheap wipe). Style `text-sm text-text-muted`.
- Loading bar: a thin pill under the subheading — track `h-[3px] w-[220px] max-w-[60vw] rounded-pill bg-surface-2`; fill = `bg-progress` (the indigo→emerald brand gradient — foreshadows the gauge pass-line), width `${displayed}%`, `transition-[width] duration-fast`. Animates 0→100.

**Genuine preload (drive the bar from REAL signals, not a fake timer):**
- `await document.fonts.ready` (main anti-reflow signal — Crimson Pro / Inter / Space Mono).
- a `window` `load` promise (resolve immediately if `document.readyState==='complete'`).
- optional image `decode()` for any hero art (none today — hero is inline SVG; build the hook to accept a URL list for future art/OG images).
- fire `router.prefetch('/onboarding' | '/pricing' | '/login')` for warmth (NOT awaitable in App Router — don't drive the bar from it; also render hidden `<Link prefetch>` as belt-and-suspenders).
- Aggregate: `displayed` eases (rAF) monotonically toward `resolved/total*100`, slow-creeps to ~90% so it always looks alive; snaps to 100 only when ALL signals resolve AND the min-visible time has elapsed.

**Timing:** `MIN_VISIBLE = 2000ms` (guarantees the pulse reads), `MAX_VISIBLE = 4000ms` HARD CAP (never trap the user if a signal hangs). Dismiss = `max(min-visible, all-signals)`, never past the cap. Handoff: overlay `animate opacity→0`, 0.4s EASE, then unmount → the SSR-painted homepage reveals with zero shift.

**Show once per session:** `sessionStorage` key `pep_splash_seen` (safe try/catch pattern from `src/lib/analytics/anon-id.ts`). State machine: server + first client render → `idle` → `null` (no overlay markup → no hydration flash for repeat visitors); on mount, if flag set → `done` (never shows); else set the flag immediately (a mid-splash reload won't replay) → `showing`.

**Mount:** first child of `src/app/(marketing)/layout.tsx` (the public entry; the authed app keeps its own `BrandLoading`). Confirm /pricing and /onboarding (also in the marketing/onboarding groups) are covered or accept that the splash is the marketing-home entry only — founder call.

**Reduced motion:** skip the animated splash (set `done` immediately) but still fire fonts/prefetch warmup so "nothing loads after entry" holds. (Or render it static — subheading fully revealed, bar jumps to 100 on signals — founder call.)

**Note:** keep it ≤3s perceived and once-per-session — a blocking intro is friction for an exhausted user; the short duration + real preload + session-gate keep it a net positive. Do not extend it.

---

# PART 11 — GAUGE REDESIGN (read against the 65% pass line)

**Founder request:** the readiness gauge should use the brand colors and read against the 65% pass mark — **amber while climbing 0→65, emerald from 65→100** — with a small subheading.

**Opt-in — do NOT change global mastery tones.** `masteryTone()` (≥80 emerald / ≥45 indigo / amber) drives per-topic mastery surfaces (ProgressRing, weak-area bars, lesson verdicts, map node rings) where those pedagogical zones are correct. Add a pass-line MODE used only by the readiness instances.

**Build:**
1. `src/contracts/mastery.ts` — add:
   ```ts
   export type GaugeColorMode = 'mastery' | 'pass-line';
   /** Color a score against the SOPEEC pass line: amber while climbing, emerald at/above. */
   export function passLineColor(score: number, passMark = 65): string {
     const s = clampMastery(score);
     if (s <= 0) return MASTERY_TONE_COLOR.empty;
     return s >= passMark ? MASTERY_TONE_COLOR.good /* emerald #059669 */ : MASTERY_TONE_COLOR.low /* amber #d97706 */;
   }
   ```
2. `src/components/ui/gauge-dial.tsx` — add `colorMode?: GaugeColorMode` (default `'mastery'`) + `passMark?: number` (65). Derive `col = colorMode==='pass-line' ? passLineColor(pct, passMark) : MASTERY_TONE_COLOR[masteryTone(pct)]`; numeral emerald once `pct ≥ passMark` else ink. `col` already feeds arc/needle/hub → they auto-flip amber→emerald at 65. `col` derives from the FINAL `pct` (not the animated value) so there is NO mid-sweep color flicker — keep that calm behavior (single color = where the value landed). Recolor the PASS tick + "PASS" label to `--color-success` (emerald) in pass-line mode. Below ~120px dials, render the tick line but **suppress the "PASS" word** (illegible at ~9.6px).
3. `src/components/ui/progress-ring.tsx` — add the same `colorMode`/`passMark` so the curriculum-map readiness ring matches.

**Apply `colorMode="pass-line"` to readiness instances ONLY:**
- `src/components/learning/readiness-ring.tsx` (already `summitValue={65}`).
- the inline `ReadinessRing` in `src/app/(app)/learn/curriculum-map.tsx` (wraps `ProgressRing`).
- `src/components/marketing/hero-gauge.tsx` (+ `summitValue={65}`).
Leave `ProgressBar` and all per-topic mastery bars/rings on default `'mastery'`.

**Subheading (exact):** "Your learning progress, tracked to exam readiness." — a quiet mono eyebrow ABOVE the readiness dial (`font-mono text-micro uppercase tracking-label text-text-muted text-center`). Keep the existing dynamic caption below ("X points to the pass line.") and the honesty sub-caption.

**Sizing (codify existing):** ReadinessRing 220 desktop / 96 mobile; first-login 180/220; HeroGauge 248 desktop → 188 mobile (Part 1.1). Subheading `text-micro` mobile / `text-body-sm` desktop.

**Motion:** none new — GaugeDial/ProgressRing already spring + count up with reduced-motion fallback; the color flip is a render-time recompute (no animation).

**Compliance:** `colorMode` defaults to `'mastery'` so every existing call site is byte-for-byte unaffected; only the readiness instances opt in. Ship this first — it's small, self-contained, and zero-risk to other surfaces.

---

# PART 12 — FULL SITE AUDIT & CLICK-PATH MAP (every page, every click)

Result of auditing every user-reachable route and every link/CTA. **Legend:** ✅ works · ⚠️ friction · ❌ broken/dead-end.

## 12.1 Click-path map (where every click goes)
- **Marketing chrome** — wordmark→`/` ✅; Curriculum→`/courses` ✅ (rename to "Courses", §6.2); Pricing→`/pricing` ✅; The Method→`/#method` ✅; Blog→`/blog` ✅; Log in→`/login` ✅; Start free→`/onboarding` ✅. Footer: Courses/Pricing/Blog/Log in ✅ + **add Privacy/Terms** (missing). `/science` (was /founder) is **not linked anywhere** ⚠️ — link from footer + nav.
- **Home `/`** — hero CTAs → `/onboarding` ✅ / `/pricing` ✅; method anchor ✅; ladder → `/onboarding` / `/pricing` ✅; email capture (server action) ✅.
- **Pricing `/pricing`** — Free/Paper Pass/Class Pass CTAs all → `/onboarding` ❌ (paid passes should reach checkout — 12.2); Practice "Start practising" → Stripe ✅ (verify anon path); Teams → mailto ✅.
- **Courses `/courses` → `[slug]` → `lessons/[lessonSlug]`** — catalog ✅; syllabus lesson rows → lesson page ❌ **404 for logged-out** (RLS); empty-state "Start studying free" → `/learn` ⚠️ (should be `/onboarding`).
- **Blog `/blog` → `[slug]`** — links ✅; **no end-of-article CTA / email capture / related posts** ⚠️.
- **Funnel `/onboarding`** (7 steps) — exam-select → hook → calibrate → analyzing → reveal → price → email → `/learn` ✅; BUT price "Get the Paper Pass" → free account ❌ (12.2). Legacy `/onboarding/class|diagnostic|plan` → redirect `/onboarding` ✅ (harmless shims).
- **Auth** — `/login` (password + magic link) ✅; `/signup` → `/onboarding` ✅; `/auth/callback` ✅; signout → `/login` ✅. No OAuth (callback supports it; nothing initiates) ⚠️.
- **App nav** — Desktop: Learn/Practice/Review/Tutor ✅ + account menu; **Exam Sim + Courses missing from desktop nav** ⚠️ (mobile-only "More"). Duplicate "My courses"+"Account" both → `/account` ⚠️.
- **App pages** — `/learn` ✅ (world-class); `/learn/[objectiveId]` ✅ (world-class) except breadcrumb chapter crumb → chapter EXAM ❌; `/learn/chapter/[sectionId]` orphaned ❌; `/learn/mock` + `[paperId]` ✅; `/dashboard` ✅ (duplicates /learn; trajectory is a flat point ⚠️); `/academy` ✅ (always redirected for single-class ⚠️); `/curriculum` orphaned ❌; `/practice` ✅ except empty-state dead-end ❌; `/exam` ✅ (timed sim, real weightings, exemplary next-steps); `/review` ✅ except terminal dead-ends ❌; `/tutor` ✅ (offline fallback); `/account` ✅ ("Continue" → marketing `/courses/{slug}` ⚠️, should be `/learn`); `/billing` → `/account` ✅.

## 12.2 Broken / dead-ends (fix)
- ❌ **Paper/Class Pass unpurchasable.** Wire checkout: in the funnel when `selectedPlan==='paid'`, after `createAccountFromFunnel`, POST `/api/stripe/checkout` with `paperPassPriceKey(targetClass)` (or `LEVEL_PASS`), `courseId`, carried `paperCode` → redirect to Stripe; and/or give the `/pricing` Paper/Class Pass cards a real paper/class selector that binds `priceKey + courseId`. Route + webhook already support it.
- ❌ **Funnel drops paid intent / paper / pace.** Branch `handleCreateAccount` on plan (free→`/learn`, paid→checkout); add `paper` + `pace` to `createAccountSchema` and persist.
- ❌ **Public lesson 404.** Add an `is_free`/`preview` flag + a scoped anon RLS SELECT (`preview=true AND status='published'`) so the first lesson(s) render for the public (and index for SEO) — don't expose the whole paid library.
- ❌ **Lesson preview has no CTA.** Add a sticky "Start free / Continue in the app", a next-lesson link, and email capture.
- ❌ **`(marketing)/not-found.tsx` missing** — lesson/course 404s fall to the chrome-less global 404. Add a marketing 404 that keeps nav + "Browse courses" / "Start free".
- ❌ **/review + /practice dead-ends** — add forward CTAs ("Back to your path", "Practice a weak area", "Take a mock") to terminal/empty states (match `/exam`).
- ❌ **Chapter-exam orphan + broken promise** — surface a "Chapter exam →" on the live `CourseMap` when ready (restoring the `/learn` Exam-room copy), or remove the copy + route.
- ❌ **Lesson breadcrumb mislink** — chapter crumb should go to a chapter overview / `/learn` anchored to the section, not the timed exam.
- ❌ **Stripe cancel return** — `cancel_url=/pricing?checkout=cancelled` but `/pricing` ignores it; success=`/account`, cancel=`/pricing` are inconsistent. Set cancel → `/account?checkout=cancelled` (handler exists) or make `/pricing` read it.
- ⚠️ **Anon Practice checkout** — verify "Start practising" doesn't 401 for a logged-out visitor; if it needs auth, route through `/onboarding`/login first.
- ⚠️ **Mis-routes** — point "Start studying free" at `/onboarding` (public) and account "Continue" at `/learn` (workspace), not marketing pages.

## 12.3 Missing pages the experience needs
- **Terms of Service + Privacy Policy** (none exist) — required for launch, Stripe, PIPEDA. Add + link in footer.
- **/science page** (Part 4 — repurposed from /founder).
- **Visible FAQ** — FAQPage JSON-LD is emitted but no visible FAQ exists. Add a FAQ block on home + pricing (and/or a page).
- **Contact** — only a mailto today.
- **Purchase confirmation / receipt + in-app plan summary** on `/account` (what you bought, "Start your paper" CTA, renewal/cancel date, invoice link).
- **$49 switch-paper** — orphan constant; implement (price key + checkout branch + `/account` control) or remove it.
- **Programmatic per-class/per-topic SEO landing pages** + enumerate course/free-lesson URLs in `sitemap.ts`.

## 12.4 IA coherence (resolve overlap)
- **Three "every objective" surfaces** (/learn CourseMap, /dashboard MasteryGrid+ExamMap, /curriculum). Make `/learn` the canonical climb/home; fold `/curriculum` in or link it from nav; reduce `/dashboard` to true analytics (trends, weak areas, study log) — stop re-rendering a second readiness number + full grid.
- **Desktop nav symmetry** — add Exam Sim (and Curriculum if kept) to the desktop account menu; de-dupe "My courses"/"Account"; disambiguate "Courses" vs "My courses".
- **`/academy`** is near-invisible (single-class users always redirected) yet first in the account menu — demote for the 4th/3rd beachhead.
- **Wire real readiness snapshots** so `/dashboard` ReadinessTrajectory is a climbing line, not a flat point.
- **Delete dead code** once fixes land: `learn/curriculum-map.tsx`, onboarding `welcome/persona/class-date` steps + `path-viz`, `class-step-form`/`diagnostic-step-form`, the dead per-step actions; then point `JOURNEY_ROUTE` at `/onboarding` and drop the 3 redirect shims.

## 12.5 Priority
- **P0 (blocks revenue / breaks core promise):** commerce spine (12.2 #1–2), public lesson 404 + CTA (12.2 #3–4), marketing 404 (#5), review/practice dead-ends (#6), Terms/Privacy (12.3).
- **P1:** chapter-exam + breadcrumb (#7–8), cancel return + purchase confirmation/plan summary (#9, 12.3), nav symmetry + mis-routes (#10, 12.4), visible FAQ.
- **P2:** IA consolidation, SEO depth, dead-code cleanup, trajectory snapshots, $49 switch decision.

---

# PART 13 — BEST-IN-CLASS UX UPGRADES (from edtech leaders)

Patterns from the platforms that win (Duolingo, Brilliant, MasterClass, Khan, Coursera), applied to PEP — each true to the product, each genuinely for the user's benefit.

1. **Demonstrate the Chief before signup (highest-leverage missing asset).** A scripted, autoplaying "Watch the Chief teach" transcript on the homepage (no live API cost): a real wrong answer → the Chief's Socratic, misconception-aware reply tied to "the gauge you'll watch / the alarm you'll chase." Pair with the interactive hero gauge (Part 1.1). Brilliant's "learn by doing" — show, don't describe.
2. **Honest social proof within the no-founder constraint.** Lead trust with the **100% pass rate** (clause: "every student who's reported their result has passed"), the **reviewed-by-a-1st-class-chief** credential as a specific line near the hero AND the price CTA, and the **science**. Wire a `pass_reports` pipeline so the homepage can flip to "X of the first Y candidates passed" honestly as data grows. Trust signals near the CTA lift conversion 15–34%.
3. **Sticky mobile "Start free" bar** on `/` and `/pricing`, appearing after the hero scrolls out (thumb green-zone, ≥44px). ~10–20% mobile lift for this one-handed, tired user.
4. **The career ladder as the aspirational spine.** A visible 5th→4th→3rd→2nd→1st (Chief) ladder on the homepage with the current rung lit and the next as the goal — the career version of the gauge's PASS line. Reuse the funnel subway-map aesthetic.
5. **Loss-framing at the price moment.** Above the price (funnel + pricing): "Failing once costs $113.10 + months of waiting. The Pass costs $399, once."
6. **"Access until you pass" as a guarantee badge** (not a line item): a badge + one line of mechanics — "Don't pass? Keep studying free — no second bill, no clock." Treat it like a money-back guarantee — your strongest differentiator vs the incumbent's 6-month meter.
7. **Move the trust strip to the payment-intent moment** (Stripe-secure / transparent total / cancel anytime / access until you pass) inside the funnel price step, not only on `/pricing`.
8. **Two earned celebration moments only** — diagnostic→"path is ready" and first lesson mastered: a brief needle-to-emerald + soft haptic, reduced-motion-safe. Keep them rare (variable reward, ethically). Calm = premium for this audience.
9. **BAB future-self line** at the top of the funnel: "In [target month], you walk in and pass. Here's the path." (the reveal step already computes the "after" date — pull it forward).
10. **Blog → funnel** — add an end-of-article CTA + email capture + related posts to `/blog/[slug]` and email capture to `/blog`.

**Guardrails (don't break what's already right):** keep the anonymous play-first / account-at-the-end funnel; keep CASL opt-in + the one footer disclaimer; keep reduced-motion discipline and calm/premium restraint; keep the climb-not-cliff framing (no streak shame).

---

# PART 14 — EXACT COPY FOR THE NEW & FIXED SURFACES

Verbatim copy for the audit's new/fixed surfaces (Part 12 / Part 13) so the engineer implements without inventing a word. All claims per §0.4; prices from `PRICES_CAD`.

## 14.1 "Watch the Chief teach" homepage demo (Part 13 #1)
A scripted, autoplaying transcript (no live API). Place in the hero right rail (paired with the interactive gauge) or directly under the hero. Types out line-by-line, stays under ~30s, with a "Replay" control.

Kicker:
> MEET THE CHIEF

The learner taps an answer (shown wrong):
> **Q.** A boiler safety valve simmers and won't reseat cleanly. The most likely cause?
> *Learner picks: "Spring tension set too high." ✗*

The Chief replies (typed, calm):
> "Good — that's the trap most people fall into. Spring tension sets *when* the valve lifts, not whether it reseats. Picture the disc dropping back onto the seat: if the seat's pitted or there's scale on it, it can't seal — so it simmers. That's the gauge you'll watch and the sound you'll chase on rounds. The answer is a damaged or fouled disc or seat."

Footer line + CTA:
> This is every lesson — one question at a time, taught until it's yours.
> **[ Take the first lesson free ]** → `/onboarding`

**Honesty:** the demo question is an illustrative example (same status as the funnel hook). If a label is shown, use "exam-style"; never "real exam question."

## 14.2 Visible FAQ (home + pricing) — objection handling
Render with the `Accordion` UI component so it matches the existing FAQPage JSON-LD (which currently has no visible content). Exact Q&A:

> **What if I fail?** You don't pay us again. A Paper Pass is one payment and your access doesn't expire until you pass — no monthly clock, no second bill. (The $113.10 re-exam fee is ABSA's, not ours.)
>
> **Do people actually pass?** So far, 100% — every student who's reported their result has passed. We publish it honestly and update it as the numbers grow.
>
> **Is it really audited?** Yes — 3,487 original questions, independently audited, zero wrong answer keys, written to the real SOPEEC syllabus. We never copy anyone's material.
>
> **What's the exam simulator?** A full, timed, 100-question, 3-hour simulator built to real SOPEEC weightings — open-book, like the real exam. You see your result only when you submit, just like exam day.
>
> **Will it work on my phone?** Yes — built mobile-first for studying after a shift. Your progress syncs across every device.
>
> **Are you affiliated with SOPEEC?** No. Power Eng Academy is independent and not affiliated with SOPEEC or any provincial authority. We build to the published SOPEEC syllabus.
>
> **Can I just drill questions?** Yes — the Practice Subscription is the full bank + exam simulator for $`{PRICES_CAD.PRACTICE_MONTHLY}`/mo. Upgrade to a Paper Pass whenever you want the lessons and the Chief.

Place a 4–5 item subset on the homepage; the full set on `/pricing`.

## 14.3 Dead-end fixes — forward CTAs (Part 12.2)
**`/review` — "all caught up" (nothing due):**
> Title: "You're caught up." · Body: "Nothing's due for review right now — that means it's sticking." · CTAs: **[ Back to your path ]** → `/learn` · **[ Practice a weak area ]** → `/practice`

**`/review` — "review complete" (queue finished):**
> Title: "Review done — {N} cards locked in." · CTAs: **[ Back to your path ]** → `/learn` · **[ Keep going: practice ]** → `/practice`

**`/practice` — empty bank:**
> Title: "No practice questions here yet." · Body: "This topic's bank is still in preparation. In the meantime:" · CTAs: **[ Back to your path ]** → `/learn` · **[ Try the exam simulator ]** → `/exam`

## 14.4 Lesson-preview CTA (after the public-RLS fix, Part 12.2)
Sticky bottom bar (mobile) / inline block (desktop), under the free lesson body:
> "That's one lesson. There are 227 more, the full question bank, and the Chief — for the paper you're writing."
> **[ Start free → ]** `/onboarding` · quiet link "See pricing" → `/pricing`

Plus a "Next lesson →" link to the following objective, and the standard `EmailCaptureForm`.

## 14.5 Purchase confirmation (`/account?checkout=success`, Part 12.3)
> Title: "You're in. Your {paper/class} is yours until you pass." · Body: "One payment, no monthly clock. Your receipt is on its way by email." · CTA: **[ Start your paper → ]** `/learn` · link "View receipt" (Stripe).

## 14.6 Career-ladder labels (Part 13 #4)
Rungs: **5th → 4th → 3rd → 2nd → 1st (Chief).** Caption beneath:
> Every ticket is a raise. We start you where you are and take you up.

Current rung lit (indigo); the next rung outlined as the goal (mirrors the gauge's PASS-line "distance to go").

## 14.7 Terms & Privacy (founder / legal — not drafted here)
These are legally binding (brief §11) — the founder / legal counsel must own the final text. Build the routes (`/terms`, `/privacy`) + footer links + a clean prose layout now; drop in the approved copy. **Do not auto-generate binding legal text.**

---

*End of build guide. Pair with `docs/MARKETING_CHANGES_SUMMARY.md` (the founder's plain-English approval sheet).*
