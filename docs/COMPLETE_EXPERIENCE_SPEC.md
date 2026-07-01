# Power Eng Academy — Complete Experience Specification

> **Brand:** the product is **Power Eng Academy** (renamed from "Power Eng Academy"). See Closing **C.7** for the full rename instruction Sonnet executes across code, copy, and config. Throughout this spec, wherever older text says "Power Eng Academy" / "academy" / "Uni", read **Power Eng Academy**.

> **The build bible.** The complete journey from the instant an engineer logs in to the moment they are exam-ready, specified to the intent of every pixel. This document is implemented exactly as written. Author: Opus (architecture). Implementer: Sonnet 4.6. Status: **COMPLETE — Part 0 (foundations) + all nine scope areas + the founder-review closing, written incrementally and kept coherent via the DECISIONS LEDGER.**
>
> **How to read this.** Part 0 establishes the shared design language (tokens, motion, components, the readiness model, the rules) ONCE. Parts 1–9 are the nine scope areas in journey order; each screen references Part 0 rather than repeating it, and adds only what is specific to that screen. Every screen is specified as **two deliberately-designed canvases — mobile (375px, designed first) and desktop (1280px+) — plus the 768px breakpoint.** Nothing is "TBD"; every string is written word-for-word.
>
> **The core product truth every screen serves:** make the credential feel **achievable** (it is finite, mapped, already begun), make the learning feel **easy** (the science is invisible — they feel understanding, not pedagogy), make the experience **pull them forward** (ethical dopamine: real progress toward a real ticket). The honesty moat is absolute.

---

## DECISIONS LEDGER (cross-cutting — every area must stay consistent with this)

> The running source of truth for coherence across the nine areas. Detail lives in Part 0; this is the at-a-glance contract. Updated whenever a new cross-cutting decision is made.

- **Brand:** the product is **Power Eng Academy** (renamed from "Power Eng Academy"; the "academy/Uni/university" framing is retired). The tutor persona is **"the Chief" / "Ask the Chief."** New domain is founder-provided (placeholder until then). Full rename instruction: Closing **C.7**.

- **Hierarchy vocabulary (UI, never deviate) — RESOLVED against the real SOPEEC syllabus (`docs/SOPEEC_SYLLABUS_STRUCTURE.md`):** **Class › Paper › Unit › [Chapter] › Objective › Lesson.** The SOPEEC exam has **one always-present grouping level = the Competency Area**, which is the **Unit** (the named subject: "Boilers", "Thermodynamics", "Refrigeration"). **Chapter is an OPTIONAL intermediate** present only where the syllabus sub-divides a large Unit — i.e. **3rd class** (the lettered sub-topics under a numbered area); **4th class is flat (Unit → Objective, no Chapter).** Objective = one Lesson. Retired from UI: topic, module, "section" (engine-internal only). **Data note:** the DB's existing top-level "section" = the **Unit**; the **Chapter** tier (3rd class only) is the net-new optional level to add. The renderer treats **Chapter as optional** (render Unit › Objective when absent). **Node states (exact words):** Locked · In preparation · Not started · In progress · Mastered · Review due.
- **Color-state system (one meaning everywhere — exam map, mastery grid, course map, all progress):**
  - **Emerald `#059669`** = earned/mastered/correct/"green on the map" (objective ≥80 solid; an exam-map cell the learner reliably gets right).
  - **Indigo `#4f46e5` (the one accent)** = the single next action · "now"/live · selected · in-progress focus. Only ONE indigo focus per screen.
  - **Amber `#d97706`** = needs-work / below the pass line / a missed answer / untested-but-due. Instructive, **never** an alarm.
  - **Red `#dc2626`** = destructive or failed only; calm, never a flash/shake.
  - **Grey `surface-2 #eef1f6`** = not-started / empty / inert.
  - **Gauge zones:** good ≥80 emerald · mid 45–79 indigo-bright `#6366f1` · low <45 amber.
- **Component names (canonical):** AppShell · NavBar · BottomNav · AccountMenu · CourseMap (`view: climb|map`) · ReadinessRing (wraps GaugeDial, `summitValue`) · Breadcrumb · ContinueCard · Button · Card · Badge · Callout · Stat · Skeleton · OptionGroup/OptionButton · BottomSheet/Dialog · LessonRunner · LessonStepRail · QuestionCard · CheckCard · MotivatorCard · FirstBeginMoment · ReturnGreeting · StudyLog · ExamMap · MasteryGrid · ReadinessTrajectory · ExamReport · ExamRunner · CodeLookup · QuestionNavigator · ReportProblem.
- **Copy voice:** plant-floor plain-spoken; second person; the Chief's authority without arrogance; honest, exact numbers; **no superlatives, no hype words** (unlock/seamless/effortless/revolutionary/world-class/etc.); the tutor is **"Ask the Chief,"** never "AI tutor"/"chatbot."
- **Animation variants (names; Part 0.5):** EASE `[0.2,0.8,0.2,1]` · DURATION fast .14/base .22/slow .42s · SPRING `260/24` · STAGGER `.06` · navIndicator `380/32`. Variants: pageTransition/chunkTransition · listContainer/listItem · optionSelect · feedback (correct=spring lock-in, wrong=calm settle — **no red flash, no shake, no confetti**) · checkDraw · gaugeSpring · milestonePop · tapPress. **Reduced-motion = instant final state, opacity-only, zero layout shift.**
- **Breakpoints:** **mobile <640px** (CourseMap CLIMB, fixed bottom nav, bottom-anchored full-width primary CTA, thumb-zone) · **tablet 640–1023px** (leans desktop, bottom nav persists, MAP grid 3-up) · **desktop ≥1024px** (sticky top NavBar, MAP grid, hover states). Per-screen 768px behavior is called out. Targets ≥44px; answer options ≥54px; body ≥16px (no input-zoom).
- **The numbers:** pass mark **65%**; objective solid **≥80** (needs **≥5** attempts, else "confirm"); weak **<65**; **exam-ready gate = every objective ≥65 AND ≥2 timed mocks ≥70%** (the one hard gate); readiness = weighted 0–100 prediction; SRS = SM-2; mastery decay cap **−25**; mock = **100 Q / 3 hr** SOPEEC-weighted, blanks wrong, no feedback until submit.
- **Prices (from `PRICES_CAD`):** Paper Pass **$399** (4th papers) / **$449** (3rd papers) · Class Pass **$699** (4th) / **$1,499** (3rd) · Practice Subscription **$149/mo** (single-paper-centered; **$49** to switch papers) · Teams (per seat). **NO Career Pass** — removed as an unnecessary complication (flag the code removal: `career_pass` plan, `all_access_annual` key, the now-unused `all_access` tier → Closing). The full platform is sold per-paper or per-class, one-time, until you pass.
- **Value framing by class (honest, provable):** the **4th class is the entry ticket** — many holders do not yet have a power-engineering job; it is the foot in the door, the start of the path. The **3rd class is the ticket that gets you hired into the role and earns the raise — $8,000–15,000+/year.** Use the *first-ticket / start* framing for 4th; use the *job + raise* framing for 3rd. Anchors: a full 4th class is **$1,400–1,500 in PanGlobal books** before a single hour of teaching · ABSA re-exam **$113.10**. Pass rate = "—" until earned.
- **Progress completion log (this file):** Area 1 first-login ✓ · Area 2 navigation ✓ · Area 3 lesson ✓ · Area 4 motivation ✓ · Area 5 progress-viz ✓ · Area 6 adaptive ✓ · Area 7 modes ✓ · Area 8 exam sim ✓ · Area 9 teaching-structure ✓ · Closing ✓ — **SPEC COMPLETE.**

---

## Table of contents

- **Part 0 — Design Foundations** (the shared language: canvases, tokens, type, motion, components, vocabulary, the readiness/mastery model, accessibility, honesty)
- **Part 1 — The First-Login Achievability Moment**
- **Part 2 — The Navigation Architecture**
- **Part 3 — The Lesson Experience (beat by beat)**
- **Part 4 — The Motivation & Dopamine System**
- **Part 5 — The Progress Visualization System**
- **Part 6 — The Adaptive Engine**
- **Part 7 — The Learning Modes** (incl. the Practice Exam Subscription)
- **Part 8 — The Exam Simulation & Practice**
- **Part 9 — The Teaching Structure (science made invisible)**
- **Closing — Founder review: judgments & uncertainties**

---

# PART 0 — DESIGN FOUNDATIONS (the shared language)

Everything in Parts 1–9 is built from these tokens and rules. When a screen says "the readiness ring," "the accent," "the standard ease," "the chunk transition," it means exactly what is defined here. These values are the real shipped tokens (`src/app/globals.css`, `src/components/ui/motion.ts`); the spec extends them, it does not contradict them.

## 0.1 The two canvases (the law)

- **Mobile is the primary canvas, designed first, at 375px.** The majority of these engineers study on a phone, in a break room, between twelve-hour shifts. A desktop layout crammed into a phone is a failure. Every screen below is designed for the hand first.
- **Desktop is designed with equal care at 1280px+.** The extra width reveals *relationship and context* (the map laid wider, side-by-side panels) — never empty space, never a stretched mobile layout.
- **Breakpoints:** `< 640px` = mobile (sm). `640–1023px` = the tablet middle (the layout leans toward the canvas named per-screen). `≥ 1024px` (lg) = desktop. The `768px` behavior is called out per screen.
- **Thumb-zone law (mobile):** the single primary action lives in the lower third of the screen, full-width or bottom-anchored, never stranded at the top. Secondary/destructive actions are never bottom-center where a thumb hits by accident.
- **Tap targets:** minimum **44×44px** for any control; **answer options minimum 54px tall and full-width**. Spacing between adjacent tap targets ≥ 8px.
- **No input zoom:** all text inputs and body text are **≥ 16px** so iOS never auto-zooms on focus.

## 0.2 Color tokens (exact)

Semantic tokens (use these, never raw hex, in implementation):

| Token | Value | Use |
|---|---|---|
| `bg` | `#f7f8fb` | page background (near-white, faint cool) |
| `surface-1` | `#ffffff` | cards / raised surfaces |
| `surface-2` | `#eef1f6` | wells, inputs, progress tracks |
| `surface-3` | `#e4e8f0` | deeper insets |
| `border` | `#e5e8ef` | 1px hairlines |
| `border-strong` | `#d1d6e0` | emphasized edges |
| `text` | `#16181d` | primary ink (near-black, cool) |
| `text-secondary` | `#44495a` | secondary text |
| `text-muted` | `#6b7280` | captions/muted (AA on white at ≥14px) |
| `accent` (indigo) | `#4f46e5` | THE one accent — primary actions, the "next thing" |
| `accent-hover` | `#4338ca` | hover/pressed |
| `accent-bright` | `#6366f1` | focus glow, highlights |
| `accent-soft` | `rgba(79,70,229,0.1)` | selected backgrounds, soft fills |
| `success` (emerald) | `#059669` | mastery, correct, "green on the map" |
| `warning` (amber) | `#d97706` | needs-work, below-the-line, missed answer (NEVER alarm-red) |
| `danger` (red) | `#dc2626` | destructive/failed only; calm, never a flash |

**Gauge zones** (the GaugeDial SVG): `good #059669` (≥80), `mid #6366f1` (45–79), `low #d97706` (<45), `empty #e5e8ef`, `track #eef1f6`, number `#16181d`.

**Elevation:** `shadow-card` (`0 1px 2px /0.04, 0 4px 12px /0.06`) for cards; `shadow-raised` for sheets/popovers; `shadow-accent` (`0 4px 14px rgba(79,70,229,0.25)`) for the **primary CTA only** — the indigo glow marks the one action that matters.

**Discipline:** one accent. Indigo marks the single next action and the "live/now" state. Emerald is earned progress. Amber is "not yet." Red is rare. If two things on a screen are indigo, one of them is wrong.

## 0.3 Type scale (exact)

Fonts: **Crimson Pro** (serif) for headlines ONLY; **Inter** for all reading/body/UI; **Space Mono** for instrument readouts (numbers, gauges, timers, counts) with `tabular-nums`.

| Role | Mobile | Desktop | Family / weight |
|---|---|---|---|
| Display-1 (page hero h1) | 28px/1.15 | 40px/1.1 | serif 600 |
| Display-2 (section h2) | 22px/1.2 | 30px/1.2 | serif 600 |
| Card-h3 | 18px/1.3 | 20px/1.3 | serif 600 |
| Sub (lead paragraph) | 17px/1.5 | 18px/1.5 | Inter 400 |
| Body | **16px**/1.6 | 16px/1.65 | Inter 400 |
| Label (eyebrow/caption) | 12px/1.3, +0.08em, uppercase | 12px | Inter 600 / mono |
| Micro | 11px | 11px | Inter 500 |
| Readout (gauge number, timer) | 32–56px | 40–72px | Space Mono 700, tabular |

Headlines use `letter-spacing: -0.01em`. Body line length capped at ~66ch (`max-w-prose`) on desktop; full width minus 20px gutters on mobile.

## 0.4 Spacing & layout

- **Container:** max content width **1080px**, centered. Mobile gutters **20px** each side. Desktop gutters fluid to the 1080 cap.
- **Vertical rhythm:** an 8px base. Section padding: mobile `py-14` (56px) / desktop `py-20` (80px). Card padding: mobile 20px / desktop 24px.
- **Radius:** cards `16px` (rounded-2xl), inputs/buttons `10px`, pills `9999px`.
- **Bottom-nav reserve (mobile, authed app):** the app shell reserves `pb-24` (96px) so content never hides behind the fixed bottom nav + the bottom-anchored primary CTA.

## 0.5 Motion system (exact)

Durations (seconds in Framer; ms in CSS): **fast 0.14s** (tap/hover), **base 0.22s** (selections, reveals, state), **slow 0.42s** (page/section transitions, big reveals). Ease: **`cubic-bezier(0.2, 0.8, 0.2, 1)`** (confident, settles clean) everywhere except the path-draw ease for route lines. Spring (gauges, count-ups, milestone pops): **`stiffness 260, damping 24`** (≈3% overshoot then settle). Nav active-indicator spring: **`stiffness 380, damping 32`** (glides). List stagger: **60ms** between children.

Named variants (from `motion.ts`, used by reference): `tapPress` (scale 0.97 on tap), `optionSelect` (smooth indigo settle, no snap), `feedback` (correct = spring lock-in, wrong = calm settle — **NO red flash, NO shake, NO confetti**), `checkDraw` (checkmark path draws over 0.24s), `pageTransition`/`chunkTransition` (cross-fade + rise 10px, exit −8px, via `<AnimatePresence mode="wait">`), `listContainer`/`listItem` (fade-up, 12px, 60ms stagger), `gaugeSpring`, `milestonePop` (scale 0.8→1 + rise, spring), `navIndicator` (the sliding pill, `layoutId="nav-active-indicator"`).

**Reduced-motion law (absolute):** every animated element gates on `useReducedMotionSafe()` and renders the **final state instantly** — movement (x/y/scale/spring) removed, opacity-only cross-fades retained, **zero layout shift**, instruments show their final legible value immediately. The CSS kill-switch (`prefers-reduced-motion`) zeroes durations as a backstop, but the JS gate is the authority for Framer springs. Count-ups jump to the final number. A reduced-motion user must never see a blank gauge "waiting" to animate.

## 0.6 Component primitives & their states

These already exist (`src/components/ui`). The spec uses them by name. States are specified once here; screens only note deviations.

- **Button.** Variants: `primary` (indigo fill, white text, `shadow-accent`), `amber` (amber fill — used for the marketing decision CTA only), `ghost` (transparent, indigo text + 1px border), `danger`. States: **default**; **hover** (desktop only — `accent-hover` fill / lift `y:-2`); **active/tap** (`scale 0.97`, 0.14s); **focus-visible** (2px indigo ring, 2px offset); **loading** (a 16px `Loader2` spinner spins left of a label that changes to the present-continuous verb, e.g. "Starting…", and the button is disabled — **the spinner is mandatory; a dimmed button with no spinner is a defect**); **disabled** (`opacity-50`, no pointer). `fullWidth` prop for mobile thumb-zone CTAs. Min height 48px (52px for the bottom-anchored primary).
- **GaugeDial / ReadinessRing.** The signature analog pressure-gauge instrument. An SVG arc (270° sweep) + a mono number that **counts up in sync** with the arc sweep (`gaugeSpring` + `useCountUp`, default 420ms). `role="meter"` with `aria-valuenow/min/max` and an `aria-label`. Arc color from the gauge zones by value. Reduced-motion: renders the final arc + number instantly. The ReadinessRing is a GaugeDial wrapper labeled "Readiness" with a summit tick at the pass threshold.
- **OptionGroup / OptionButton.** A WAI-ARIA `radiogroup` with **roving tabindex** (arrow keys move selection, Enter/Space selects, Home/End jump). Each OptionButton ≥54px tall, full-width on mobile. States: **idle**; **hover** (desktop, `surface-2` wash); **selected** (indigo border + `accent-soft` fill, smooth `optionSelect` settle); **correct** (emerald border + fill + a drawn check); **wrong** (amber border + fill + a calm settle — never red, never shake); **disabled-after-submit** (locked, the chosen + correct marked). Focus ring as 0.5.
- **Card.** `default` (surface-1, hairline border, `shadow-card`) and `feature` (subtle accent ring / heavier shadow for the one emphasized card). 16px radius.
- **Badge.** Tones: `neutral`, `accent`, `success`, `amber`, `live`. Mono option for instrument-style labels. Used for node states, "due" counts, disclaimers (neutral only).
- **Callout.** An inline notice block. Tones: `info` (indigo-soft), `amber` (watch-out / misconception), `success`. Icon + title + body. Used for misconception beats, honesty notes, empty-state guidance.
- **Stat.** A mono value + a label, optionally `live` (indigo). The instrument-cluster atom.
- **Skeleton.** A `surface-2` block with a calm left-to-right shimmer (not a spinner). **Every route's loading state uses skeletons shaped like the real content** (no layout shift on hydration), never a centered spinner.
- **BottomSheet** (mobile) / **Dialog** (desktop). Radix-based. Sheet slides up from the bottom (spring), has a grab handle, dismiss on swipe-down or backdrop tap, traps focus, restores focus on close. Desktop Dialog centers with a backdrop.
- **Breadcrumb.** Renders any href-bearing trail; truncates the middle on narrow widths (see Part 2).
- **NavBar (desktop) / BottomNav (mobile).** The app shell (Part 2).
- **MotivatorCard / FirstBeginMoment / ReturnGreeting / StudyLog.** The motivation components (Part 4) — already built; the spec deepens their copy and states.
- **ReportProblem.** A "Report a problem" affordance on lesson/question surfaces → writes to the review queue.

## 0.7 Canonical vocabulary (never deviate in UI copy)

**Class > Paper > Unit > Chapter > Objective > Lesson.** A *Class* is the ticket (4th, 3rd). A *Paper* is the exam an engineer writes (4A, 4B, 3A1, 3A2, 3B1, 3B2). A *Unit* is a major division of a paper (the SOPEEC syllabus groups each paper into Units). A *Chapter* is a grouping of objectives within a Unit. An *Objective* is the canonical learnable unit — one lesson teaches one objective. A *Lesson* is that guided experience. The words "topic," "module," and "section" are **retired from all user-facing copy** (the engine internally keeps `section`/`SectionNode` for the topic tree). Node states & their words: **Locked**, **In preparation** (no content yet), **Not started**, **In progress**, **Mastered**, **Review due**.

> **✅ DATA MODEL — RESOLVED against the SOPEEC syllabus** (full breakdown: `docs/SOPEEC_SYLLABUS_STRUCTURE.md`). The exam has exactly **one always-present grouping level = the Competency Area = the Unit** (the named subject). The DB's existing top-level "section" (`topics` with `parent_topic_id` null) **is the Unit** — so the Unit level already exists in data; no migration needed for it. The **Chapter** tier is an **optional intermediate present only in 3rd class** (the lettered sub-topics that group objectives under a large numbered Unit, e.g. Unit "13. Boilers" → Chapter "Boiler Construction" → objectives); **4th class is flat** (Unit → Objective). **Net-new (Sonnet):** add the optional Chapter tier for 3rd class — a third `parent_topic_id` depth (Unit → Chapter → Objective) or a `chapter` grouping on 3rd-class objectives; confirm the built 3rd-class "sections" are the numbered Units before migrating. **The renderer treats Chapter as optional** — render `Unit › Objective` when no Chapter exists (4th class), `Unit › Chapter › Objective` when it does (3rd class). Readiness + the Exam Map weight by the Unit (the exam blueprint's grain).

## 0.8 The readiness & mastery model (the numbers everything references)

- **Mastery** is a 0–100 score per objective (difficulty-weighted EMA over attempts). **Decays** when SRS reviews go overdue (penalty capped at −25 so one lapse can't zero an objective).
- **Bands:** `weak < 65`, `shaky 65–79`, `solid ≥ 80` (requires **≥ 5 attempts** — `MIN_SAMPLE`; high score on fewer reads as **"confirm"** not solid). A readiness **"hole"** is any objective below **65** (= the SOPEEC pass mark, 65%).
- **Readiness score (0–100):** blended (50/50 mastery + best timed mock once a mock exists), weighted by each objective's real exam weight. It is a **prediction, framed honestly as a prediction** — never a guarantee.
- **The exam-ready gate (the single honest green light):** fires only when **every objective ≥ 65 (no holes) AND the learner has passed ≥ 2 full timed mocks at ≥ 70%.** Nothing else turns the light green. This is the one hard gate; every other "gate" is soft (it flags and reprioritizes, never hard-blocks an adult with an exam date).
- **SRS:** SM-2 (min ease 1.3, default 2.5, first interval 1 day, second 6 days, then interval×ease; a miss resets reps and re-dues at 1 day). The "due today" queue drives review.
- **Exam:** 65% pass mark; the mock simulator is **100 questions / 3 hours**, sampled at real SOPEEC weightings; blanks count wrong; no feedback until submit.

## 0.9 Accessibility law (WCAG 2.1 AA, non-negotiable)

Visible focus ring on every interactive element (2px indigo, 2px offset). Full keyboard operability; logical tab order; no positive tabindex. Roving-tabindex radiogroups for option sets. `role="meter"`/`status`/`alert` live regions where state changes matter. AA contrast on all text (muted ink-3 `#6b7280` is AA on white at ≥14px — never put it smaller on a tinted surface). All targets ≥44px. Reduced-motion per 0.5. Every input labeled; errors announced via `role="alert"`. **KaTeX display math must never overflow horizontally:** every math container is `overflow-x: auto` with momentum scroll on touch and a subtle right-edge fade to signal scrollability; block equations may also shrink one step on mobile before scrolling.

## 0.10 Honesty constraints (the moat — applies to every word in this spec)

- The tutor is **"the Chief" / "Ask the Chief"** and is described by behavior ("knows which lesson you're on, knows your weak spots"). **Never "AI tutor," "chatbot," "AI-powered," or "personal/human instructor"** in shipped copy.
- **No superlatives without cited proof** ("first/best/definitive/world-class/revolutionary/seamless/effortless" are banned).
- **Verified facts that may be stated:** 227 guided lessons; **2,927 original questions, independently audited, zero wrong answer keys**; reviewed by a **1st-class chief power engineer**; the **100-question / 3-hour** SOPEEC-weighted simulator; built on PanGlobal materials from NAIT/SAIT/BCIT with written SAIT permission.
- **Anchors:** a full 4th class costs **$1,400–1,500 in PanGlobal books alone — before a single hour of teaching**; the ABSA re-exam fee is **$113.10**; the raise is **$8,000–15,000+/year** per class. Incumbent PE101 is **$675 (4th) / $875 (3rd)** per paper. **Never** "$850/paper."
- **Prices** (always from `PRICES_CAD`, never hardcoded in copy): Paper Pass **$399** (4th papers) / **$449** (3rd papers); Class Pass **$699** (4th) / **$1,499** (3rd); Practice Subscription **$149/mo** (centered on one paper; **$49** to switch to a different paper); Teams (per seat). **There is no Career Pass** — it was removed as an unnecessary complication; the full platform is one-time per paper or per class, yours until you pass. *(Code still contains the `career_pass` plan + `all_access_annual` price key from an earlier stage — flagged for removal in Closing.)*
- **Career / value framing by class (provable, not a generic "raise per class"):** the **4th class is the entry ticket** — many who earn it do not yet hold a power-engineering job; it is the credential that puts them on the path and makes them hireable into entry roles. The **3rd class is the ticket that lands the job and the raise** — it is the one that moves an engineer into the operating-engineer role and is worth **$8,000–15,000+/year**. Marketing/first-login/pricing copy uses *first-ticket / your start* language for the 4th and *gets you hired + the raise* language for the 3rd. Never claim a generic per-class raise for the 4th.
- **Pass rate** is shown as **"—"** until earned; refusing to fake it is the most credible thing on the page.
- **No dark patterns:** no fake countdowns, no "only N seats left," no invented strikethrough prices, no pre-checked upsells, no guilt. The Founder Rate is real urgency (locks for life, rises on a named date).

---

# PART 1 — THE FIRST-LOGIN ACHIEVABILITY MOMENT

> This is the most important screen in the product. It is the first thing a brand-new engineer sees the instant they finish the funnel and enter the app (the funnel ends at `createAccountFromFunnel` → `router.push('/learn')`). It must make the **entire credential feel achievable in three seconds** — before a single lesson. The surface is the **Class Home (`/learn`)**, rendered in its **first-login state**. Returning learners see the same surface in its ongoing state (Part 2 + Part 4 cover the return experience); this Part specifies the cold-start moment.

## 1.1 THE EXPERIENCE (what happens, what they feel)

The engineer has just told us their class and paper, answered a diagnostic, watched their path draw itself, and made an account. They arrive keyed-up and a little vulnerable — they have just committed to a hard thing. The screen must, in order, deliver three feelings within three seconds:

1. **"It's mapped and it's finite."** Not an endless feed — a countable, visible credential: *this many chapters, this many objectives, and there's the summit.* Finiteness is the first relief. The eye lands first on the **headline + readiness instrument**, then on the **single next step**, then (on scroll/aside) the **course map** that proves the whole thing fits on a screen.
2. **"I've already begun, and zero is the start of a climb — not a verdict."** The readiness ring sits at the learner's real diagnostic baseline (often low, sometimes 0). It is framed as the **bottom of a climb with a marked summit at 65**, never as a failing grade. The number *aches to move* — that ache is the engine.
3. **"There is exactly one thing to do, and it's right under my thumb."** One primary action — *Begin your first lesson* — bottom-anchored, impossible to miss, removing all decision paralysis. They tap it and the **First Begin moment** (Part 4) marks the threshold.

The load itself is choreographed (1.4): the map draws in, the ring sweeps from empty to the baseline, the next-step button settles last and pulses once. The feeling at the end of three seconds: *"I can see the whole thing. I can do this. I start here."*

## 1.2 THE EXACT COPY

Header / welcome (first name from the profile; class from `target_class`):
> **Welcome, {firstName}.**
> Here's your whole path to the {className} ticket — and the first step.

Readiness instrument label + caption (baseline = diagnostic readiness, e.g. 18):
> **Readiness**
> **{readiness}%** · {65 − readiness} points to the pass line

Climb framing line directly under the ring (this is the cold-start reassurance — the "climb, not cliff"):
> Everyone starts here. The number only goes one way from now on — up.

If `readiness === 0` (no diagnostic signal), replace the caption with:
> **Readiness** · **0%** — your starting line. Your first lesson moves it today.

The "finite credential" line (the achievability fact), shown above the map header:
> **{objectiveCount} objectives**, grouped into **{unitCount} units**, stand between you and exam-ready. That's it — we take them one at a time. *(If Units aren't in the data yet, read "{chapterCount} chapters" instead.)*

The single next step (card above the primary button):
> **Start here**
> {objectiveTitle}
> ~{estMinutes} min · {chapterTitle}

Primary button label:
> **Begin your first lesson →**

Map section header (collapsed/aside):
> **Your path to {paperOrClassLabel}**

Node sublabels by state (used across the map): `Not started` → (no badge); `In progress` → "In progress"; `Mastered` → "Mastered ✓"; `Review due` → "Review due"; `Locked` → (lock glyph, no text); `In preparation` → "Coming soon".

The honesty/orientation footer (first login only, dismissible):
> You're studying toward the **{paperOrClassLabel}** exam. We're independent — not affiliated with SOPEEC, ABSA, or any provincial authority. Your readiness number is our honest prediction, not a promise.

Empty/degraded states:
- If `getLearningOverview` returns no path yet (catalog still seeding for their class): the next-step card reads **"Your lessons are being prepared."** with body *"Your {className} path is almost ready. Check back shortly — we'll email you the moment it's live."* and the primary button becomes **"Explore the course map"** (links to `/courses`). Never a blank screen.
- If the diagnostic was skipped: readiness shows **0%** with the 0% caption above; everything else is unchanged.

## 1.3 THE MOBILE DESIGN (375px — designed first)

A single vertical scroll. Three zones, top to bottom:

**Zone A — the achievability hero (fills the first viewport, ~620px tall):**
- Slim top bar (56px): left, the class chip — a small pill "**4th Class**" in mono on `surface-2`; right, a 36px circular avatar (initials). No back button (this is home). The bar is **not** sticky here (it becomes the nav on scroll — see Part 2).
- 24px gutter. Welcome headline (Display-1, 28px serif): "Welcome, {firstName}." with the sub line (Sub, 17px) beneath in `text-secondary`.
- The **ReadinessRing**, centered, **180px** diameter — the visual hero of the fold. Arc at the baseline value, number (Space Mono, 48px) centered, the **summit tick at 65** drawn on the arc with a tiny "PASS" label in mono micro. Caption beneath (Body, centered). The climb line (Label, `text-secondary`, centered) under that.
- This zone is calm and centered: ring → caption → climb line. The eye rests on the ring.

**Zone B — the single next step (sticky-bottom anchored):**
- A `feature` Card (the one emphasized surface) pinned visually as the call-to-action: eyebrow "**Start here**" (Label, accent), objective title (Card-h3 serif), meta row (Label muted: "~8 min · {chapterTitle}").
- Directly below, **bottom-anchored and full-width**, the primary Button (52px, `shadow-accent` indigo glow): "**Begin your first lesson →**". It sits in the thumb zone. On first paint it **pulses once** (a single 1.0→1.03→1.0 scale over 0.42s) to draw the thumb; never repeats.
- This card+button group is `position: sticky; bottom: 0` with a 16px `bg`-to-transparent gradient mask above it, so as the learner scrolls the map (Zone C) the next step stays reachable. (Reduced-motion: no pulse; everything static.)

**Zone C — the course map (scroll target, the "it's finite" proof):**
- Header row: "**Your path to {paperOrClassLabel}**" (Display-2) + the finite-credential line beneath it.
- The map renders in **CLIMB view on mobile** (the default `< 640px`): a single vertical spine — a connected route from bottom (start) to top (the summit/ticket badge). Chapters are labeled segments of the spine; objectives are nodes (44px tap targets) strung along it. The spine line uses the path-draw ease.
  - The **first/next objective node** is indigo, slightly larger (52px), with a soft accent ring and the "Start here" pip — it visually rhymes with Zone B.
  - Mastered nodes: emerald fill + check. In-progress: indigo outline. Not-started: `surface-2` fill, `text-muted` glyph. Locked: a small lock; "In preparation": dashed outline + "Coming soon".
  - At the very top: a **summit badge** — a serif "**{paperOrClassLabel} — Exam-Ready**" plate with a faint emerald glow when reached (grey/aspirational at first). This is the destination made visible.
  - Tapping any reachable node → that objective's lesson (or its detail if locked, with "what unlocks this"). Tapping the summit → the readiness detail (Part 5).
- A "stops counter" rides the top of the map: mono "**0 / {objectiveCount} objectives solid**" — the goal-gradient denominator, honest at zero.

**Mobile motion on load (the choreography, ≤ 1.2s total, all reduced-motion-safe):**
1. 0.00s: header + welcome fade-up (10px, 0.42s).
2. 0.10s: the ReadinessRing arc **sweeps from 0 to the baseline** (gaugeSpring) while the number counts up in sync; the summit tick fades in at the end.
3. 0.30s: the map spine **draws** from bottom toward the summit (path-draw ease, 1.6s feels too long here — use 0.9s on mobile), nodes pop in along it with a 60ms stagger.
4. 0.55s: the "Start here" card + primary button rise in last and the button gives its single pulse.
The sequence reads as *the path drawing itself toward a summit, with the first step lit* — the literal visual of "achievable."

## 1.4 THE DESKTOP DESIGN (1280px+ — equal care)

A **two-column** layout inside the 1080px container, centered, generous top space collapsed (the headline lands high, no empty band):

- **Left column (~38%, sticky):** the achievability instrument cluster. Welcome headline + sub. The **ReadinessRing at 220px** (larger — the wide canvas earns it). Caption + climb line. Beneath, the **"Start here" card** and the **primary Button** (not bottom-anchored here — desktop has no thumb zone; it sits naturally under the ring, still the one indigo glow on the screen). This column is `position: sticky; top: 96px` so the next step stays in view as the map scrolls.
- **Right column (~62%):** the course map in **MAP view** (the desktop default `≥ 640px`) — a Khan-style **all-at-once grid**: Paper band(s) as rows, Chapters as labeled groups, Objectives as tiles (a responsive grid of ~64px tiles). The whole credential is visible at once — the desktop advantage is *seeing the entire territory*. The summit (Exam-Ready plate) sits at the top-right as the visual destination. Hover on a tile (desktop only) reveals a tooltip: objective title + state + mastery% + "Begin"/"Review"/"Locked — needs {prereq}". The next objective tile carries the indigo ring + "Start here" pip, rhyming with the left column.
- A thin **CourseProgressRail** runs across the top of the right column: the finite-credential line + the "0 / N objectives solid" counter + a slim overall progress bar (0% at start).

**Desktop motion on load:** left column fades up; the ring sweeps; the right-column grid tiles fade-up in reading order (row-major) with a 60ms stagger (cap the total at ~0.8s so it never feels slow); the summit plate settles last. Hover lifts a tile `y:-2` with `shadow-card`.

## 1.5 THE BREAKPOINT (768px)

The tablet middle **leans desktop** but single-column-friendly: the two columns stack only below 640px. At 640–1023px, the layout is **two columns with a narrower left rail** (the ring at 180px) and the **MAP grid** in the right column with fewer tiles per row (≥3). The primary button is **not** bottom-anchored at ≥640px (enough vertical room); it sits under the ring. At exactly 768px: two columns, ring 180px, map grid 3-up, the next-step card and button in the left rail, sticky.

## 1.6 THE PSYCHOLOGY & SCIENCE (named, tied to elements)

- **Unit-bias / finiteness effect** → the "{N} chapters · {M} objectives — that's it" line + the bounded map. A countable task reads as completable; an unbounded one reads as hopeless. The map proves the credential fits on one screen.
- **Goal-gradient (Hull; Kivetz et al.)** → the readiness ring as a *pass-probability* number with a marked summit at 65. Effort accelerates as the number nears the threshold; a ring beats a "% complete" bar because it frames the goal, not the chore.
- **Zeigarnik effect (the open loop)** → readiness sitting below 65 is an unclosed loop the engineer is now compelled to close; "the number only goes up from here" names the loop.
- **Endowment effect (Thaler; Pierce)** → "**your** path," "**your** first lesson," the map titled to *their* paper. They already own this; ownership drives return.
- **Climb-not-cliff framing (growth mindset; Dweck)** → "Everyone starts here. The number only goes one way — up." A low baseline is reframed as a starting line, protecting the proud tradesman's self-efficacy at the most fragile moment.
- **Hick's Law** → exactly one primary action. Every competing decision is removed from the fold.
- **Fitts's Law** → the primary action is bottom-anchored, full-width, 52px, in the thumb zone on mobile.
- **Peak-end rule** → the load choreography ends on the lit first step + the single pulse; the moment's "end" is an invitation, not information.
- **Processing fluency** → one accent, calm palette, the instrument centered; the screen is effortless to parse, which the brain reads as "this is easy / I can do this."

## 1.7 THE IMPLEMENTATION NOTES (build it without asking)

- **Route/surface:** `src/app/(app)/learn/page.tsx` (Class Home), first-login state. Detect first login via `profiles.first_lesson_begun === false` AND `onboarded_at` recent (or simply `first_lesson_begun === false`) to show the dismissible orientation footer + the single-pulse button. Returning state (Part 2/4) omits those.
- **Data:** `getLearningOverview()` (`src/modules/learning/data.ts`) already returns `path`, `readiness`, `today`, `week`, `course`. Use: `readiness.score` (baseline), `path.sections` (chapters) + objectives for the map, `today.items[0] ?? path.resume` for the "Start here" objective, derived `chapterCount`/`objectiveCount` from `path`. The "0 / N objectives solid" uses the band classifier (`bands.ts`, `solid` count). Nothing is hardcoded.
- **Components:** `ClassHome` (server) composes `ReadinessRing` (wraps `GaugeDial` with the summit tick — extend `GaugeDial` to accept a `summitValue` prop that draws the PASS tick), `NextStepCard` + the primary `Button`, and `CourseMap` (new — see Part 2 for the full component; CLIMB and MAP views switch on a `view` prop defaulting by breakpoint). The summit plate is a `CourseMap` sub-element.
- **Map views:** `CourseMap` renders **CLIMB** (`< 640px`, vertical spine) or **MAP** (`≥ 640px`, grid). Promote the ordering helpers out of `curriculum-map.tsx` into `src/app/(app)/learn/map-order.ts` and **fix the section sort to use `sortOrder`** (drop the title-prefix parse) — also move that sort upstream into `buildLearningPath` so every consumer gets curriculum order.
- **Motion:** ring uses `gaugeSpring` + `useCountUp`; map spine/tiles use `listContainer`/`listItem` + a path-draw variant (`EASE.draw [0.4,0,0.2,1]`, 0.9s mobile / row-major stagger desktop); the button's single pulse is a one-shot `milestonePop`-like scale keyed to mount, gated on `useReducedMotionSafe`.
- **Analytics:** on mount fire `funnel_account_created` is already done at signup; here fire nothing on view, but fire `lesson_started` when the primary button is tapped (the First Begin moment, Part 4) and `session_return` on subsequent logins (Part 4).
- **Performance:** server-render the whole surface (it's data-driven, SSR-friendly); the map is the only heavy piece — virtualize only if an objective count exceeds ~120 (4th/3rd are well under). Skeleton: a ring-shaped skeleton + a spine/grid of node skeletons (no spinner).
- **First Begin handoff:** tapping the primary button navigates to `/learn/[objectiveId]`; the `FirstBeginMoment` overlay (Part 4) fires there once, gated by `profiles.first_lesson_begun`, then flips the flag.

# PART 2 — THE NAVIGATION ARCHITECTURE

> The system that guarantees the rule: **a learner always knows where they are, where they've been, and where to go next.** Five surfaces deliver it — the app shell (persistent frame), the CourseMap (the territory), breadcrumbs (the trail), the Continue card + flow engine (the next step), and the cross-surface orientation contract. Navigation is collapsed to the few things that matter (Hick's Law) and bottom-anchored for the thumb (Fitts).

## 2.1 The app shell — the persistent frame

### THE EXPERIENCE
The shell is the same on every authed screen so the learner never feels lost. It exposes exactly **four class-scoped primaries — Learn, Practice, Review, Tutor** — because those are the only verbs that matter day to day; everything else (the course map, the exam sim, progress, account, settings) lives one layer down. The active surface is always marked by a single sliding indigo indicator, so "where am I" is answered before they think to ask.

### THE EXACT COPY
Primary nav labels (in order): **Learn · Practice · Review · Tutor**. Mobile 5th tile: **More**. The "More" sheet items: **Course map · Exam simulator · Progress · Account · Settings · Sign out**. Avatar menu (desktop) items: **My Academy · Progress · Account · Settings · Sign out**. The tutor surface and every in-lesson entry are branded **"Ask the Chief"** (the persona); the nav tile stays the plain word **"Tutor"** so a first-time user instantly understands it (the persona is revealed inside).

### THE MOBILE DESIGN (375px)
- **Fixed bottom nav**, 64px tall + safe-area inset, `surface-1` with a top hairline and a soft upward shadow. Five equal tiles (≥56px tap height): Learn, Practice, Review, Tutor, More — each an icon (24px) above a 11px label. The **active tile**: filled icon + accent label + the **sliding indigo pill** behind it (`layoutId="nav-active-indicator"`, `navIndicator` spring 380/32) that glides on route change. Inactive: `text-muted` icon/label.
- **More** opens a **BottomSheet** (grab handle, slides up, swipe-down to dismiss) listing the six secondary items as 56px rows with leading icons; "Sign out" is visually separated at the bottom and is the only `danger`-tinted row.
- **Top bar** (56px, sticky): contextual. On a home/primary surface — left: class chip ("4th Class", mono pill, tap → class switcher if multi-class), center: empty, right: avatar (→ account sheet). On a deep surface (a lesson, an objective) — left: a 44px **back affordance** (chevron + "Back", or swipe-back gesture), center: a truncated breadcrumb (2.3), right: a contextual action (e.g., "Ask the Chief" in a lesson). The top bar never competes with the bottom nav for the primary action.
- The app shell reserves `pb-24` so content + the bottom-anchored screen CTA clear the bottom nav.

### THE DESKTOP DESIGN (1280px+)
- **Sticky top NavBar**, 64px, a 3-zone grid `[1fr auto 1fr]`: left = wordmark (→ /learn), center = the four primary links with the sliding indigo pill beneath the active one, right = the avatar button (→ dropdown menu). No bottom nav. Links show a hover underline-grow (desktop only). The dropdown is a Radix menu with the secondary items; focus-trapped; arrow-key navigable.
- The wide canvas does **not** add a persistent sidebar — the CourseMap is a destination (`/learn` + the More→Course map), not a permanent rail, to keep content the hero. (Exception: inside a lesson, desktop shows a slim left step-rail — Part 3.)

### THE BREAKPOINT (768px)
Bottom nav persists until **≥1024px**, then swaps to the top NavBar. At 768px the learner still has the bottom nav (it's a tablet held in hands as often as not) + a slim top bar. The avatar menu appears in the top bar at ≥1024px; below that, account lives in the More sheet.

### PSYCHOLOGY & SCIENCE
- **Hick's Law** → four primaries, not nine; the rest demoted. Fewer choices = faster, calmer decisions.
- **Fitts's Law** → bottom nav in the thumb arc on mobile; 56px targets.
- **Spatial memory / consistency** → the same frame everywhere + the sliding indicator builds a mental model of "where things live," reducing cognitive load on every navigation.
- **Serial-position** → Learn (the daily verb) is first; Tutor (the safety net) is last-but-reachable.

### IMPLEMENTATION NOTES
- `src/components/shell/{app-shell,nav-bar,bottom-nav,account-menu,nav-config}.tsx` exist. Keep `APP_NAV` = Learn/Practice/Review/Tutor; keep the `navIndicator` `layoutId`. **Fix the post-auth landing inconsistency:** `login/page.tsx` + `signup/page.tsx` currently redirect signed-in users to `/dashboard`; change both to `/academy` (which passes single-class learners straight through to `/learn`) so a returning learner never lands on the secondary Progress page first. The top bar's contextual modes are a `variant` prop on the shell header (`home` | `deep`).

## 2.2 The CourseMap — the territory (CLIMB + MAP)

### THE EXPERIENCE
The CourseMap is how the learner sees the whole credential and navigates it. It has two deliberately distinct forms: **CLIMB** (mobile default) — a vertical route from start to summit, built for a thumb and a narrow column; and **MAP** (desktop default) — an all-at-once grid that shows the entire territory at a glance. Both answer "where am I, where have I been, where next" spatially: done is emerald behind/below you, next is indigo and lit, the summit is the ticket. A learner can reach it from `/learn` (the home embeds it) and from More → Course map (full-screen).

### THE EXACT COPY
Header: **"Your path to {paperOrClassLabel}"**. Progress rail: **"{solidCount} / {objectiveCount} objectives solid"** + **"{readiness}% ready"**. Summit plate: **"{paperOrClassLabel} — Exam-Ready"**; when not yet reached, a sublabel: **"Clear every objective + pass two timed mocks to light this up."** Node tap (locked) callout: **"Locked — finish {prereqChapterTitle} first."** Node tap (in preparation): **"Coming soon — we're still writing this one."** Empty (no content for class): **"Your {className} path is being prepared."**

### THE MOBILE DESIGN (375px) — CLIMB
- A single vertical **spine** centered in the column, drawn bottom→top. **Units** are the major labeled bands along the spine ("**Unit 2 · Boilers & Steam Systems**", Label, sticky as you scroll past); **Chapters** are smaller sub-labels within a Unit ("Boiler Fittings"); Objectives are **52px circular nodes** strung on the spine, alternating a few px left/right of center to feel like a trail, each with a 1px connector. *(If the data has no Unit level yet — see 0.7 — Chapters become the top bands and the Unit sub-label is omitted.)*
- Node states (Part 0.7 colors): Mastered = emerald fill + white check; In progress = indigo ring, white center; Not started = `surface-2` fill, `text-muted` dot; Review due = indigo ring + a small amber "due" pip; Locked = grey + lock glyph; In preparation = dashed grey outline. The **next** objective is 56px, indigo fill, soft accent halo, a "Start" pip — the eye's anchor.
- The **summit** sits at the top: a serif plate with the ticket name; grey + aspirational until exam-ready, then emerald glow + a one-time `milestonePop` celebration (Part 4) the first time it lights.
- Tapping a node: reachable → its lesson; locked → a BottomSheet with the lock copy + "what unlocks this"; review-due → straight into that objective's review. The current scroll position auto-centers on the next node on open.
- A sticky mini-header carries the progress rail copy + a slim 0→100 progress bar tinted by readiness zone.
- Gestures: vertical scroll only; tap to enter; no horizontal swipe (reserved for in-lesson beats, Part 3).

### THE DESKTOP DESIGN (1280px+) — MAP
- An **all-at-once grid** inside the content column: **Unit** bands (a labeled, collapsible header per Unit) → **Chapter** sub-groups within each Unit → Objectives as **64px tiles** in a responsive grid (auto-fill, ~6 per row at 1080px). Units give the wide canvas its structure; collapsing a Unit folds its chapters so a learner can scan the whole paper. The entire credential is visible without deep scrolling — the desktop advantage is *seeing the whole territory and its relationships*. *(No Unit data → Chapters are the top groups.)*
- Tile states mirror the node states; the next tile carries the indigo ring + "Start here." **Hover** (desktop only) lifts the tile `y:-2` + `shadow-card` and shows a tooltip: title · state · mastery% · the action verb. Click = the same routing as mobile.
- The summit (Exam-Ready plate) anchors top-right. A **CourseProgressRail** spans the top: the counter, the readiness %, the overall bar.
- A **view toggle** (top-right: "Map · Climb") lets a desktop user switch to the vertical CLIMB if they prefer a linear read; mobile users get a "Map" toggle only when the screen is wide enough (≥640px landscape).

### THE BREAKPOINT (768px)
MAP grid with 3–4 tiles per row; CLIMB available via the toggle. Below 640px: CLIMB only (the grid is unreadable narrow). The switch point is 640px; the toggle is hidden below it.

### PSYCHOLOGY & SCIENCE
- **Method of loci / spatial memory** → a stable map location for each objective; learners remember "the boiler one near the top" — navigation becomes recall, not search.
- **Goal-gradient + endowment** → the lit next node and the emerald trail behind; the summit as the owned destination.
- **Von Restorff (isolation)** → the single indigo "next" node stands out among calm greys; attention goes exactly where intended.
- **Closure (Gestalt)** → the connected spine/route reads as one journey, not scattered tasks.

### IMPLEMENTATION NOTES
- New `CourseMap` component (`src/modules/learning/components/course-map.tsx`) replacing the accordion (`curriculum-map.tsx`); `view: 'climb' | 'map'` prop defaulting by breakpoint via a CSS/JS media check. Data from `getLearningOverview().path` (sections→chapters, objectives with `band`/`status`/`mastery`/`dueCount`). Node→route: objective → `/learn/[objectiveId]`; review-due → `/review?topic=...`. Promote ordering into `buildLearningPath` (sort by `sortOrder`, Part 1 note). Summit lights when `readiness.ready === true`. Reduced-motion: spine/tiles render final state, no draw, no pop.

## 2.3 The breadcrumb system — the trail

### THE EXPERIENCE
On any surface deeper than a primary (a lesson, an objective detail, a chapter exam, an exam result), a breadcrumb tells the learner exactly where they are in **Class › Paper › Chapter › Objective** and lets them jump back up. It is the antidote to "how did I get here / how do I get back."

### THE EXACT COPY
Full trail (desktop): **{Class} › {Paper} › {Unit} › {Chapter} › {Objective}** — e.g. "4th Class › Paper 4A › Boilers & Steam › Boiler Fittings › Safety valves". Each segment before the last is a link; the last is the current page (not a link, `aria-current="page"`). When the Unit level is absent in data (0.7), drop the Unit segment → a four-segment trail.

### THE MOBILE DESIGN (375px)
Width is scarce, so the breadcrumb **collapses to the two most useful nodes**: a back chevron + the **parent chapter** ("‹ Boiler Fittings") in the top bar center, with the full trail available by tapping it (opens a small popover listing Class / Paper / Unit / Chapter as tap targets). The current objective title is the screen's own h1 below the bar, so it isn't duplicated in the crumb. Swipe-from-left-edge = back one level (mirrors the chevron).

### THE DESKTOP DESIGN (1280px+)
The full five-segment trail renders inline above the page title, 14px, `text-muted` with `text` on the current segment, `›` separators, each link with a hover underline. It never wraps; if it would, the middle segments truncate (Unit first, then Chapter) with an ellipsis + `title` attribute, always preserving Class · Paper · {current Objective}.

### THE BREAKPOINT (768px)
Show **{Chapter} › {Objective}** inline (drop Class/Paper to the popover) — enough context without wrapping.

### PSYCHOLOGY & SCIENCE
- **Wayfinding / cognitive mapping** → the trail externalizes location so working memory isn't spent tracking it.
- **Reversibility (Nielsen)** → a clear, cheap way back lowers the cost of exploring, which increases exploration.

### IMPLEMENTATION NOTES
- The `Breadcrumb` component already links any href-bearing item; the fix is **supplying the hrefs** on every deep surface and extending the objective shape with `sectionId/paperId/paperCode/paperTitle` (per PHASE_8). Build a `buildBreadcrumb(objective)` helper in `catalog/labels.ts` returning the four labeled, href'd segments. Add it to `/learn/[objectiveId]`, `/learn/chapter/[sectionId]`, exam result pages, and the public lesson view. Mobile collapse is a `variant="compact"` prop.

## 2.4 The Continue card + the "what should I study next" engine

### THE EXPERIENCE
The flow engine answers "what now?" with **one** recommendation, surfaced in **exactly one place** — the Continue card at the top of `/learn`. The learner never has to decide what to study; the card already decided, with a reason. This is the single most-used control in the product after the first week.

### THE EXACT COPY (by next-action type — the resolver's six outcomes)
- **diagnostic** (shouldn't occur post-funnel, but safe): "**Take your placement** — 6 quick questions to set your starting line." Button: "Start placement".
- **review** (SRS due): "**{n} reviews are due** — clear them first so nothing slips." Button: "Review now ({n})". Sub: "5 min · keeps what you've learned from fading."
- **drill_weak** (exam soon + a weak objective): "**Your exam is in {days} days. Let's shore up {objectiveTitle}** — it's your weakest weighted topic." Button: "Drill {objectiveTitle}".
- **exam_sim** (strong + exam soon): "**You're close. Sit a timed mock** to prove it under exam conditions." Button: "Start a mock exam".
- **next_topic** (the common case): "**Today: {objectiveTitle}**" Button: "**Start today's lesson →**". Sub: "~{minutes} min · {chapterTitle}".
- **exam_ready** (the gate is green): "**You're exam-ready for {paperLabel}.** Keep sharp with reviews and a mock when you want one." Button: "Review · or sit a mock".
- **explore_catalog** (fallback, nothing else applies): "**Pick where to begin**" Button: "Open the course map".

Header above the card (returning learners; first-login uses Part 1 copy): the ReturnGreeting line (Part 4).

### THE MOBILE DESIGN (375px)
The Continue card is the first thing under the top bar on `/learn`: a `feature` Card — eyebrow (the reason, Label accent), title (Card-h3 serif), meta (Label muted), and the **bottom-anchored** primary Button repeating the card's action so the action is also in the thumb zone (the card is tappable in full as a fallback). Below it, a one-line "rest of today" list (≤3 chips: "then: {objective}", "then: {n} reviews") so the learner sees the shape of the session without it becoming a decision. Below that, the embedded CourseMap (CLIMB).

### THE DESKTOP DESIGN (1280px+)
The Continue card spans the top of the content column, wider, with the action button inline-right (not bottom-anchored). The "rest of today" renders as a horizontal 3-item mini-plan with est-minutes. The CourseMap (MAP) sits below. The left context (class, readiness mini-ring) can ride a slim header strip.

### THE BREAKPOINT (768px)
Card full-width, button inline-right (room exists), CourseMap MAP below with 3-up tiles.

### PSYCHOLOGY & SCIENCE
- **Hick's Law / decision-paralysis removal** → one recommended action, pre-decided, with a reason (the reason builds trust that it's not arbitrary).
- **Flow (Csikszentmihalyi)** → the engine routes to the right challenge (ZPD) so the learner stays in flow, never bored or overwhelmed.
- **Goal-gradient** → "exam in {days} days" + weakest-weighted targeting accelerates effort where it moves readiness most.
- **Zeigarnik** → "{n} reviews due" is an open loop surfaced gently, not nagging.

### IMPLEMENTATION NOTES
- The engine is `src/modules/dashboard/resolver.ts` `resolveNextAction(LearnerState)` — pure, six-priority, already unit-tested. **Eliminate the duplicated logic:** `/learn` currently computes its own primary from `today.items[0]`; instead have `/learn` consume `resolveNextAction` (or have the resolver delegate to the learning path) so the two can't diverge, and map each `NextActionType` to the copy above + the right route. **Unify the vocabulary:** rename the dashboard layer's `topic` lexicon to `objective` in resolver copy ("Drill {objective}"). `EXAM_SOON_DAYS = 30`. The "rest of today" comes from `coach.planTodaySession` (reviews→weakest-weighted→mock→continue, 40-min budget). Reduced-motion: no card entrance movement, opacity only.

## 2.5 The cross-surface orientation contract

**The rule, enforced everywhere:** (1) **Where am I** — the active nav indicator + the breadcrumb + the screen h1 always name the current location. (2) **Where have I been** — the CourseMap's emerald trail + the StudyLog (Part 4) + "Mastered ✓" states. (3) **Where to go next** — the Continue card on `/learn`, and on any dead-end (exam result, lesson done, empty queue) a **mandatory forward CTA** that routes to the next best action (never a screen with no way forward). Every "results"/"done"/"empty" state in this spec includes that forward CTA by contract — if a screen can be reached, it can be left toward progress.

# PART 3 — THE LESSON EXPERIENCE (the core loop, beat by beat)

> One lesson = one objective. This is where learning actually happens and where the science must be invisible. The lesson is a **phased state machine** (`LessonRunner`, `src/modules/learning/components/lesson-runner.tsx`): **ORIENT → (TEACH beat → CHECK)×N → GUIDED PRACTICE → MASTERY CHECK → DONE**, built from the 8-element template by `buildLessonFlowFromMarkdown` (`lesson-flow.ts`). Lesson bodies render KaTeX; question stems/options/explanations are plain text. The whole experience must feel like a competent person teaching you one thing at a time — never a wall of text, never a quiz that just scores you.

## 3.0 The shape of one lesson + the persistent chrome

### THE EXPERIENCE
The learner taps "Begin" and enters a focused, single-column reading-and-doing space. They are taught one idea, asked to use it, told exactly why their answer was right or wrong, taught the next idea, and so on — each beat a small, completable unit. Support is heavy early (worked examples, hints) and **fades** as competence grows (guided practice → unscaffolded mastery check). They leave knowing one objective cold, with the number on the map moved. Throughout, three things are always present: **where they are in the lesson** (the step rail/progress), **a way to get unstuck** (Ask the Chief), and **a way out that saves their place** (exit → resume).

### THE EXACT COPY (persistent chrome)
- Exit affordance label (mobile back / desktop "Exit"): tapping mid-lesson shows no scary dialog — a quiet toast on leave: **"Saved. Pick up right here when you're back."**
- Ask-the-Chief entry (always available): **"Stuck? Ask the Chief"** (becomes contextual inside a check: **"Ask the Chief about this one"**).
- Step rail labels: **Learn · Practice · Mastery** (the three phases the learner sees; ORIENT folds into Learn, DONE is the payoff).

### THE MOBILE DESIGN (375px)
- **Top:** a slim 52px bar — left: back chevron (saves + exits to the CourseMap), center: a **thin segmented progress bar** (the three phases as segments that fill; the current beat advances a sub-fill within the active segment), right: an "Ask the Chief" icon button (44px). The breadcrumb is one tap behind the back chevron (Part 2.3 compact).
- **Body:** one beat at a time, centered, 20px gutters, generous line-height (1.6), 16px+ body. Beats occupy the viewport; the learner advances with the **bottom-anchored primary button** ("Continue" / "Check answer" / "Got it") in the thumb zone, OR a **left/right swipe between completed beats** (swipe is for revisiting taught beats, not skipping ahead past an unanswered check).
- **Bottom:** the single primary action, full-width, 52px, bottom-anchored, `shadow-accent`. Its label is always the one next move.
- The phase machine swaps beats with `chunkTransition` (cross-fade + 10px rise); the progress segment animates its fill on each advance.

### THE DESKTOP DESIGN (1280px+)
- **Left rail (~240px, sticky):** the `LessonStepRail` — the three phases (Learn/Practice/Mastery) as a vertical list with the current one highlighted (indigo), completed ones checked (emerald) and **clickable to revisit**, future ones muted. Under it, a small objective-context block (objective title, chapter, the mini mastery number for this objective) and a persistent **"Ask the Chief"** button.
- **Center column (max ~680px):** the beat, centered, with comfortable measure. Worked examples and equations have room to breathe (KaTeX display blocks centered, never cramped).
- **No bottom bar:** the primary action button sits at the bottom of the center column, inline; "Continue"/"Check answer" with the same labels. Hover lifts it; the step rail items have hover states.
- The extra width is used for *calm and focus*, not more density — a single idea, well-set, is the point.

### THE BREAKPOINT (768px)
Single column like mobile, but the step rail becomes a **horizontal stepper** under the top bar (Learn · Practice · Mastery with the active one marked) instead of a left rail; the primary action is inline at the bottom of the content (not bottom-anchored — room exists). Swipe-between-beats still available (touch tablet).

### PSYCHOLOGY & SCIENCE
- **Cognitive Load Theory (Sweller)** → one beat at a time, ≤75 words per idea, no second new term mid-paragraph; working memory is never overloaded.
- **Segmenting principle (Mayer)** → learner-paced beats (they tap to advance) outperform a continuous wall.
- **Scaffolding & fading (Vygotsky/ZPD; Renkl)** → heavy support early, removed by the mastery check.
- **Signaling** → the step rail + progress bar signal structure and position (where am I in this lesson).

### IMPLEMENTATION NOTES
- `LessonRunner` phases already exist; persistence via `sessionStorage` key `lesson-phase-<objectiveId>` survives a re-auth. **Capture `recordPracticeAnswer` results** (it returns `{ok}`) and on `ok:false` (dead session) surface the re-auth callout + keep local state — never silently lose progress. Build/keep `LessonStepRail` (rail on desktop, horizontal stepper ≤1023px). The progress bar reads phase + beat index from the flow. Reduced-motion: beat swaps are opacity-only; progress fills jump.

## 3.1 ORIENT — the authored outcome (the "why this matters / what you'll be able to do")

### THE EXPERIENCE
Before any teaching, the learner reads a short, concrete promise of capability tied to the plant floor: *here's the gauge/alarm/decision this objective is about, and here's exactly what you'll be able to do at the end.* It frames the lesson as a capability to acquire, not pages to read — and it gives the brain a schema to hang the beats on.

### THE EXACT COPY (template, authored per objective; this is the ORIENT beat shape)
> **{Plant-floor hook — one concrete line.}** e.g. "A safety valve lifts at 1,034 kPa and won't reseat. Knowing why is the difference between a controlled blowdown and a damaged seat."
>
> **By the end, you'll be able to:** {authored outcome verb-phrase} — e.g. "explain why a safety valve simmers or fails to reseat, and name the three causes an examiner expects."
>
> *{One line of stakes/relevance to the exam + the floor.}* e.g. "This is worth ~3 marks on 4A and it's the kind of thing a chief asks you on day one."

Primary button: **"Let's get into it →"**

### THE MOBILE / DESKTOP DESIGN
- Mobile: a calm full-screen beat — the hook in serif Card-h3, the outcome in a `Callout` (tone `info`, indigo-soft) with a target icon, the stakes line in `text-secondary`. Bottom-anchored "Let's get into it →".
- Desktop: same content centered in the column; the step rail shows "Learn" active. The `Callout` outcome is the visual anchor (the eye lands on what they'll be able to do).
- Breakpoint 768: identical, horizontal stepper.

### PSYCHOLOGY & SCIENCE
- **Advance organizer (Ausubel)** → the outcome primes a schema; subsequent beats attach to it.
- **Goal-setting (Locke & Latham)** → a specific, concrete capability goal beats "learn about safety valves."
- **Relevance/expectancy (Keller's ARCS)** → the floor + exam stakes answer "why should I care," fueling attention.

### IMPLEMENTATION NOTES
- ORIENT is the first chunk from `buildLessonFlowFromMarkdown` (`flow.orient`); render the authored outcome (already in content). The plant-floor hook + stakes are part of the authored lesson body's opening per the RESTRUCTURE_TEMPLATE; if a lesson lacks a clear ORIENT, that is a **content gap to flag** (Area 9 / the audit), not something the renderer invents.

## 3.2 TEACH beat — one idea, taught the way a chief teaches

### THE EXPERIENCE
A single idea, one bolded lead-in, ≤75 words, in plain plant-floor language. On any quantitative idea, the learner sees a **worked example before they are ever asked to calculate** — given → formula stated → substitution → arithmetic → result with units → one-line plant interpretation. The beat ends with the learner tapping "Continue" — a tiny act of agency that paces them and signals "I've got this one."

### THE EXACT COPY (shape; authored per beat)
- Lead-in (bold): **"{the one idea, named}"** then ≤75 words of explanation.
- Worked-example beat carries a badge: **"Worked example"** (Badge, accent) and follows the canonical six-line form. A misconception/consolidation beat carries **"Watch out"** (Badge, amber) and is excluded from quizzing.
- Button: **"Continue →"** (or after a worked example: **"Makes sense — continue →"**).

### THE MOBILE / DESKTOP DESIGN
- Mobile: the beat text set at 16px/1.6; bold lead-in; worked examples in a bordered `surface-1` block with the "Worked example" badge top-left, each line on its own row, the result line emphasized (emerald tick + units). **KaTeX display math:** centered, in an `overflow-x:auto` container with a right-edge fade; if a single equation exceeds width it horizontally scrolls (momentum) rather than overflowing the layout — and inline math never breaks the line box. Bottom-anchored "Continue".
- Desktop: same, with the worked-example block given comfortable width; the step rail shows Learn active with a sub-progress of beats. Hover on "Continue".
- Breakpoint 768: single column, equations get more width before scrolling.

### PSYCHOLOGY & SCIENCE
- **Worked-example effect (Sweller; Renkl)** → studying a worked solution before solving builds the schema with far less load than problem-solving cold; this is *the* lever for the calculation-heavy SOPEEC content (e.g., 54% of 3A1 is thermodynamics).
- **Dual coding (Paivio)** → the plant-floor anchor (the gauge, the valve) pairs a visual/situational referent with the verbal idea.
- **Chunking** → one bolded idea per beat = one chunk in memory.
- **Self-pacing / agency** → tapping "Continue" is a micro-commitment (foot-in-the-door) that sustains momentum.

### IMPLEMENTATION NOTES
- Beats come from `buildLessonFlowFromMarkdown` (split on `##` for headed lessons, on bolded lead-ins + sentence boundaries otherwise; short chunks merged; trailing fragment dropped). Worked-example badge keys off the authored `<!-- worked-example -->` marker / "Worked example" heading (NOT a digit detector). KaTeX via react-markdown + remark-math + rehype-katex (lesson bodies only). **Cap headed-lesson beats** so a long `##` section can't become a wall — if a beat exceeds ~120 words, split on its bolded lead-ins; if none, on sentence boundaries. Global `.katex-display { overflow-x: auto }` + the right-edge fade utility on both the in-app and public lesson routes.

## 3.3 The concept-tagged CHECK — retrieval that teaches

### THE EXPERIENCE
Right after the beat that taught a concept, the learner is asked to **use** it — one focused question, placed by `conceptTag` to match the beat that just taught it. They commit to an answer (no take-backs once submitted, like the real exam). Then the magic: **elaborated feedback that teaches** — not "correct/incorrect," but *why the right answer is right AND why each wrong option is wrong and what misconception it reveals.* A miss is information, never a failure; the feedback is amber-calm, names the trap they fell for, and offers a one-tap "re-read the beat that covers this." Multi-angle questioning means the same concept is tested from different angles across the lesson (recognition, then generation, then a scenario) so understanding generalizes.

### THE EXACT COPY
- Prompt eyebrow: **"Quick check"** (Label, accent).
- Submit button (pre-answer): **"Check answer"** (disabled until an option is selected).
- After a **correct** answer — feedback header: **"Right. {one-line why}"** then the elaborated explanation (why this is right; and a brief why-not on the most tempting distractor). Button: **"Next →"**.
- After a **wrong** answer — header (amber, calm): **"Not quite — here's the trap."** Then: **"You picked {chosen}. That's the {named misconception} — {why it's wrong}."** Then: **"The answer is {correct}, because {why}."** Two buttons: **"Re-read this beat"** (→ scrolls to the matching teach beat) and **"Got it — next →"**.
- Scaffold hint (available before answering, one tap): **"Show a hint"** → reveals one nudging line, not the answer. After it's used: the eyebrow notes nothing (no shaming).
- Thin-bank honesty (if only one check question exists for a beat): no change to the single-question flow, but the DONE screen is honest about it (3.7).

### THE MOBILE DESIGN (375px)
- The `QuestionCard`: stem in 16px text (plain, no KaTeX), then the `OptionGroup` — each `OptionButton` ≥54px, full-width, the radiogroup with roving tabindex. Selecting washes the option indigo (`optionSelect`, no snap). **"Check answer"** is bottom-anchored, enabling on selection.
- On submit: the chosen option locks; the correct option gets an emerald border + a **drawn check** (`checkDraw`); a wrong choice gets an amber border (calm `feedback`, no shake/flash). The **feedback panel slides up** beneath the options (a `BottomSheet`-style expand or an inline reveal) with the elaborated explanation; the primary button becomes "Next →" / "Got it — next →" bottom-anchored. "Re-read this beat" is a secondary text link in the panel.
- "Show a hint" is a small ghost link above the options; "Ask the Chief about this one" is in the top-bar icon's reach and also a link in a wrong-answer panel.

### THE DESKTOP DESIGN (1280px+)
- The `QuestionCard` centered in the column; options full-width within it; the feedback panel expands inline beneath (no sheet). The primary action sits inline at the bottom of the card. Hover states on options (desktop only). The step rail shows the phase. The "Ask the Chief" rail button can pre-fill with this question's stem + the chosen wrong option as context.

### THE BREAKPOINT (768px)
Inline feedback (not a sheet), options full-width, primary action inline. Roving-tabindex + tap both supported.

### PSYCHOLOGY & SCIENCE
- **Testing effect / retrieval practice (Roediger & Karpicke)** → retrieving right after learning cements far better than re-reading; the check IS the learning, not an assessment afterthought.
- **Elaborated feedback (Hattie & Timperley; Shute)** → feedback that explains *why* (and why-not for distractors) produces the largest learning gains; "correct/incorrect" produces almost none.
- **Desirable difficulties (Bjork)** → commit-then-reveal (no take-backs) makes retrieval effortful and durable.
- **Error as information / generative error (Kornell)** → a miss with explanation outperforms an avoided error; the amber-calm framing protects self-efficacy so the learner stays.
- **Misconception-targeted distractors** → each wrong option maps to a specific known error, so the feedback can name the exact trap (this is authored per question, Area 9).
- **Varied practice / transfer-appropriate processing** → multi-angle testing of one concept builds flexible, exam-ready knowledge, not brittle recognition.

### IMPLEMENTATION NOTES
- Checks are placed by `conceptTag` → beat-slug match (`lesson-flow.ts`), with positional spread as fallback. `QuestionCard` + `OptionGroup`/`OptionButton` exist; options **shuffle per render** with a deterministic per-(question, attempt) seed (stable within an attempt) and `answer_index` remapped everywhere correctness is checked. Elaborated feedback needs **per-distractor rationale**: extend the question model with `optionRationales: Record<optionIndex, string>` (authored; Area 9 flags banks lacking it — until authored, fall back to the single `explanation` for the why-right and a generic "that's a common mix-up" only if no rationale exists, and flag it). "Re-read this beat" uses the `reteachHeading`/`remediationFor` the flow already provides. Every answer → `recordPracticeAnswer` → per-objective EMA + SRS intake on miss. Fire `practice_answered` analytics.

## 3.4 GUIDED PRACTICE — scaffolding fades

### THE EXPERIENCE
After the teach-and-check beats, a short set of practice questions where support is **deliberately lighter** than the checks: hints are available but the worked-solution is hidden until after answering, and questions interleave the lesson's concepts rather than testing them one-by-one in taught order. This is the bridge from "I followed along" to "I can do this myself."

### THE EXACT COPY
- Phase intro (step rail advances to **Practice**): a one-line `Callout`: **"Now you try — same ideas, less hand-holding."**
- Hint link: **"Show a hint"** (one nudge). After answering, a **"See the worked solution"** expandable appears (the full method, for the ones who want it).
- Encouragement on a correct streak (MotivatorCard, Part 4): **"That's three in a row. This is clicking."**

### THE MOBILE / DESKTOP DESIGN
- Same `QuestionCard` mechanics as the check, minus the always-on re-teach; the worked solution is a post-answer expandable. Interleaving means consecutive questions hit different concepts from the lesson. Mobile bottom-anchored actions; desktop inline; step rail on "Practice."
- Breakpoint 768: as mobile with inline actions.

### PSYCHOLOGY & SCIENCE
- **Fading (Renkl & Atkinson)** → removing scaffolds as competence grows is what transfers skill; keeping them too long creates the **expertise-reversal effect** (over-support hurts the now-competent learner).
- **Interleaving (Rohrer)** → mixing concepts beats blocking; it forces discrimination, which the exam demands.
- **Variable reward (ethical)** → the streak acknowledgement is earned and true (Part 4), not a slot machine.

### IMPLEMENTATION NOTES
- `flow.practiceQuestionIds`; `QuestionCard` already supports scaffold hints + a worked-solution reveal in practice. Interleave by ordering practice across the lesson's `conceptTag`s rather than grouping. Streak detection feeds `MotivatorCard` (`lesson_practice_done` / a correct-streak moment).

## 3.5 CONSOLIDATION / misconception beat

### THE EXPERIENCE
Before the mastery gate, one beat that pulls the lesson together and names the **common exam traps and misconceptions** for this objective explicitly — "here's where people lose the mark." It's a processing beat (not quizzed) so the learner consolidates without the pressure of a check.

### THE EXACT COPY
- Badge: **"Watch out"** (amber). Header: **"Where engineers lose this mark"**. Body: the 1–3 named misconceptions/traps for the objective, each as a bolded trap + the correction. Closes with a one-line recap: **"In one line: {the objective's core takeaway}."** Button: **"I'm ready to prove it →"**.

### THE MOBILE / DESKTOP DESIGN
- A distinct amber-tinted `Callout` block (calm amber, not alarm), the traps as a short list. Mobile bottom-anchored continue; desktop inline. The "I'm ready to prove it" button sets an expectant tone for the mastery check.

### PSYCHOLOGY & SCIENCE
- **Refutation text (Tippett)** → explicitly naming and correcting a misconception changes it far more than just stating the correct fact.
- **Consolidation / summarization** → a recap beat strengthens the memory trace before the test.
- **Pre-test expectancy** → "prove it" frames the mastery check as a chance to demonstrate, not a threat.

### IMPLEMENTATION NOTES
- Flagged by `MISCONCEPTION_RE` in the flow; excluded from check placement; rendered with the "Watch out" badge. Authored content; flag objectives lacking a misconception/recap block (Area 9).

## 3.6 MASTERY CHECK — the honest gate

### THE EXPERIENCE
The unscaffolded test of the objective: a small set of questions, no hints surfaced by default, exam-style. Passing requires **≥2 mastery questions answered AND ≥70%** — so a single lucky question can never declare mastery, and a thin bank is handled honestly. Clearing it advances the objective toward "solid," moves the map and the readiness number, and triggers the quantified-mastery celebration (Part 4). Not clearing it is framed as "not yet" — the objective stays in rotation and the learner is routed to the exact weak beat.

### THE EXACT COPY
- Phase intro (step rail → **Mastery**): **"Mastery check — no hints this time. Show it's yours."**
- On pass: header **"That's mastered."** + the quantified line (Part 4): **"{objectiveTitle} is yours now — that's {marks} marks you can count on."** Button: **"See what's next →"**.
- On not-pass (<70% or <2 correct): header (calm, amber) **"Not yet — and that's fine."** Body: **"You're at {score}%. One concept is still shaky: {weakConcept}. Five minutes on it and you'll have this."** Buttons: **"Re-learn {weakConcept}"** (→ the matching beat) and **"Try the mastery check again"**.
- Thin-bank honesty (if the objective has <~10 questions so the mastery set is tiny): a one-line note after passing: **"Heads up: this objective has a small question bank, so this check isn't the whole picture — your mocks will confirm it."**

### THE MOBILE / DESKTOP DESIGN
- Same `QuestionCard` mechanics; no "Show a hint" by default (a single "I'm stuck — Ask the Chief" remains, because abandoning beats gaming). On completion, a **results micro-screen**: the score, the pass/not-yet state, the celebration or the re-learn route. Mobile bottom-anchored; desktop inline; step rail completes (all three emerald) on pass.
- The celebration (pass): a single `milestonePop` on the objective's now-emerald node/marks line — dignified, ~600ms, no confetti. Reduced-motion: the emerald state simply appears.

### PSYCHOLOGY & SCIENCE
- **Mastery learning (Bloom)** → advance only on demonstrated mastery; loop until solid. The ≥2-and-≥70% rule operationalizes it and **prevents the gameable "elimination-passable" path** (a safety-cert integrity requirement).
- **Self-efficacy (Bandura)** → "not yet, and that's fine" + a precise 5-minute fix keeps the learner in the game; vague failure drives them out.
- **Endowed progress / quantified gain** → "that's {marks} marks you can count on" converts an abstract score into owned, exam-relevant value.

### IMPLEMENTATION NOTES
- `flow.masteryQuestionIds`; gate = `MASTERY_PASS 0.7` AND ≥2 mastery questions (`lesson-runner.tsx`). On pass, mastery EMA crosses toward solid (needs ≥5 lifetime attempts for true "solid" — the lesson pass contributes; full solid may require later practice/mocks, which the copy ("mocks will confirm") honestly sets up). `marks` = the objective's exam weight expressed in marks (from `EXAM_WEIGHTINGS`); if not derivable, say "marks on the exam" without a number. Not-pass lowers nothing punitively; it keeps the objective in the path. Fire `mastery_passed` on pass.

## 3.7 DONE — the honest payoff + the pull onward

### THE EXPERIENCE
The lesson ends on a true, earned high: an honest whole-lesson score (not a single-question 100%), the objective marked mastered on the map, the readiness number visibly ticking up, and **one obvious next step** so momentum carries straight into the next lesson or the due reviews. The end is an invitation, not a cul-de-sac.

### THE EXACT COPY
- Header: **"Lesson complete."** Sub: **"You got {lessonCorrect} of {lessonAnswered} right across the whole lesson — and {objectiveTitle} is now mastered."**
- The readiness delta line: **"Readiness {oldReadiness}% → {newReadiness}%."** (animated count-up).
- The forward step (from the flow engine, Part 2.4): a `feature` card — e.g. **"Next: {nextObjectiveTitle}"** button **"Keep going →"**, plus a secondary **"{n} reviews are due — clear them"** if any, plus **"Back to your map"**.
- If this pass made the learner exam-ready: the exam-ready celebration replaces the next-step (Part 4 + Part 5).

### THE MOBILE / DESKTOP DESIGN
- Mobile: a calm celebration screen — the objective's emerald check + the honest score, the readiness count-up (a small ReadinessRing or a delta chip), then the bottom-anchored "Keep going →" with secondary links above the fold-end. 
- Desktop: same centered; the step rail fully emerald; the next-step card inline; a subtle return of the CourseMap context (the just-mastered node now emerald) if shown.
- Breakpoint 768: as mobile, inline actions.

### PSYCHOLOGY & SCIENCE
- **Peak-end rule** → the lesson ends on an earned win + a forward pull, so the *memory* of the lesson is "that felt good and I'm moving."
- **Goal-gradient** → showing readiness tick up at the end ties the local win to the global goal.
- **Zeigarnik / completion + next open loop** → close this loop, open the next ("Next: …") so stopping feels like leaving something unfinished.
- **Honesty** → the whole-lesson score (not a cherry-picked 100%) keeps the moat intact; learners trust a number that isn't always perfect.

### IMPLEMENTATION NOTES
- `lesson-runner.tsx` done-screen already reports real `lessonCorrect/lessonAnswered`. Add the readiness delta (recompute via `getLearningOverview` or pass the pre/post readiness). The forward step consumes the flow engine (Part 2.4). Flip `profiles.first_lesson_begun` is handled at first-begin; here fire `lesson_completed` (+ `readiness_changed` if it moved, + `exam_ready_reached` if the gate just went green).

## 3.8 The beat-to-beat pull (the dopamine of a single lesson)

The lesson is engineered to be **hard to stop mid-way**, ethically: every beat is short and completable (a small win every 20–60s); the progress bar always shows you're close to the next phase; checks deliver the micro-reward of "right" (or the genuinely-useful "here's the trap"); the step rail shows two of three phases filling; and the DONE screen pays off + opens the next loop. The "addiction" is to *visible understanding accruing* — the only dependency worth building. There is **no** artificial streak pressure inside a lesson, no time pressure (the lesson is untimed; only the exam sim has a clock), and no punishment — the pull is forward, never fear of loss.

# PART 4 — THE MOTIVATION & DOPAMINE SYSTEM (every mechanic)

> The system that makes the platform pull harder than the apps these engineers are already addicted to — **ethically.** Every mechanic is fired by *real progress toward a real ticket*; nothing here is manufactured, nothing shames, nothing creates loss-anxiety. The dependency being built is on **visible understanding accruing** — the only one worth building. Components exist (`FirstBeginMoment`, `MotivatorCard`, `ReturnGreeting`, `StudyLog`, `lib/motivator.ts`, `lib/motivation-actions.ts`); this Part deepens their copy, states, and triggers and adds the near-mastery nudge, the quantified-mastery celebration, the progress-is-permanent layer, and the weekly anchor.

## 4.0 The principle (the ethics frame — applies to every mechanic below)

The reward is always **true and earned**: a number that really moved, marks that are really yours, reviews that really keep knowledge from fading. There is **no streak to break** (gaps never shame), **no fake scarcity**, **no loss-aversion trap**, **no variable-ratio slot-machine**. The "variable reward" is only the natural variability of *real* progress (some sessions move the needle more). If a mechanic would fire without real progress behind it, it does not ship. This is the line that separates this product from engagement-farming, and it is non-negotiable on every screen.

## 4.1 The First Begin moment

### THE EXPERIENCE
The instant a brand-new engineer taps into their very first lesson, a brief, dignified overlay marks the threshold — *this is where it begins* — then dissolves into the lesson. It fires exactly once, ever. It is not a tutorial or a wall; it's a single breath that says "you've started," converting the abstract decision (I'll study for my ticket) into a concrete, felt beginning.

### THE EXACT COPY
> **This is where it begins, {firstName}.**
> Your {className} ticket starts with this one objective. Take it at your pace — we'll be right here.
>
> *(button)* **Begin →**

### THE MOBILE / DESKTOP DESIGN
- A full-bleed overlay over the lesson, calm `bg` with the wordmark small at top, the line centered (Display-2 serif), the sub (Sub), and a single bottom-anchored (mobile) / centered (desktop) **Begin →** button. On dismiss it **cross-fades** (0.42s) into the ORIENT beat — no jarring cut.
- Mobile: button bottom-anchored, 52px. Desktop: centered, the overlay narrower (max 520px) on a dimmed lesson behind.
- Fires once via `profiles.first_lesson_begun`; tapping Begin flips the flag (`markFirstLessonBegun`) and reveals ORIENT. Reduced-motion: appears and dissolves with opacity only.

### PSYCHOLOGY & SCIENCE
- **Commitment & consistency (Cialdini)** → naming the beginning converts intention into an identity act ("I am someone who has started").
- **Fresh-start effect (Dai et al.)** → a marked threshold boosts goal pursuit.
- **Peak-end / first-impression** → the journey's opening beat is deliberate and warm, setting the emotional tone for everything after.

### IMPLEMENTATION NOTES
- `FirstBeginMoment` exists; gate on `profiles.first_lesson_begun`, flip via `markFirstLessonBegun`. Fire `lesson_started` analytics on Begin.

## 4.2 The adaptive motivator (MotivatorCard) — every moment, every word

### THE EXPERIENCE
At meaningful transitions inside a lesson, a small card slides in for a beat with one earned, plain-spoken line in the Chief's voice, then auto-dismisses. It is the "good — keep going" a great coach gives at exactly the right moment: never generic praise, always tied to the thing that just happened. Each moment type fires **at most once per lesson** (no repetition, no spam).

### THE EXACT COPY (every moment type)
- **lesson_first_correct** (their first correct answer in this lesson): > **There it is — you just used it.**
- **lesson_teach_done** (finished the teaching beats, entering practice): > **You've got the ideas. Now let's make them stick.**
- **correct_streak_3** (three correct in a row in practice/mastery): > **Three straight. This is clicking.**
- **lesson_practice_done** (finished guided practice, entering mastery): > **Practice done — and you're getting faster. One more set to lock it in.**
- **lesson_mastery_pass** (passed the mastery gate): > **Mastered. {objectiveTitle} is yours.** *(this hands off to the quantified celebration, 4.6)*
- **comeback** (got a question right immediately after a miss, same lesson): > **That's the fix. Misses are just information — you used it.**
- **lesson_complete** is owned by the DONE screen (3.7), not a MotivatorCard, to avoid doubling the payoff.

### THE MOBILE / DESKTOP DESIGN
- A compact card (`surface-1`, `shadow-card`, accent left-edge), one line of text + a small relevant glyph (a check, a spark). **Mobile:** slides up from above the bottom CTA (never covering it), ~88% width, centered, **auto-dismisses after 4s** (or on tap). **Desktop:** slides in top-right of the content column, auto-dismisses after 4s. `role="status"`, `aria-live="polite"`. Motion: `milestonePop` in, fade out. Reduced-motion: appears static, still auto-dismisses (a slightly longer 5s so it's readable without motion cueing it).
- **WCAG 2.2.1 (timing):** because it auto-dismisses, it is **non-essential and dismissible**, and the same information is always also present in the durable UI (the step rail, the score) — so the timer is compliant; still, hovering/focusing it pauses the dismiss timer.

### PSYCHOLOGY & SCIENCE
- **Operant reinforcement, ethical** → reinforcement is contingent on a *real* correct action, immediate, and specific (names what they did) — which builds competence belief, not a habit loop around a hollow ping.
- **Self-efficacy (Bandura)** → "you just used it" attributes success to the learner's action (mastery experience), the strongest efficacy source.
- **Progress feedback (Hattie)** → feedback tied to the specific moment, at the moment, is what moves learning.

### IMPLEMENTATION NOTES
- `MotivatorCard` + `lib/motivator.ts getMoment` exist (5 moment types); add `correct_streak_3` and `comeback`. Each moment shown at most once per lesson via the in-memory shown-set; persist nothing except optionally `recordMotivatorMomentShown` for analytics. Voice = the Chief, plain, no exclamation-spam.

## 4.3 The login-return experience (ReturnGreeting) — every away-duration state

### THE EXPERIENCE
When a learner returns, the first line they see acknowledges how long they've been away — warmly, never with guilt — and routes them to the right re-entry (usually due reviews). The longer the absence, the more the copy reassures that nothing is lost (progress is permanent). It appears at the top of `/learn`, then auto-hides so it never clutters the working surface.

### THE EXACT COPY (every away-duration state)
- **same_day (<4h):** *(no greeting — don't interrupt a continuing session.)*
- **next_day (4–24h):** > **Back already, {firstName}? Good. Let's keep it moving.**
- **few_days (1–3 days):** > **Welcome back, {firstName}. A few days out — let's knock the rust off. Your due reviews will bring it right back.**
- **week (3–7 days):** > **Good to see you, {firstName}. About a week away — your reviews are queued to bring it all back fast.**
- **long (>7 days):** > **Welcome back, {firstName}. It's been a while — and nothing's lost. Your progress is exactly where you left it. Let's ease back in with a short review.**

### THE MOBILE / DESKTOP DESIGN
- A slim banner at the top of `/learn` (above the Continue card): the line + a small "Start with reviews" inline link when reviews are due. **Auto-hides after 8s** (or on scroll). `role="status"`. Mobile full-width under the top bar; desktop in the content column header. Motion: gentle fade-down in, fade-up out; reduced-motion = appears, still auto-hides. Stamps `last_seen_at` on view (`updateLastSeen`).

### PSYCHOLOGY & SCIENCE
- **Loss-aversion DISARMED (deliberately):** the long-away copy ("nothing's lost, exactly where you left it") *removes* the dread that keeps lapsed learners from returning — the opposite of a streak-shame pattern. This is the ethical inversion of the standard re-engagement dark pattern.
- **Implementation intentions / re-entry ramp** → routing to a short review lowers the activation energy to restart.
- **Warmth / belonging** → the Chief is glad they're back, not keeping score.

### IMPLEMENTATION NOTES
- `ReturnGreeting` exists with these five states; align copy to the above. `updateLastSeen` stamps `profiles.last_seen_at`; the bucket is computed from the delta. Fire `session_return` analytics with the bucket.

## 4.4 The study log (momentum, never a shaming streak)

### THE EXPERIENCE
A calm 30-day record of effort that celebrates *showing up* without ever punishing a gap. It shows the learner their own momentum — "you've been at this" — as quiet, durable evidence of identity ("I'm someone who studies"), not a fragile streak that one missed day shatters.

### THE EXACT COPY
- Header: **"Your last 30 days"**.
- Momentum line (computed): **"You've studied {nDays} of the last 30 days. That's real momentum — keep it rolling."** If `nDays === 0` (brand new / long gap): **"Today's a great day to start the next 30."**
- **Never** shown: any "streak," "you broke your streak," "don't lose your streak," or a countdown to losing anything.

### THE MOBILE / DESKTOP DESIGN
- A 30-cell grid (5×6 or a 30-wide strip), each cell a day, tinted by **effort intensity** (questions answered that day): level 0 = `surface-2` (no shame — just empty), level 1 (≤5 q) = `accent-soft`, level 2 (≤15 q) = `accent` at 50%, level 3 (>15 q) = `accent`. Today's cell ringed. Mobile: a horizontal scroll strip or a compact 6×5 grid under the Continue card / on the Progress surface; desktop: inline on the Progress view. Tap a cell → a tiny popover ("12 questions · 1 objective"). Reduced-motion: cells render filled instantly.

### PSYCHOLOGY & SCIENCE
- **Identity-based habit (Clear; Oyserman)** → a visible record of "days I studied" reinforces *identity* ("I am an engineer who studies"), which sustains behavior far better than a streak that ties self-worth to perfection.
- **Endowed progress** → an accumulating record is a sunk investment that motivates continuation.
- **Why not a streak:** streaks weaponize loss-aversion and collapse on a single miss (especially brutal for shift workers with irregular schedules — our exact audience). Momentum survives gaps; that is the deliberate, ethical choice.

### IMPLEMENTATION NOTES
- `StudyLog` exists with the level thresholds (0 / ≤5 / ≤15 / >15) and the no-streak rule — keep them. Data from `study_days`. Lives on the Progress view (Part 5) and a compact form may appear on `/learn`.

## 4.5 The near-mastery nudge

### THE EXPERIENCE
When an objective sits just below the pass line (mastery 55–64, "shaky"), the platform surfaces a precise, irresistible nudge: you are *this close* — one short session crosses it. It exploits the goal-gradient honestly: effort accelerates near a goal, and "one push to cross 65" is a goal the learner can taste.

### THE EXACT COPY
- On the Continue card / map node / a MotivatorCard at session start: **"{objectiveTitle} is at {mastery}% — one short session and it crosses the pass line."** Button: **"Finish it off ({minutes} min)"**.
- If several are near: **"Three objectives are one session each from the pass line. Want to clear them?"** Button: **"Clear the near-misses"**.

### THE MOBILE / DESKTOP DESIGN
- Rendered as a high-priority variant of the Continue card (Part 2.4) when the flow engine detects near-mastery objectives, or as a map-node pip (a thin "almost there" ring at 55–64). Mobile bottom-anchored action; desktop inline. The progress arc on the node visibly sits just shy of the 65 tick.

### PSYCHOLOGY & SCIENCE
- **Goal-gradient (Hull; Kivetz)** → proximity to a sub-goal (the 65 line) is the single strongest accelerator of effort; naming the small remaining distance triggers it.
- **Zeigarnik** → an objective at 62% is an unclosed loop the brain wants shut.
- **Specificity** → "one short session" + a minute estimate makes the action concrete and low-friction.

### IMPLEMENTATION NOTES
- Detect via `bands.ts` (objectives in 55–64 = "shaky" near the 65 target). Feed into `resolveNextAction` priority (a `near_mastery` consideration before generic `next_topic`) or as a Continue-card variant. `minutes` from the objective's est practice time.

## 4.6 The quantified-mastery celebration ("those marks are yours now")

### THE EXPERIENCE
The instant an objective is mastered, the win is **quantified in the currency the learner actually cares about: exam marks.** Not "+1 objective" — "**those {marks} marks are yours now.**" It converts an abstract mastery score into owned, bankable exam value, and it ties every lesson to the credential.

### THE EXACT COPY
- On the mastery pass (DONE screen + a milestone moment): > **{objectiveTitle} is yours now — that's {marks} marks you can count on come exam day.**
- If marks aren't derivable for that objective: > **{objectiveTitle} is mastered — that's solid marks banked for exam day.** *(never invent a number)*
- The running tally on the Progress/exam-map surface: **"Marks you can count on: {sumMarks} of 100."**

### THE MOBILE / DESKTOP DESIGN
- The mastered objective's map node fills emerald with a **drawn check + a single `milestonePop`** (no confetti, ~600ms); a small mark-count chip rises ("+{marks} marks"). On the exam map (Part 5), the corresponding cells turn emerald. Mobile: the chip appears near the node/score; desktop: same, plus the running "marks you can count on" total updates with a count-up. Reduced-motion: emerald state + final numbers appear instantly.

### PSYCHOLOGY & SCIENCE
- **Endowment effect + mental accounting (Thaler)** → framing progress as *owned marks* in an exam "account" makes the gain feel possessed and loss-protected ("you can count on it").
- **Concrete goal proximity** → marks toward 100 is a tangible, exam-shaped ledger, far more motivating than an abstract %.
- **Outcome relevance** → every mastery is tied to the real exam, so learning never feels academic.

### IMPLEMENTATION NOTES
- `marks` = the objective's share of the 100-mark exam from `EXAM_WEIGHTINGS` (round sensibly; if a single objective is <1 mark, aggregate at the chapter and celebrate at that grain). The running total = sum of marks over mastered objectives, displayed against 100. Fires on `mastery_passed`.

## 4.7 Progress-is-permanent messaging

### THE EXPERIENCE
A consistent, quiet promise across the product: **what you've earned stays earned.** Mastered objectives stay mastered; the decay that exists (overdue SRS) is gentle, capped, and framed as "a quick review brings it back," never "you lost it." This removes the fear that drives lapsed learners away and makes returning safe.

### THE EXACT COPY
- On the map / mastered nodes: mastered stays emerald even after a gap; if decay has nudged an objective below solid, the node shows **"Review due"** (not "lost"/"expired"), and tapping it: **"A little rusty — one review brings {objectiveTitle} right back."**
- The long-away ReturnGreeting (4.3) carries the core line: **"Nothing's lost. Your progress is exactly where you left it."**
- Never: "expired," "lost," "reset," "streak broken," or a decaying number shown dropping in real time.

### THE MOBILE / DESKTOP DESIGN
- Decay is **never animated as a drop** the learner watches; an overdue objective simply presents as "Review due" on next view. The mastery number, if shown, reflects `effectiveMastery` (decayed) but the *map state* stays "Mastered" until a review confirms — emphasizing permanence. Both canvases identical in messaging.

### PSYCHOLOGY & SCIENCE
- **Loss-aversion removed (Kahneman & Tversky, inverted)** → we deliberately do NOT exploit loss-aversion; permanence reduces the anxiety that suppresses return behavior.
- **Spacing effect framed kindly** → the (real, beneficial) need to review is framed as "bring it back," aligning the science with encouragement.

### IMPLEMENTATION NOTES
- `bands.ts effectiveMastery` already caps decay at −25. Map state derives from the *un-decayed* solid status + a "Review due" overlay when SRS is overdue, rather than dropping the node out of "Mastered." Copy per above.

## 4.8 The weekly anchor

### THE EXPERIENCE
Once a week, the learner gets a single, honest summary of momentum — in-app (a "This week" card) and by email — that anchors the habit to a weekly rhythm and shows the credential getting closer. It celebrates real movement and points at the week ahead; it never guilts a slow week.

### THE EXACT COPY
- In-app card (first `/learn` visit of a new week): header **"This week"**; body (computed): **"{objectivesMastered} objectives mastered · readiness {oldR}% → {newR}% · {reviewsDone} reviews kept sharp."** Forward line: **"{objectivesToReady} objectives and {mocksLeft} mock(s) stand between you and exam-ready."** If a quiet week: **"Quiet week — that happens. One session today gets the momentum back."**
- Email subject: **"Your week on {paperLabel}: readiness {newR}%"**; body mirrors the card + one CTA "Pick up where you left off."

### THE MOBILE / DESKTOP DESIGN
- The card is a dismissible `feature` Card at the top of `/learn` once per week (under the ReturnGreeting). Mobile full-width; desktop in the header strip. The readiness delta animates a small count-up. Email is plain, honest, one CTA (no images required).

### PSYCHOLOGY & SCIENCE
- **Temporal landmarks / weekly rhythm (Dai)** → a weekly cadence is a natural habit anchor for shift workers whose days vary.
- **Progress visibility (Amabile, "progress principle")** → seeing real weekly progress is the single biggest driver of sustained motivation on long efforts.
- **Goal-gradient** → "{N} objectives + {M} mocks to exam-ready" keeps the finish line salient.

### IMPLEMENTATION NOTES
- The weekly email cron exists (`api/cron/weekly-report`); add the in-app "This week" card (computed from `study_days` + `mastery` deltas over the ISO week; show once per week via a `last_weekly_anchor_at` profile stamp). Honest numbers only.

## 4.9 How the mechanics compose (the daily pull, ethically)

A typical returning day: ReturnGreeting (warm, routes to reviews) → Continue card (one decision, pre-made) → a lesson with MotivatorCards at the right beats → a near-mastery nudge or a quantified-mastery celebration when earned → the map node turns emerald, the readiness number ticks, marks bank toward 100 → the DONE screen opens the next loop. Weekly, the anchor zooms out and shows the credential closing in. Every reward traces to a real gain; every gap is forgiven; the only thing being reinforced is the most effective path to a life-changing ticket. **That is the dependency worth building, and the spec builds no other.**

# PART 5 — THE PROGRESS VISUALIZATION SYSTEM

> Five instruments that let an engineer *see* where they stand against the real exam: the **Exam Map** (the 100-mark exam filling green), the **Readiness Ring** (the pass-probability prediction), the **Mastery Grid** (every objective at a glance), the **Readiness Trajectory** (the climb over time), and the **"Where I Lost Marks" report** (the post-mock autopsy that routes straight to the fix). These live on the **Progress** surface (`/dashboard`, reached from the nav's More/avatar — the secondary view; `/learn` stays the daily home per Part 2) and key pieces (the ring) also appear on `/learn`. All color states obey the ledger: emerald = marks you can count on, indigo-bright = shaky, amber = weak/at-risk, grey = untested.

> **Fixes folded in here (from `ALIGNMENT_SPEC`):** `/dashboard` currently dilutes mastery by averaging over section-parent rows and uses a *different, looser* "ready" definition than `/learn`. **This spec mandates one readiness definition everywhere** — the exam-ready gate of 0.8 (every objective ≥65 AND ≥2 timed mocks ≥70%) computed by `computeReadiness`/`getLearningOverview`; the Progress surface consumes that, filters to objectives (`parent_topic_id not null`), and weights by exam weight. No surface may show a second, divergent readiness number.

## 5.1 The Exam Map — the 100-mark exam filling with green (the headline instrument)

### THE EXPERIENCE
The single most motivating picture in the product: a representation of *the actual exam they will sit* — 100 marks, weighted exactly as SOPEEC weights them — that **fills with green as their mastery grows.** It answers the question that actually matters: "if I sat the exam today, how much of it could I answer?" Every mastered objective turns its marks emerald; weak areas glow amber; untested marks sit grey. Watching it go green is the dopamine of real readiness — and it makes the abstract ("62% ready") concrete ("62 of these 100 marks are mine"). Tapping any region drills straight into the objective behind those marks.

### THE EXACT COPY
- Title: **"Your exam, mark by mark"**. Subtitle: **"This is the {paperLabel} exam, weighted the way SOPEEC weights it. Green is marks you can count on today."**
- The headline number (over/beside the map): **"{greenMarks} of 100 marks"** + **"{readiness}% ready"**.
- Legend: **Solid — you've got these** (emerald) · **Shaky — nearly there** (indigo) · **Weak — needs work** (amber) · **Not yet tested** (grey).
- Region tap (a sheet/popover): **"{objectiveTitle} — {marks} marks"**; state line (one of): **"Solid. These marks are yours."** / **"Shaky at {mastery}% — one session crosses the line."** / **"Weak at {mastery}% — worth {marks} marks; let's fix it."** / **"Not tested yet — start the lesson."** Button: **"Open {objectiveTitle} →"** (or "Review" / "Drill").
- Honest caption (always present): **"This is our best prediction from your practice — not a guarantee. Two timed mocks confirm it."**

### THE MOBILE DESIGN (375px) — the explicit solution
- A **10×10 grid = 100 cells = 100 marks**, centered, edge-to-edge within the 20px gutters. Usable width ≈335px → cells ≈ **31px** with 2px gaps (10 cells × 31 + 9 × 2 ≈ 328px). Each cell is one exam mark.
- **Objectives own contiguous blocks of cells** sized to their exam weight (e.g., a 6-mark objective = 6 adjacent cells), with a subtle 1px darker border around each objective's block so the eye reads "regions," not 100 random dots. Within a block, all cells share the objective's state color. A thermodynamics-heavy paper (54% of 3A1) shows one large region — honest about where the marks are.
- **Color by the owning objective's band:** solid ≥80 emerald, shaky 65–79 indigo-bright, weak <65 amber, untested grey. The grid is the weighted picture of readiness.
- **Tap target rule:** the *block* (objective) is the tap target (always ≥44px even if a 1-mark objective is one 31px cell — pad the hit area), opening a **BottomSheet** with the region copy + the drill button. A 1px "you are here / next" indigo ring marks the objective the flow engine recommends.
- **Above the grid:** the headline "{greenMarks} of 100 marks · {readiness}% ready" (mono, large) and the honest caption beneath. **Below:** the legend as a 4-chip row (wraps to 2×2 on the narrowest screens) and a "Drill your weakest marks" button (bottom-anchored) that routes to the highest-weight amber objective.
- **Fill animation:** when mastery gains flip an objective to solid (e.g., returning to the map after a mastery pass), that block's cells **flip to emerald in a quick left-to-right ripple** (`checkDraw`-style stagger, ~0.3s) and the headline mark-count **counts up**. Reduced-motion: cells are already emerald on load, number shows final.
- **Pinch/zoom not required** — 31px blocks are tappable; but the map supports a long-press to enlarge a region into the sheet for the densest papers.

### THE DESKTOP DESIGN (1280px+)
- The 10×10 grid larger (cells ~44–52px) on the left ~60%, with **objective labels on hover** (tooltip: title · marks · state · mastery%) and the recommended-next block ringed. On the right ~40%: a ranked **"Marks at risk"** panel — the amber/grey objectives sorted by marks-at-stake (highest weight first), each a row with marks, state, and a "Drill" button — so a desktop user triages by impact. The headline ("{green} of 100 · {readiness}% ready") + the honest caption sit above.
- Hover a grid block → its panel row highlights, and vice versa (linked highlighting). Click → the objective.
- The fill ripple plays on the larger grid identically; the "marks at risk" list re-sorts with a gentle reorder when state changes.

### THE BREAKPOINT (768px)
Grid centered at ~38px cells; the "marks at risk" panel drops **below** the grid (full-width list) rather than beside it. Tap (not hover) opens the region sheet; the panel rows are tappable.

### PSYCHOLOGY & SCIENCE
- **Goal-gradient + concrete proximity** → "{green} of 100 marks" is the most tangible possible progress metric for an exam; watching marks bank toward 100 accelerates effort.
- **Endowment / mental accounting** → green marks are *owned* ("yours," "you can count on"); the grid is the exam "account."
- **Von Restorff** → amber regions stand out against emerald/grey, directing attention to the highest-leverage fixes.
- **Picture superiority effect** → a weighted picture of the exam is remembered and felt far more than a percentage.
- **Honesty (the moat)** → the "prediction, not a guarantee; two mocks confirm" caption is permanent; it makes the green *trustworthy*, which is what makes it motivating.

### IMPLEMENTATION NOTES
- New `ExamMap` component. Data: objectives with `band`/`mastery` + each objective's exam-mark weight from `EXAM_WEIGHTINGS` (normalize the paper's objective weights to sum to 100 marks; allocate integer cells by largest-remainder so they total exactly 100). Cell color from band. Block layout: pack objective blocks into the 10×10 in `sortOrder` (Unit→Chapter→Objective) so regions are contiguous and stable. Region → `/learn/[objectiveId]` (or `/review`/`/practice?topic=`). `greenMarks` = sum of marks over solid objectives = the Area 4.6 "marks you can count on." Reduced-motion per 0.5. This is the surface the "marks are yours" celebration (4.6) animates into.

## 5.2 The Readiness Ring — the pass-probability prediction

### THE EXPERIENCE
The signature instrument (Part 0.6 / first-login). On the Progress surface it's the headline gauge; on `/learn` it's the compact ringside number. It shows the **single honest readiness prediction** (0–100, weighted, with the 65 summit tick), updates with a satisfying sweep when it moves, and is always labeled as a prediction.

### THE EXACT COPY
- Center: the number (mono). Label: **"Readiness"**. Caption (one of): below 65 → **"{65−r} points to the pass line."**; 65–exam-ready-gate-not-met → **"Above the pass line — now prove it with two timed mocks."**; exam-ready → **"Exam-ready. You've cleared the bar."**. Permanent sub: **"Our prediction from your practice — not a promise."**

### THE MOBILE / DESKTOP DESIGN
- Mobile: 180px ring, centered, on the Progress surface header. Desktop: 220px, top-left of the Progress grid. Sweep + count-up on change (`gaugeSpring` + `useCountUp`). Summit tick at 65; arc color by zone. Reduced-motion: final state instant.

### PSYCHOLOGY & SCIENCE
- **Goal-gradient** (the pass-probability framing accelerates near 65) · **processing fluency** (one number, instrument-clear) · **honesty** (the "prediction not promise" line guards the moat).

### IMPLEMENTATION NOTES
- `ReadinessRing`/`GaugeDial` with `summitValue=65`. Value from `computeReadiness().score` (the ONE definition). Recompute on relevant changes; animate the delta.

## 5.3 The Mastery Grid — every objective at a glance

### THE EXPERIENCE
The "study view" complement to the exam map: **one uniform cell per objective** (not weighted by marks), grouped by Unit › Chapter, colored by band — so the learner sees, structurally, where they're strong and weak across the whole paper, independent of exam weighting. It's how they decide "what to shore up" by *coverage*, where the exam map decides by *marks-at-stake*.

### THE EXACT COPY
- Title: **"Every objective, where you stand"**. Legend identical to the exam map. Cell tap: same region copy → drill links. Counts header: **"{solid} solid · {shaky} shaky · {weak} weak · {untested} not started"** (of {total}).

### THE MOBILE / DESKTOP DESIGN
- Mobile: objectives as a wrapped grid of ~40px rounded cells under sticky Unit/Chapter labels (vertical scroll); tap → sheet. Desktop: a denser grid with hover tooltips, grouped in Unit/Chapter blocks. Both color by band; the recommended-next cell ringed indigo.
- Breakpoint 768: grid with medium cells, labels inline.

### PSYCHOLOGY & SCIENCE
- **Structure/coverage view (self-regulated learning)** → supports metacognitive planning ("I've barely touched Unit 3") distinct from the marks-triage of the exam map. · **Closure** → Unit/Chapter grouping makes "finishing a chapter" a satisfying sub-goal.

### IMPLEMENTATION NOTES
- `MasteryGrid` reads the objective set + bands (filtered to `parent_topic_id not null` — the dashboard dilution fix). Cells uniform; grouping by Unit/Chapter (graceful to Chapter if no Units). Reuses the region sheet from the exam map.

## 5.4 The Readiness Trajectory — the climb over time

### THE EXPERIENCE
A simple line that shows readiness rising over the weeks — proof the work is working. Seeing the climb (and the exam-date marker ahead) turns daily effort into a visible arc toward the ticket, and pacing into something concrete.

### THE EXACT COPY
- Title: **"Your climb"**. Y-axis 0–100 with the 65 pass line drawn; X-axis = dates. The exam date (if set) is a vertical marker: **"Exam · {date}"**. A projection dotted line from today to the exam date with a one-liner: **"At your current pace you cross the pass line around {projectedDate}."** (only when a credible projection exists; otherwise omit — never fake a projection). Empty: **"Your climb starts charting after your first few sessions."**

### THE MOBILE / DESKTOP DESIGN
- Mobile: a compact, touch-friendly sparkline-to-chart (full width, ~160px tall), the 65 line dashed, the exam marker labeled; tap a point → that week's summary. Desktop: a larger chart with hover tooltips per point and the projection. Both draw the line on load (path-draw ease); reduced-motion shows the final line.
- Breakpoint 768: medium chart, tap interactions.

### PSYCHOLOGY & SCIENCE
- **Progress principle (Amabile)** → a visible upward trajectory is the strongest sustained-motivation signal on long efforts. · **Goal-gradient + deadline salience** → the exam marker + projection focus pacing. · **Honesty** → the projection only appears when real; "not a promise" tone.

### IMPLEMENTATION NOTES
- `ReadinessTrajectory` from periodic readiness snapshots (add a lightweight `readiness_snapshots` write on meaningful changes, or recompute from `attempts`/`exam_attempts` history bucketed by week). Projection = simple linear fit of recent slope to the 65 line; suppress if slope ≤0 or data is too sparse. Exam date from `profiles.exam_date`. `daysUntilExam` must use local-date math (fix the UTC/local off-by-one noted in `ALIGNMENT_SPEC`).

## 5.5 The "Where I Lost Marks" report — the post-mock autopsy

### THE EXPERIENCE
After a timed mock (or the exam simulator), the learner gets the most useful screen in test prep: not just a score, but *exactly where the marks went* — by objective, with the misconception behind each miss, the time they spent, and a one-tap path to fix each gap. It turns a mock from a verdict into a study plan. It is the bridge from Part 8 (the exam sim) into the next study loop.

### THE EXACT COPY
- Header: **"{score}% — {pass/notYet}"**. Pass (≥65): **"That's a pass. Do it twice and you're exam-ready."** Not yet: **"{score}% — not yet. Here's exactly where the marks went, and how to get them back."**
- Section: **"Where you lost marks"** — per weak objective: **"{objectiveTitle}: {lost}/{available} marks — {oneLineWhy}."** Button per row: **"Fix it ({minutes} min)"**.
- Section: **"Where you're solid"** — the objectives they nailed: **"{objectiveTitle}: {earned}/{available} ✓"** (reinforcement — name the wins).
- Section: **"Time"** — **"You used {usedTime} of 3:00. {flag if a section ran long}: you spent {n} min on {chapter} — worth watching on exam day."**
- Forward CTA (mandatory, per 2.5): **"Turn this into your next session"** → builds an adaptive session from the misses (Part 6). Plus **"Back to your exam map"** (the green that just changed).

### THE MOBILE DESIGN (375px)
- A vertical report: the score header (with a pass/not-yet chip), then **"Where you lost marks"** as a list of objective rows (objective · marks lost/available · the why · a "Fix it" button, full-width tappable), sorted by marks lost (biggest leak first). Then a collapsible **"Where you're solid"** (collapsed by default — don't bury the action items). Then the time strip (a simple per-section bar). The forward CTA is bottom-anchored. Answer review (each question, the chosen vs correct, the elaborated feedback from Part 3.3) is reachable via **"Review every question →"**.
- The exam map (5.1) reappears at the top in miniature showing the *delta* this mock produced (cells that turned amber/green) — closing the loop visually.

### THE DESKTOP DESIGN (1280px+)
- Two columns: left = the marks breakdown (lost + solid + the linked exam-map delta), right = the time analysis (a per-objective/section time chart, flagging slow sections) + the forward CTAs. Answer review opens inline/modal. Linked highlighting between the breakdown and the mini exam map.
- Breakpoint 768: single column, time analysis below the marks breakdown.

### PSYCHOLOGY & SCIENCE
- **Elaborated, actionable feedback (Hattie & Timperley)** → "where the marks went + how to get them back" is the highest-leverage feedback form; a bare score teaches nothing.
- **Error analysis / generative correction** → naming the misconception per miss (Part 9's authored distractor rationales) converts errors into targeted learning.
- **Goal-gradient + closure** → "do it twice and you're exam-ready" names the remaining gate; the forward CTA opens the next loop.
- **Self-efficacy** → "where you're solid" reinforces real strengths so a hard mock doesn't crush motivation.

### IMPLEMENTATION NOTES
- Renders from the exam grade result (`gradeExam` → per-topic breakdown already exists). Extend the result with per-objective marks lost/available (from the served question→objective map + weights) and the time-per-section (from per-question timestamps if captured, else total time + per-section counts). "Fix it" → an adaptive session (Part 6) seeded with the missed objectives/concepts. The mini exam-map delta diff's pre/post mastery. **Mock + chapter exams currently feed mastery; ensure the standalone `/exam` sim also feeds per-objective mastery (or is clearly labeled rehearsal-only)** — decide per `ALIGNMENT_SPEC`; this spec recommends the exam sim **does** feed mastery + SRS so the report's "fix it" reflects in the map.

# PART 6 — THE ADAPTIVE ENGINE (the intelligence)

> What makes the platform feel like it *knows you* — it watches not just whether you're right, but *how you're wrong*, *how sure you were*, and *what underneath is shaky* — and it acts on it. Five capabilities: mistake-pattern analysis, confidence calibration, prerequisite-gap detection, the struggle-session auto-intervention, and the adaptive session builder. The learner never sees "an algorithm"; they feel a sharp instructor who noticed the real problem.
>
> **What exists vs net-new (be honest with the implementer):** the shipped engine adapts at **topic + difficulty grain** — `select.ts` picks the nearest-difficulty unseen question to the learner's per-topic mastery (ZPD), `mastery.ts` runs a difficulty-weighted EMA, SM-2 schedules reviews. **Net-new for this Part (flag in Closing):** reading `conceptTag` for sub-objective targeting, a per-concept miss store, consuming `learner_models.error_patterns`, capturing confidence, and an authored prerequisite graph. The spec specifies the full engine; the implementer builds the net-new pieces on top of the solid topic-grain base, and each capability **degrades gracefully** to topic-grain when its data isn't present yet.

## 6.1 Mistake-pattern analysis — *how* you're wrong, not just *that* you're wrong

### THE EXPERIENCE
The engine classifies every miss into a known category and watches for *patterns across misses* — so instead of treating each wrong answer in isolation, it tells the learner the **root cause**: "you keep mixing up gauge and absolute pressure," "you've got the method but you're dropping units," "you're rushing." Naming the pattern is the intervention's first half; routing to the specific fix is the second.

### THE CATEGORIES & THE INTERVENTION FOR EACH (the exact logic)
1. **Conceptual misconception** — repeatedly picks the distractor mapped to a specific wrong mental model (same misconception tag across questions). → *Intervention:* a **refutation mini-lesson** that names and corrects that exact misconception (Part 3.5 style), then a targeted re-check from a different angle.
2. **Procedural slip** — right method, wrong arithmetic/units/sig-figs (the chosen answer is a near-miss of the correct value, or a units variant). → *Intervention:* a **worked-example refresher** + a units/sig-fig checklist; re-attempt a similar item.
3. **Careless/rushing** — answers very fast (well below their own median time) and wrong, but gets comparable items right when slower. → *Intervention:* a **slow-down nudge** ("you've got this — you're just moving fast; read the last line again") + an immediate re-attempt; no re-teach (they know it).
4. **Knowledge gap** — wrong with no partial-knowledge signal, on an objective not yet taught/low mastery. → *Intervention:* route to the **lesson** (it's a learn problem, not a practice problem).
5. **Prerequisite gap** — fails objective X, and the misses trace to concepts from an unmastered prerequisite Y. → *Intervention:* prerequisite detection (6.3).
6. **Exam-technique trap** — falls for classic traps (the "absolute"-worded option, the longest option, the plausible-middle number). → *Intervention:* a one-line **exam-technique tip** naming the trap ("examiners love the option with 'always' in it — it's almost never right").

### THE EXACT COPY (pattern callouts — shown when a pattern is detected, not on every miss)
- Conceptual: **"Spotted a pattern: that's the third time gauge vs absolute pressure tripped you. Let's kill the root cause — 4 minutes."** Button: **"Fix the root cause"**.
- Procedural: **"Your method's right — you're losing it in the arithmetic and units. Let's tighten that."**
- Rushing: **"You knew that one — you just moved too fast. Slow the last read."**
- Trap: **"That's an exam trap: the option that says 'always.' Examiners lean on it. Here's the tell."**

### THE MOBILE / DESKTOP DESIGN
- A miss shows the normal elaborated feedback (Part 3.3). When the engine detects a *pattern* (≥2–3 related misses), it adds a **pattern Callout** (amber, calm) beneath the feedback with the root-cause line + the "Fix the root cause" button. On the Progress surface, a **"Patterns to fix"** card lists active patterns ranked by marks-at-risk, each with a one-tap fix. Mobile: the Callout inline + bottom-anchored fix button; the patterns card on the Progress view. Desktop: same, with the patterns card in the right rail.
- Patterns are *quiet* until confident (≥2–3 instances) so the engine never cries wolf on a single slip.

### PSYCHOLOGY & SCIENCE
- **Error analysis / metacognition** → naming the *type* of error teaches the learner to self-monitor, the hallmark of expert learners.
- **Root-cause over symptom** → fixing the misconception generalizes across all questions that exploit it (high leverage), versus re-explaining one question.
- **Attribution** → "your method's right" (procedural/rushing) protects efficacy by attributing the miss to a fixable surface cause, not ability.

### IMPLEMENTATION NOTES
- Classifier inputs: the chosen distractor's misconception tag (authored — Part 9), time-to-answer vs the learner's rolling median, the `conceptTag`, proximity of the chosen numeric answer to correct (procedural), and history on the same misconception tag. Persist patterns to `learner_models.error_patterns` (the column exists, currently unread) as `{misconceptionTag, count, lastSeen, objectiveIds}`. Surface when `count ≥ 2–3`. **Net-new:** the per-misconception store + the classifier; degrade to "no patterns yet" cleanly. Requires authored per-distractor misconception tags (Part 9 flag).

## 6.2 Confidence calibration — catching the confident-and-wrong

### THE EXPERIENCE
On high-stakes questions (mastery checks and mocks), the learner taps how sure they are *before* seeing the answer. The payoff is the most valuable signal in test prep: **confident-and-wrong** — the misconception they don't know they have, the kind that quietly costs marks on exam day. The feedback names it ("you were certain, and it was the trap"), and the readiness model treats a confident error on a heavy objective as a real risk, not a fluke. It also coaches calibration itself — knowing what you don't know.

### THE PRE-ANSWER UI & SCORING (exact logic)
- Before "Check answer" on a mastery/mock question, a slim 3-segment control: **Guessing · Fairly sure · Certain** (optional — the learner can just answer; if skipped, treated as "Fairly sure"). It adds one tap, only on high-stakes items, so it never burdens routine practice.
- Scoring combines correctness × confidence into four states: **Certain+Right** (solid signal), **Unsure+Right** (shaky — counts toward mastery but flagged for reinforcement; doesn't fast-track to solid), **Unsure+Wrong** (a known gap — normal fix), **Certain+Wrong** (a *dangerous misconception* — top-priority fix, and the readiness model weights it as a real exam risk on that objective).
- Effect on readiness: Certain+Wrong on a high-weight objective dings the objective's effective readiness more than an unsure miss (it signals a confidently-held wrong model that will fire on the real exam). Unsure+Right does not count as "solid" until confidence and correctness align.

### THE EXACT COPY
- Control labels: **"How sure?"** → **Guessing · Fairly sure · Certain**.
- Certain+Wrong feedback (the headline use): **"You were certain — and it was the trap. Those are the ones that cost marks. Here's exactly why {chosen} is wrong:"** then the elaborated correction; flagged for the patterns list.
- Unsure+Right: **"Right — but you weren't sure. Let's lock it in so you're certain on exam day."** (queues an extra reinforcement of that concept).
- Calibration coaching (occasionally, on the Progress view): **"Your instincts are well-calibrated — when you're certain, you're right {x}% of the time."** or **"Watch the 'certain' ones — you're right {x}% there; certainty is hiding a couple of misconceptions."**

### THE MOBILE / DESKTOP DESIGN
- Mobile: the 3-segment control sits directly above the bottom-anchored "Check answer," each segment ≥44px; selecting one enables/ను keeps Check available. Desktop: inline above the Check button in the card. Reduced-motion: no animation; instant selection wash. The control only appears on mastery/mock questions (a `confidencePrompt` flag), never routine practice.

### PSYCHOLOGY & SCIENCE
- **Confidence-weighted learning / calibration (Hunt; metacognition)** → confident errors are the most resistant and most exam-costly; surfacing them is uniquely high-value.
- **Hypercorrection effect (Butterfield & Metcalfe)** → errors made with high confidence, once corrected, are *more* likely to be remembered — so we lean into the certain-wrong moment as a teaching peak.
- **Calibration training** → showing the learner their own certainty-accuracy gap builds the metacognitive skill that protects them under exam pressure.

### IMPLEMENTATION NOTES
- **Net-new:** capture `confidence` on the answer payload (mastery/mock only); store on the attempt; feed the patterns store + a readiness weighting term (Certain+Wrong increases the objective's risk). UI = a 3-segment control component gated by a `confidencePrompt` prop. Degrade: if confidence is absent, everything works at correctness-only grain. Keep it optional to avoid friction; never on routine practice.

## 6.3 Prerequisite-gap detection — fixing the thing underneath

### THE EXPERIENCE
Sometimes an objective won't click because the thing *under* it is shaky. The engine knows the prerequisite map: when a learner keeps failing X and the misses trace to concepts from an unmastered prerequisite Y, it stops drilling X and says, plainly, "the real problem is Y — let's fix that first." Ten minutes on Y, and X clicks. This is what a great tutor does and an algorithm usually can't.

### THE TRIGGER & THE GRAPH (exact logic)
- A **prerequisite graph**: authored directed edges between objectives (Y is a prerequisite of X) — net-new authored data.
- Trigger: the learner is below the pass line on X **and** (a) is also below mastery on a prerequisite Y, **and** (b) ≥2 of their recent X-misses carry concept tags that belong to Y. Then fire the intervention before more X-drilling.

### THE EXACT COPY
> **The trouble with {X} usually isn't {X} — it's {Y} underneath it.**
> You're slipping on {Y-concept}, and that's what's making {X} feel hard. Ten minutes on {Y} and this clicks.
>
> *(buttons)* **Shore up {Y} first →** · **No, keep going on {X}** *(the learner always has agency)*

After Y is shored up: **"Now back to {X} — you've got the foundation for it."**

### THE MOBILE / DESKTOP DESIGN
- A `Callout` (info/indigo) interrupting the X struggle (after a failed mastery check or a pattern of X-misses), with the two buttons. Mobile bottom-anchored primary; desktop inline. On the map, a faint connector can show Y→X when this fires ("foundation for {X}"). Reduced-motion: static.

### PSYCHOLOGY & SCIENCE
- **Knowledge-space / prerequisite theory (Doignon & Falmagne)** → competence has structure; teaching to the frontier (the unmet prerequisite) is far more efficient than re-drilling the dependent skill.
- **Cognitive load** → an unmet prerequisite means X overloads working memory; fixing Y removes the overload so X becomes learnable.
- **Agency** → offering "keep going on {X}" preserves autonomy (self-determination theory); the engine advises, never dictates.

### IMPLEMENTATION NOTES
- **Net-new authored data:** a prerequisite edge set between objectives (a `prerequisites` table or an objective field). The trigger uses the per-concept miss store (6.1) + per-objective mastery. Routing: Y's lesson, then return to X. If no prerequisite graph exists yet, this capability is dormant (degrade) — flag the authoring need in Closing. Founder/SME authors the edges (domain knowledge).

## 6.4 The struggle-session auto-intervention — never grind in failure

### THE EXPERIENCE
When a learner is clearly stuck — repeated misses, a mastery check failed twice, the same concept missed three ways — the platform does what a good instructor does: it *stops the grind*, says "let's try this differently," re-teaches from a fresh angle, offers the Chief, and (if needed) gives permission to step away without shame. It protects the learner from the demoralizing spiral that makes people quit.

### THE TRIGGER & ESCALATION LADDER (exact logic)
1. **Detect:** ≥3 misses in a row in a session, OR a mastery check failed twice, OR ≥3 misses on the same concept tag. 
2. **Step 1 — reframe + re-teach:** interrupt with "let's try this differently" and deliver a **mini-lesson** that re-teaches the specific concept from a *different angle* (a fresh worked example, a plant-floor analogy) — not the same beat repeated. Then a gentler, scaffolded re-attempt.
3. **Step 2 — escalate to the Chief:** if they're still stuck, surface **Ask the Chief pre-loaded** with the exact concept + their specific wrong answers, so the tutor starts already knowing the problem ("Looks like {concept} is fighting you — here's where I'd start…").
4. **Step 3 — permission to pause:** if struggle persists, offer a graceful exit: a short *related* review to end on a win, or "come back to this after a break — even chiefs took a few runs at this one." Never trap them on the failing item.

### THE EXACT COPY
- Step 1: > **Let's try this a different way.** {concept} trips up a lot of people the way it's usually taught. Here's how it actually works on the floor: *(fresh worked example)*. Now try this one. *(button)* **Try again →**
- Step 2: > **Still fighting you? Let's get the Chief on it.** *(button)* **Ask the Chief about {concept}** *(opens pre-loaded)*.
- Step 3: > **This one's genuinely tough — even chiefs took a few runs at it. Let's end on a win and come back fresh.** *(buttons)* **Do a quick review** · **Come back to {X} later**.

### THE MOBILE / DESKTOP DESIGN
- The intervention replaces the next question with a calm full-beat mini-lesson (same reading layout as Part 3.2), then the re-attempt. The Chief escalation opens the TutorSheet (mobile) / the tutor panel (desktop) pre-seeded with `{concept, recentWrongAnswers, lessonContext}`. The "come back later" option re-queues X (keeps it in the path, drops it from the immediate session). Reduced-motion: transitions are opacity-only. Mobile bottom-anchored actions throughout.

### PSYCHOLOGY & SCIENCE
- **Frustration regulation / affect** → catching the struggle before demoralization is what keeps the learner enrolled; grinding a failing item is the #1 quit trigger.
- **Re-representation (Chi)** → a *different* explanation, not a louder repeat, is what breaks a stuck misconception.
- **Self-efficacy + normalization** → "even chiefs took a few runs" normalizes difficulty (it's the task, not you), protecting the will to return.
- **Zone of proximal development** → escalating support (re-teach → tutor) keeps the learner in the ZPD instead of stranded above it.

### IMPLEMENTATION NOTES
- Trigger from the in-session miss stream (consecutive misses, mastery re-fail, per-concept miss count). The mini-lesson uses an alternate authored explanation for the concept where available (Part 9 — flag: not every concept has a second angle authored; degrade to the existing re-teach beat + a worked example). The Chief pre-load passes `{topicId, concept, recentWrongOptions, lessonBody}` into the tutor context (extend `TutorTurnContext` — the in-lesson miss context is currently NOT passed; this is a flagged improvement). Fire `tutor_message_sent` on escalation.

## 6.5 The adaptive session builder — "build me the right 30 minutes"

### THE EXPERIENCE
The learner taps once and gets a concrete, time-boxed, *personalized* session — the exact sequence that moves their readiness most right now: due reviews first (so nothing fades), then the highest-marks-at-risk drills, a re-teach where a pattern demands it, and a short mock section when the exam is near. No deciding, no guessing — the engine assembles the optimal next 20–40 minutes and they just start. This powers the Continue card (2.4), the "Fix it" from the exam report (5.5), and the near-mastery nudge (4.5).

### THE EXACT COPY
- Entry (Continue card default or a "Build my session" control): **"Here's your best {minutes} minutes right now:"** then the plan as 3–4 named steps: **"1. Clear {n} due reviews (5 min) · 2. Drill {weakObjective} — worth {marks} marks (12 min) · 3. Fix the gauge-vs-absolute pattern (4 min) · 4. A 10-question mock slice on {chapter)."** Button: **"Start the session →"**. A subtle: **"Built from what moves your readiness most. Swap anything you like."** (tapping a step lets them remove/replace it — agency).
- On completion: **"Session done. Readiness {old}% → {new}%. {oneLineNext}."** (peak-end + next loop).

### THE MOBILE / DESKTOP DESIGN
- Mobile: the plan as a vertical checklist of steps (each with its minute estimate + marks), a bottom-anchored "Start the session," and a quiet "edit" affordance per step (swap/remove → opens a small sheet). As the learner completes steps, they check off with a satisfying emerald tick and the session progresses automatically into the next step (no returning to a menu between steps — it flows). Desktop: the plan in a card with the steps inline; "Start" inline; editing via hover affordances. Both: a slim session-progress bar across the top during the session.
- Breakpoint 768: vertical checklist, inline start.

### PSYCHOLOGY & SCIENCE
- **Decision-paralysis removal (Hick's) + planning fallacy correction** → the engine plans the optimal session so the learner doesn't mis-plan (people over-study what they like, under-study what's weak).
- **Implementation intentions (Gollwitzer)** → a concrete, time-boxed sequence dramatically raises follow-through vs a vague "study."
- **Flow** → ordering by ZPD + interleaving keeps challenge matched to skill across the whole session.
- **Autonomy (SDT)** → "swap anything you like" preserves agency, which sustains motivation, while defaulting to the optimal.

### IMPLEMENTATION NOTES
- Builds on `coach.planTodaySession` (reviews → weakest-weighted → mock-when-exam-near → continue, 40-min budget) — extend it to also inject a pattern-fix step (6.1) and a near-mastery step (4.5), and to be marks-aware (order weak objectives by exam marks-at-risk, not just lowest mastery). The session runs as a guided sequence (a thin wrapper that chains the existing review/practice/lesson/mock runners with a shared progress bar). Editing = remove/replace a step before start. Feeds and is fed by the exam report's "turn this into your next session." Fire `practice_answered`/`review_completed`/`mastery_passed` per step as normal.

# PART 7 — THE LEARNING MODES

> One objective, several ways to engage it; one paper, several ways to practice it. The modes are: **Guided Interactive** (the refined default — Part 3), **Long-form Reader**, **Flashcards**, and **Exam Simulation** (Part 8). Plus the **Practice Exam Subscription** — a distinct $149/mo product centered on a single paper. A learner picks the mode that fits the moment (deep learning vs review vs break-room retrieval vs exam rehearsal); the platform makes switching frictionless and the right default obvious.
>
> **Exists vs net-new:** Guided + Exam Sim + SRS Review exist. **Reader mode and Flashcard mode are net-new** (flag in Closing). The Practice tier exists in code as a whole-bank `practice` subscription; **this Part refines it to single-paper-centered with a $49 paper-switch** — a UX + entitlement refinement to flag for Sonnet.

## 7.0 The mode system + the switcher

### THE EXPERIENCE
On any objective, a small, unobtrusive **mode switcher** lets the learner choose how to engage: **Learn** (guided), **Read** (long-form), **Cards** (flashcards). The default is always Guided for a not-yet-mastered objective (it teaches); Read and Cards are framed as *review/reinforcement* tools, not replacements for the guided learning the science (and the readiness gate) depend on. At the paper level, **Exam** (simulate) and **Practice** (the adaptive engine) are the higher-altitude modes. The switcher never hides the recommended default.

### THE EXACT COPY
- Switcher labels: **Learn · Read · Cards** (objective level); **Practice · Exam** (paper level).
- When a learner picks Read/Cards on an *unmastered* objective: a one-line honest nudge (not a block): **"Reading helps — but you learn it by doing. Want the guided lesson instead?"** with **"Stay in Read"** / **"Switch to Learn"**.

### THE MOBILE / DESKTOP DESIGN
- Mobile: a 3-segment control at the top of an objective screen (under the breadcrumb), thumb-reachable; switching cross-fades the content (`chunkTransition`). Desktop: the same control top-right of the lesson column, or in the left rail under the step list. The recommended mode carries a subtle indigo dot. Reduced-motion: instant swap.

### PSYCHOLOGY & SCIENCE
- **Self-regulated learning / autonomy** → letting the learner choose the mode that fits their moment increases engagement, while the default protects the testing-effect-based path. **Expertise-reversal** → once mastered, Read/Cards (lower-guidance) become the *better* tools, so the switcher's value grows with competence.

### IMPLEMENTATION NOTES
- A `mode` segment on the objective route; default resolves to `learn` unless the objective is solid (then Read/Cards are equally surfaced). The nudge fires only when picking Read/Cards on a `< solid` objective. Persist the learner's last-used mode per objective for return.

## 7.1 Guided Interactive (the default) — see Part 3

The complete guided lesson is specified in Part 3 (ORIENT → teach+check → faded practice → mastery gate → done). **When to choose it:** any objective not yet mastered; the only mode that *teaches* and the only one whose mastery counts toward the readiness gate at full weight. **How to enter:** the default from the Continue card, the map, and the mode switcher.

## 7.2 Long-form Reader — the whole lesson as a clean read

### THE EXPERIENCE
The entire objective's content as one beautifully-set, scannable reading view — for the learner who wants to read it through before doing the checks, skim before an exam, or review a mastered objective fast. It keeps the worked examples and KaTeX, drops the beat-by-beat gating, and **ends with a retrieval prompt** so reading never fully replaces the testing effect.

### THE EXACT COPY
- Header: **"{title} · {minutes}-min read"** + a "Reading view" label.
- End-of-read CTA (always): **"Reading's the easy part — prove you've got it."** Button: **"Quick mastery check →"**. For a mastered objective: **"Refresh done. Add it to today's reviews?"**

### THE MOBILE / DESKTOP DESIGN
- Mobile: a single scroll of the full lesson body — serif headings, 16px/1.6 body, worked-example blocks bordered, **KaTeX display in `overflow-x:auto` with the right-edge fade** (Part 0.9), generous measure. A slim reading-progress bar on top; a sticky bottom "Quick mastery check →" after ~80% scroll. Swipe-back exits.
- Desktop: centered at ~680px measure with a left mini-TOC of the lesson's headings (jump links); the end CTA inline; hover on TOC items.
- Breakpoint 768: single column; the TOC collapses to a top "jump to" dropdown.

### PSYCHOLOGY & SCIENCE
- **Self-paced reading / global coherence** → some learners build the big picture by reading whole then testing; the mode serves them without abandoning retrieval. **Testing-effect guardrail** → the mandatory end-of-read check converts reading into retrieval, defeating the re-reading illusion of fluency.

### IMPLEMENTATION NOTES
- **Net-new** but cheap: renders the same lesson `body` (react-markdown + KaTeX) as the public lesson route, in the authed shell, with the end CTA wired to the mastery check. **Consolidate to one markdown/KaTeX renderer** across the public view, the reader, and the guided beats (two drifting reimplementations exist today). Fire `lesson_started` with `mode:read`.

## 7.3 Flashcards — retrieval in the palm, between shifts

### THE EXPERIENCE
The break-room mode: quick, tactile, single-handed retrieval. Each card is a prompt (front) and the answer + a one-line why (back); the learner thinks, flips, and rates recall, feeding SM-2 so cards resurface at near-forgetting. Decks scope to an objective, a chapter, or "due across the paper." It turns five spare minutes into real spaced practice — the most phone-native mode in the product.

### THE EXACT COPY
- Deck picker: **"Cards: {objectiveTitle}"** / **"Chapter deck: {chapter}"** / **"Due across {paper} ({n})"**.
- Card front: the prompt; back: the answer + **"Why: {one line}"**.
- Self-rating (post-flip): **"How well did you recall it?"** → **Missed · Hard · Good · Easy** (→ SM-2 grades 1/3/4/5).
- Deck complete: **"Deck done. {n} cards scheduled to come back at the right time."** + **"Next deck"** / **"Back to your map"**.

### THE MOBILE DESIGN (375px) — the primary canvas for this mode
- One large card centered, ~88% width. **Tap or swipe-up to flip** (0.3s 3D flip; reduced-motion = cross-fade). After flip, the four rating buttons appear as a bottom-anchored row (each ≥54px): Missed (amber) · Hard · Good · Easy (emerald). Rating advances with a horizontal slide. A slim deck-progress bar on top ("7 / 20"). Swipe between answered cards to review. One-handed by design — all controls in the thumb arc. KaTeX: small inline; larger formulas on their own centered line with horizontal scroll if needed.

### THE DESKTOP DESIGN (1280px+)
- Card centered, larger; flip on click or Spacebar; rating via buttons or keys **1–4**; arrow keys to move; a side panel shows the deck list + progress; hover lifts the card.
- Breakpoint 768: the mobile card layout, slightly larger; tap-to-flip + button rating.

### PSYCHOLOGY & SCIENCE
- **Spacing + testing effect** → self-rated recall drives SM-2 so facts return at near-forgetting — the most efficient retention mechanic, ideal for shift-work micro-sessions. **Active recall/generation** → think-before-flip is true retrieval. **Calibration** → the four-grade rating builds metacognitive honesty; "Missed" reschedules soon.

### IMPLEMENTATION NOTES
- **Net-new** UI on the **existing SRS spine** (`scheduler.ts`, `srs_cards`, due queue). Cards from an authored `flashcards` field per objective (front/back/why) where present; **degrade** by deriving fronts from concept-tagged check questions (stem→front; correct answer+explanation→back) — flag the authored-deck opportunity. Ratings map into `scheduleSrsReview`. Fire `review_completed` per rated card.

## 7.4 Exam Simulation mode — see Part 8

The full 100-question / 3-hour simulator (timer, navigator, open-book code lookup, flag-and-return, the "where I lost marks" report) is specified in Part 8. **As a mode:** chosen to rehearse under real conditions or to satisfy the two-timed-mocks half of the exam-ready gate. **How to enter:** the paper-level "Exam" control, the Continue card's `exam_sim` recommendation, or the Practice Subscription home.

## 7.5 The Practice Exam Subscription — the single-paper product ($149/mo)

### THE EXPERIENCE
A distinct product for the engineer who wants the **best practice for the one paper they're writing right now** — not the full teaching platform. $149/month buys a month centered entirely on **one paper they choose**: that paper's full audited question bank, unlimited practice exams and the 100-question simulator for it, elaborated feedback on every question, and a paper-specific performance/readiness signal. **No guided lessons, no tutor** — those are the full platform (Paper Pass). It competes head-on with the incumbent's practice product, and it's engineered so the moment practice exposes a gap the *lessons* would fill, the Paper Pass becomes the obvious upgrade.

### 7.5.1 The paper-selection moment (at subscribe)
**THE EXPERIENCE:** subscribing isn't generic — the first thing is choosing the paper, because the whole experience revolves around it. An engineer thinks "I'm writing my 3A1 in March," so the question is exactly that.
**THE EXACT COPY:**
> **Which paper are you writing?**
> Your Practice month is built around one paper — its question bank, its practice exams, its readiness signal. You can switch papers anytime for $49.
>
> *4th class:* **Paper 4A** · **Paper 4B**  ·  *3rd class:* **3A1** · **3A2** · **3B1** · **3B2**
>
> *(after pick)* **Start practising {paper} →**

**MOBILE/DESKTOP:** the six paper cards in two labelled groups (mirrors the funnel's paper-first selection); mobile = stacked tappable cards (≥54px) with the paper code (mono, large) + subject line; desktop = a 2×3 grid. The "$49 to switch" line is present but quiet. Selecting → the paper-centered home.

### 7.5.2 The single-paper-centered experience (the home)
**THE EXPERIENCE:** everything orbits the chosen paper. The home is a **paper-centered practice dashboard**: the Exam Map (5.1) for *this paper* (filling green as they get its questions right), "drill your weak areas" (the adaptive engine 6.5, scoped to this paper), "take a practice exam" (Part 8, this paper), and performance-over-time for this paper. No lesson course-map, no Chief — replaced by a tasteful "the lessons that teach this live in the Paper Pass" affordance (7.5.4).
**THE EXACT COPY:**
- Home header: **"{paper} — {subject}. Practising for {examDate?}."** Headline instruments: the paper's Exam Map "{green}/100 marks" + a paper readiness ring.
- Primary actions: **"Drill my weak areas"** · **"Take a practice exam"** · **"Review {n} due"**.
- Standing honest line: **"Practice shows you where you stand. When a topic needs teaching, that's the Paper Pass."**

**MOBILE:** the paper Exam Map as the hero (10×10 grid, 5.1), the readiness ring above/beside it, the three primary actions bottom-anchored/stacked; performance trajectory below. **DESKTOP:** map + ring left, actions + "marks at risk" triage right, trajectory below. **768:** map centered, actions stacked, triage below.
**IMPLEMENTATION:** the `practice` tier gates this; **refine to paper-scoped** — store the chosen `paper_id` on the subscription (or a `practice_paper` row) and scope bank + exams + map to it (RLS already admits practice subs to questions; add a paper filter app-layer + ideally data-layer). Same audited bank; only lessons/tutor withheld.

### 7.5.3 The $49 paper-switch (intuitive, never buried, never aggressive)
**THE EXPERIENCE:** when an engineer finishes a paper (or moves to their next), switching is a natural, low-friction option surfaced where they'd look — framed as a fair, real cost, never nagged.
**WHERE IT LIVES:** (1) a quiet **"Writing a different paper? Switch for $49"** line in the paper header / practice settings — always available, never popping up; (2) a *contextual, earned* prompt **only** on a strong signal — high readiness on the current paper or a reported pass: **"Looks like you've got {paper} handled. Writing {nextPaper} next? Switch your practice for $49."** Never mid-struggle, never an interstitial.
**THE EXACT COPY (the switch flow):**
> **Switch your practice paper**
> Move your Practice subscription to a different paper for a one-time **$49**. Your month continues — only the paper changes. Your {currentPaper} performance is saved if you switch back later.
> *(button)* **Switch to {selectedPaper} — $49** · **Keep {currentPaper}**

**MOBILE/DESKTOP:** a settings row + the occasional contextual card; the switch a simple confirm sheet/dialog → Stripe $49 → re-scope the home. **IMPLEMENTATION:** a one-time `practice_paper_switch` Stripe price ($49) → on payment, update `practice_paper`; retain prior paper performance. Founder/Stripe: add the $49 price (flag in `STRIPE_SETUP.md`).

### 7.5.4 The honest upgrade to Paper Pass (practice exposes the gap the lessons fill)
**THE EXPERIENCE:** the Practice product is genuinely great *and* honestly incomplete: it shows you *where* you're weak with elaborated feedback, but it can't *teach* the weak thing — that's the lessons. So the upgrade isn't a nag; it's the obvious answer to a gap the learner now *feels*. When a learner repeatedly misses an objective (feedback explains the miss but there's no lesson to fix the root cause), the platform offers the Paper Pass at exactly that moment of felt need.
**THE EXACT COPY (the earned upsell — fired on a real, repeated gap):**
> **You keep losing marks on {objectiveTitle}.** Practice can show you the misconception — but the *guided lesson* that fixes it is in the Paper Pass: every lesson for {paper}, the Chief to ask when you're stuck, and you keep it until you pass.
> *(button)* **Upgrade to the {paper} Paper Pass — ${paperPrice}** · **Not now**

Standing home affordance: **"The lessons that teach this live in the Paper Pass."**
**THE CREDIT QUESTION (founder decision — flag):** recommend applying the current month's $149 (or a prorated portion) as **credit toward the Paper Pass** when a Practice subscriber upgrades, so it feels fair, not like double-paying. Exact credit policy = founder/business decision (flag in Closing); the upgrade screen should show any credit applied; "you keep it until you pass" = the Paper Pass guarantee.
**MOBILE/DESKTOP:** the earned upsell is a `Callout`/sheet after a repeated-miss pattern (6.1) on an objective with no accessible lesson (practice tier); the standing affordance is a quiet line on the home + on each question's feedback. Never an interstitial; never blocks practice.

### PSYCHOLOGY & SCIENCE (the tier)
- **Single-paper focus / goal concreteness** → centering on the one paper they're writing matches their mental model ("my 3A1") and removes irrelevant breadth — higher focus + conversion than a generic bank.
- **Felt-need upsell (not interruption)** → the Paper Pass is offered at the moment the learner *experiences* the gap (a repeated miss with no lesson) — the ethical, high-converting trigger; value-first, not pressure.
- **Endowment + sunk progress** → paper performance saved across switches makes staying (and upgrading) natural.
- **Fairness (the $49 switch + credit)** → a real, modest fee + upgrade credit reads as fair to this anti-manipulation audience, protecting the moat.

### IMPLEMENTATION NOTES (the tier)
- Shipped: `practice` tier grants bank + exams + sim, withholds lessons (RLS) + tutor (cap 0). **Refine:** scope to one `practice_paper` (chosen at subscribe; stored on the subscription/an enrollment); filter bank/exams/map to it; add the **$49 `practice_paper_switch`** Stripe price + flow. The earned upsell uses the mistake-pattern signal (6.1) gated to objectives whose lessons aren't accessible to the practice tier. Credit-on-upgrade = founder/Stripe policy (flag). All prices from `PRICES_CAD`/Stripe, never hardcoded.

# PART 8 — THE EXAM SIMULATION & PRACTICE

> The dress rehearsal: **100 questions, 3 hours, SOPEEC-weighted, open-book for codes, no feedback until submit, 65% to pass.** It must *feel like sitting the real exam* — calm, realistic, navigable — so that when the learner walks into the ABSA exam room nothing is unfamiliar. Passing two timed mocks at ≥70% is half the exam-ready gate (Part 0.8). The result flows straight into the "Where I Lost Marks" report (Part 5.5) so a mock becomes a study plan, not a verdict.
>
> **Exists vs net-new / fixes:** the exam runner + server grading exist (`gradeExam`, PublicQuestion strip, 65% pass, 100Q/3hr). **Fixes:** the `/exam` timer tone is inverted and never warns near zero (this spec makes it a calm amber near the end, never red-flash); the mock/chapter runners lack a question navigator and flag-for-review (this spec adds both to every timed runner); the result dead-ends (this spec routes it into the report + the next session). **Net-new:** the open-book **CodeLookup** tool.

## 8.1 The simulator — how it feels like the real exam

### THE EXPERIENCE
The learner starts a mock and the world narrows to the exam: a clean question canvas, a calm clock, a navigator to move and flag, and the code-lookup tool at hand (the real exam is open-book for codes). No teaching, no hints, no feedback — just them and 100 weighted questions over three hours, exactly the shape of the real paper. The realism is the point: the *first* time they experience exam conditions should not be the real exam. It ends only when they submit (or time expires), then immediately becomes the most useful study artifact they have (5.5).

### THE EXACT COPY
- Pre-start screen: **"{paper} mock exam"** · **"100 questions · 3 hours · open-book for codes · 65% to pass."** Body: **"This is the real thing's shape and pacing. Treat it like exam day — no notes you wouldn't have, no interruptions. You won't see answers until you submit."** Button: **"Start the 3-hour clock →"** (+ a secondary **"Not now"**). A line: **"Passing two of these at 70%+ is half of being exam-ready."**
- In-exam there is **no encouragement/motivator copy** — the exam is a quiet, serious space (motivation belongs before and after, never during).

### THE MOBILE / DESKTOP DESIGN (frame)
- **Mobile:** a focused full-screen runner — a top bar (the calm timer + "Q {n}/100" + a flag toggle + a navigator button), the question canvas (stem + `OptionGroup`, ≥54px options), a bottom bar (◀ Prev · the CodeLookup button · Next ▶), and a persistent "Submit" reachable from the navigator. No app bottom-nav here (the exam owns the screen). 
- **Desktop:** the question canvas centered; a **persistent right rail** holds the navigator grid + the flag list + Submit; the timer top-right; CodeLookup opens as a side panel (the wide canvas shows question + code side-by-side — a real open-book advantage). 
- **768:** the mobile runner with a slightly wider canvas; the navigator is a sheet (not a persistent rail).

### PSYCHOLOGY & SCIENCE
- **Test-like conditions / transfer-appropriate processing** → practicing under the real format + time + open-book conditions transfers to the real exam far better than untimed practice; familiarity kills exam-day anxiety.
- **Desirable difficulty** → no feedback until submit forces genuine retrieval under pressure.
- **Self-efficacy via rehearsal** → surviving a realistic 3-hour mock is the strongest evidence "I can do this" before the real day.

### IMPLEMENTATION NOTES
- One unified timed runner (consolidate `/exam` `ExamRunner` + the learning `LearningExamRunner` so navigator + flag + timer behave identically everywhere). Server assembles 100 PublicQuestions at real `EXAM_WEIGHTINGS`; answers stripped until submit; grade server-side (`gradeExam`, blanks wrong, ≥65 pass). Recommend the sim **feeds per-objective mastery + SRS** on submit (Part 5.5 note). Fire `exam_started` / `exam_submitted`.

## 8.2 The timer — visible, calm, never anxiety-inducing

### THE EXPERIENCE
The clock is always there but never menacing. It reads as an instrument, not a threat: steady tabular digits counting down, calm for the vast majority of the exam, with a single gentle escalation in the last stretch so the learner paces — never a flashing red panic cue that wrecks performance.

### THE EXACT COPY / STATES
- Format: **H:MM:SS** counting down from 3:00:00, tabular mono.
- **Calm state (>15 min remaining):** `text-secondary` digits on `surface-1`; the label "time left" in micro. No color alarm.
- **Final stretch (≤15 min):** the digits shift to **amber** (`warning`) and a one-line, non-alarming note appears once: **"15 minutes left — make sure every question has an answer (blanks count wrong)."** The label may pulse *once*; digits never bounce or flash.
- **≤2 min:** digits stay amber, a quiet **"2 minutes"** chip; still no red, no flashing.
- **At 0:00:00:** auto-submit with a calm transition to the result; copy on the result: **"Time's up — here's where you stood."** (never "you failed to finish").

### THE MOBILE / DESKTOP DESIGN
- Mobile: the timer top-center/left of the exam bar, ~16px mono, tabular (no layout shift as digits change). Desktop: top-right, slightly larger. The amber shift is a color token change, not motion; reduced-motion identical (it was never motion-dependent). **This fixes the shipped bug** (the `/exam` timer currently goes indigo with time and never warns near zero — replace with: calm → amber ≤15 min, never red).

### PSYCHOLOGY & SCIENCE
- **Anxiety/arousal (Yerkes-Dodson)** → moderate, controlled time-awareness aids performance; a red-flashing panic cue pushes arousal past the optimum and tanks it. The calm-then-gentle-amber curve keeps arousal productive.
- **Pacing support** → the single 15-minute prompt to clear blanks reflects the real scoring (blanks = wrong) without nagging.

### IMPLEMENTATION NOTES
- Countdown from `duration = 3:00:00` (mock = 100 × 108s). Tabular-nums, no reflow. Thresholds: ≤900s amber + the one-time note; ≤120s the chip; 0 → auto-submit. Never `danger`/red, never flash/bounce. Persist the start time so a refresh resumes the real remaining time (don't reset the clock on reload).

## 8.3 The question navigator — move, see status, jump (mobile challenge solved)

### THE EXPERIENCE
At any moment the learner can see all 100 questions at a glance — which are answered, which are blank, which they flagged — and jump to any of them. It's the mental map of the exam that lets them triage ("do the ones I know, flag the hard ones, come back"). On the real ABSA exam they can flip pages; here they tap.

### THE EXACT COPY
- Navigator header: **"Your exam — {answered}/100 answered · {flagged} flagged"**. Legend: **Answered** (indigo-filled) · **Blank** (grey outline) · **Flagged** (amber ring). Footer button: **"Review flagged ({n})"** and **"Submit exam"**.

### THE MOBILE DESIGN (375px) — the explicit solution
- A **bottom-sheet navigator** opened by the "grid" icon in the exam bar (or swipe-up from the bottom bar). It slides up to ~70% height with a grab handle. Inside: a **10×10 grid of numbered cells** (each ≥32px, ≥44px hit area with padding) — cell 1–100, colored by state: **answered = indigo fill / white number**, **blank = grey outline**, **flagged = amber ring** (a flagged-and-answered cell = indigo fill + amber ring). The current question's cell is bold/ringed indigo-bright. Tapping a cell jumps to that question and closes the sheet. A sticky footer in the sheet: "Review flagged ({n})" + "Submit exam". Scroll within the sheet isn't needed (100 cells fit a 10×10 at 32px ≈ 320px). This is how 100 questions become navigable on a phone — a tap-target grid in a sheet, not a cramped always-visible strip.
- Between questions, the bottom bar's ◀/▶ move sequentially; the navigator is for jumping/triage.

### THE DESKTOP DESIGN (1280px+)
- The navigator is a **persistent right rail** (always visible) — the 10×10 grid + legend + "Review flagged" + "Submit," so the learner sees status without opening anything. Hover a cell shows "Q{n} — answered/blank/flagged." Click jumps. The wide canvas earns the always-on map.
- **768:** the navigator is a sheet (like mobile) triggered from the bar, since a persistent rail crowds the canvas.

### PSYCHOLOGY & SCIENCE
- **External memory / cognitive offload** → the navigator holds exam state so working memory goes to the questions, not to tracking what's left.
- **Triage / strategic allocation** → seeing blanks + flags supports the optimal exam strategy (bank the easy marks, return to the hard ones), which is itself an exam skill the sim teaches.

### IMPLEMENTATION NOTES
- Add the navigator to the unified runner (mock/chapter currently lack it). State per question: answered (has a selection), flagged (8.5), current. Cells ≥44px hit area. Sheet on `<1024px`, persistent rail `≥1024px`. Keyboard (desktop): number-to-jump, `f` to flag.

## 8.4 The open-book CodeLookup tool — the lookup-and-apply skill (net-new, IP-careful)

### THE EXPERIENCE
The SOPEEC exam is **open-book for codes** (CSA B51/B52, ASME B&PV except VI/VII, B31.1/B31.3, and steam/refrigeration property tables). The skill being tested is *lookup-and-apply*, not memorization — so the sim gives the learner a lookup tool at hand, and the lessons teach lookup-and-apply throughout (Part 9). The tool lets them practice *finding* the right clause/value fast and applying it under time — exactly the exam-day skill.

### THE IP CONSTRAINT (specify the honest, legal design)
The actual code/standard text is **copyrighted** (CSA, ASME) and **must not be reproduced**. So the CodeLookup tool ships **original, syllabus-aligned reference material**, not the codes:
- **Property tables that are physical data** (steam tables, refrigerant properties) — physical constants are facts, not copyrightable; provide **our own** clearly-labeled property tables (saturated/superheated steam, common refrigerants) so the learner practices reading them. *(Founder/SME verifies the values; flag.)*
- **"Where to find it" reference cards** — original summaries of *which code and roughly where* a topic lives ("safety valve capacity → CSA B51, the relief-device section"), plus the **formulas** (formulas are not copyrightable), so the learner practices the navigation + application skill without us reproducing code text.
- A **clear, honest note** in the tool: **"On exam day you'll use the actual code books. This tool is for practising the lookup-and-apply skill — our own tables, formulas, and a map of where each topic lives in the codes. We don't reproduce the codes themselves."**

### THE EXACT COPY
- Tool entry (in the exam bar / bottom bar): **"Code lookup"** (a book icon).
- Search placeholder: **"Search a table, formula, or topic (e.g. 'saturated steam 1000 kPa', 'safety valve', 'B31.1')"**.
- Result types: **Tables** (tap → the property table, scrollable), **Formulas** (the formula + variable legend + units), **Where to find it** (the code + section map + a one-line how-to). The honest note pinned at the bottom.

### THE MOBILE DESIGN (375px) — the explicit solution
- A **slide-up panel** (a tall BottomSheet, ~90% height, grab handle) opened from the exam bar — it **coexists with the question** (the learner reads the question, opens lookup, finds the value, returns; the sheet remembers its last view). A search field at the top; results as a tappable list; opening a **table** renders it in a **horizontally-scrollable** container (property tables are wide — `overflow-x:auto`, sticky header row + sticky first column so the learner can read across without losing the row label — the key mobile table technique). Pinch-zoom enabled on tables. A "back to question" affordance (or swipe-down) returns without losing their place or selection. The timer keeps running (it's open-book, not a pause).
- This is the mobile design challenge solved: a wide engineering table made usable on a 375px screen via sticky row/column headers + horizontal scroll + optional pinch — never a table that overflows or shrinks to unreadable.

### THE DESKTOP DESIGN (1280px+)
- CodeLookup opens as a **side panel** beside the question (split view) — the genuine open-book advantage: question and reference visible together. Tables render full-width in the panel with sticky headers; search is instant; the panel is resizable/dismissible. 
- **768:** the slide-up sheet (like mobile), since a split view crowds the canvas.

### PSYCHOLOGY & SCIENCE
- **Authentic assessment** → practicing the real open-book skill (fast, accurate lookup-and-apply under time) is what transfers; memorizing values the exam lets you look up would be wasted effort.
- **Cognitive load** → offloading values to a reference (as on the real exam) frees working memory for the application/judgment the exam actually tests.

### IMPLEMENTATION NOTES
- **Net-new** `CodeLookup` component + an **original reference dataset** (property tables as data, formula cards, "where to find it" cards — all syllabus-tagged). **IP/content task (flag in Closing):** author/verify the property tables (physical data, SME-checked) and the reference cards as ORIGINAL content; **never** ingest or reproduce CSA/ASME text (consistent with the 100%-original content rule). Tables: a data structure rendered with sticky header row + sticky first column + horizontal scroll on mobile. The tool is available in the exam sim and (optionally) in practice, teaching the skill before exam day.

## 8.5 Flag-and-return

### THE EXPERIENCE
The learner can flag any question to come back to it, triage through the exam, and review all flagged questions before submitting — the core exam-time strategy, made one tap.

### THE EXACT COPY
- Flag toggle (in the bar): **"Flag"** / when set **"Flagged"** (amber). The navigator shows flagged cells (amber ring). Pre-submit: **"Review flagged ({n})"** steps through only the flagged questions.

### THE MOBILE / DESKTOP DESIGN
- A flag toggle in the exam bar (mobile) / beside the question (desktop), ≥44px. Flagged state = amber ring on the navigator cell + a flag glyph on the question. "Review flagged" cycles flagged questions with a "{i} of {n} flagged" header and a "Done reviewing → Submit" at the end. Desktop: the flag list lives in the right rail. Reduced-motion: state changes are instant.

### PSYCHOLOGY & SCIENCE
- **Strategic metacognition** → flagging externalizes "I'm unsure here," supporting the bank-the-sure-marks-first strategy; teaching the strategy is part of the exam skill.

### IMPLEMENTATION NOTES
- Per-question `flagged` boolean in runner state; surfaced in the navigator + a "review flagged" cycle; keyboard `f` (desktop). Persist with the in-progress attempt so a refresh keeps flags.

## 8.6 Submit, the safety net, and the handoff to the report

### THE EXPERIENCE
Submitting is deliberate and protected: if questions are blank, the learner is warned (blanks count wrong) with a chance to go back. After submit, grading is instant and they land in the "Where I Lost Marks" report (5.5) — the mock becomes a plan.

### THE EXACT COPY
- Submit tap with blanks: a confirm sheet/dialog: **"You've left {n} questions blank — and blanks count as wrong. Want to fill them in first?"** Buttons: **"Go back and answer"** / **"Submit anyway"**.
- Submit with all answered: **"Submit your exam? You'll see exactly where you stood."** **"Submit"** / **"Keep checking"**.
- Post-submit transition copy (brief): **"Grading…"** → the report.

### THE MOBILE / DESKTOP DESIGN
- The confirm is a BottomSheet (mobile) / Dialog (desktop). On submit, a brief "Grading…" skeleton of the report (no spinner-on-blank), then the report (5.5). The report's forward CTAs (turn into a session / back to exam map) satisfy the no-dead-end rule (2.5).

### PSYCHOLOGY & SCIENCE
- **Error-prevention (Nielsen)** → the blank-warning prevents a costly, demoralizing avoidable loss. **Peak-end** → the exam *ends* not on a bare score but on a clear, actionable plan, so the memory is "I know exactly what to do next," not "I failed."

### IMPLEMENTATION NOTES
- Submit → `gradeExam` server-side → the extended result (per-objective marks, time analysis) → `ExamReport` (5.5). The blank-count warning reads runner state. Two passing timed mocks (≥70%) flip the second half of the exam-ready gate; the result screen names progress toward it ("that's 1 of 2 qualifying mocks").

# PART 9 — THE TEACHING STRUCTURE (the science made invisible)

> The substance under everything above. The content is already authored, audited, and reviewed (227 lessons, **2,927 original questions, zero wrong answer keys, independently audited, reviewed by a 1st-class chief power engineer**). This Part specifies how that content is *structured and delivered* so the learner **feels understanding, not pedagogy** — they never think "this is spaced repetition / cognitive load theory," they think "I get this, and I can do this." The science is the scaffolding behind the drywall: load-bearing, invisible. This Part also consolidates the **content-depth gaps to flag for founder review** (never fabricated).

## 9.1 The invisibility principle (the felt experience)

### THE EXPERIENCE
A learner moving through the platform feels a competent person teaching them clearly — one idea at a time, an example when it's abstract, a question that makes them *use* it, a straight answer about why they were right or wrong, the right review surfacing at the right time. They never see the machinery: no "your retrieval strength is 0.7," no "interleaving enabled," no jargon. Every science decision manifests as something that simply *feels like good teaching*. The proof of the science is that it's invisible — the learner just keeps understanding things and the credential keeps getting closer.

### THE PRINCIPLE (the law)
For every pedagogical mechanism in this spec there is a **felt manifestation** and a **forbidden exposure**:
- Spacing/SRS → felt as "{n} reviews are due" that bring it back fast; **never** shown as ease factors, intervals, or "retention %."
- Cognitive load management → felt as "one clear idea at a time, never a wall"; **never** labeled "chunked."
- The testing effect → felt as "a quick check after each idea"; **never** called "retrieval practice."
- ZPD/adaptivity → felt as "this is challenging but doable"; **never** "difficulty 3.2 selected."
- Mastery learning → felt as "prove it and it's yours"; **never** "mastery threshold 0.8."
The vocabulary the learner sees is *plant-floor and human*; the science lives in the engine and this spec, not on the screen.

### IMPLEMENTATION NOTES
- A copy review gate: no learner-facing string may name a learning-science construct or expose an engine internal (ease, interval, difficulty value, EMA, retention). The science shows up only as plain coaching ("a little rusty — one review brings it back"). This is a lint-able copy rule.

## 9.2 The instructional template — the law every lesson obeys (the 8 elements)

### THE STRUCTURE
Every lesson is built from the same 8-element template (`RESTRUCTURE_TEMPLATE`; `buildLessonFlowFromMarkdown`), which is *why* lessons feel consistently good and *why* the science is reliably applied. The elements and where the learner feels each (cross-ref Part 3):
1. **ORIENT** — the plant-floor hook + the authored outcome ("by the end you'll be able to…"). *Felt:* "I know why this matters and what I'll get." *(3.1)*
2. **Segmented one-idea beats** (≤75 words, one bolded lead-in, never a second new term mid-paragraph). *Felt:* "this is clear, not a wall." *(3.2; Cognitive Load Theory)*
3. **Worked example before any calculation check** (given → formula → substitution → arithmetic → result+units → plant interpretation). *Felt:* "I saw how it's done before I had to do it." *(3.2; worked-example effect)*
4. **Faded practice** — support removed as competence grows. *Felt:* "now I'm doing it myself." *(3.4; scaffolding-and-fading)*
5. **Concept-tagged checks matched to the beat that taught them** — the check tests exactly what was just taught, placed by `conceptTag`. *Felt:* "of course I can answer this — I just learned it." *(3.3; testing effect)*
6. **Consolidation / misconception beat** — names the exam traps. *Felt:* "here's where people lose the mark — not me." *(3.5; refutation)*
7. **Elaborated feedback** — why right, and why each distractor is wrong + the misconception it reveals. *Felt:* "now I understand my mistake, not just that I made one." *(3.3; elaborated feedback)*
8. **Varied retrieval** — the concept returns from multiple angles (9.3) across the lesson and over time (SRS). *Felt:* "I really know this from every direction." *(9.3, 9.6)*

### PSYCHOLOGY & SCIENCE
The template *is* the science, operationalized: each element is a named, evidenced mechanism (Mayer's segmenting + worked-example; Sweller's load; Roediger's testing effect; Bjork's desirable difficulties; Hattie's elaborated feedback; the refutation-text effect). Applying it uniformly is what raised the content from "adequate" to "teaches well" in the audit.

### IMPLEMENTATION + CONTENT NOTES
- The renderer enforces the structure (Part 3). The **content** must actually contain each element; where a lesson lacks one (no real ORIENT, no worked example on a calc topic, no misconception beat, single-question bank), that's a **content gap to flag** (9.7), never invented by the renderer. The audit tiers (44 teaches-well / 114 adequate / 69 weak) and the cycle-1 parity work (118/227 done) are the baseline; the remaining 109 length-tell lessons are the founder's content loop.

## 9.3 Multi-angle questioning — every key concept, from every direction

### THE STRUCTURE
A concept isn't "known" if the learner only recognizes it; it's known when they can use it forwards, backwards, in a calculation, in a scenario, and in a new context. So every **key concept** is tested from **multiple angles** across its lesson and the bank. The eight angles, each defined with a power-engineering example:
1. **Recognition** — identify the correct statement/definition. *"Which of these defines mean effective pressure?"*
2. **Generation** — produce/compute it (not just pick). *"Calculate the MEP given the indicator diagram values."*
3. **Forward** — cause → effect. *"If condenser cooling-water temperature rises, what happens to the vacuum?"*
4. **Reverse** — effect → cause. *"Condenser vacuum has dropped — which of these is the most likely cause?"*
5. **Conceptual** — why/how it works. *"Why does subcooling the liquid increase the refrigerating effect?"*
6. **Procedural** — the correct method/sequence. *"Put these steps for bringing a boiler online in the right order."*
7. **Scenario** — plant-floor judgment. *"A safety valve simmers during a load swing — what's your first action?"*
8. **Transfer** — apply the method to a novel context. *"Use the same energy-balance approach on this unfamiliar feed-heater."*

**The rule:** each key concept is covered by **≥2–3 angles** (a recognition + a generation/scenario at minimum); the lesson's checks lean recognition/conceptual early, practice/mastery lean generation/procedural/scenario, and the bank holds transfer items for the strong learner and the mocks. The adaptive engine (6.1) uses the *angle* to diagnose (a learner who recognizes but can't generate has a shallow grasp — route to generation/scenario).

### THE FELT EXPERIENCE
The learner experiences "they keep asking me about this in different ways, and I keep getting it" — which *is* the durable, transferable understanding the exam (and the plant) demand. They never see the word "angle."

### PSYCHOLOGY & SCIENCE
- **Transfer-appropriate processing + varied practice (Bjork)** → testing a concept multiple ways builds flexible knowledge that transfers to the exam's phrasing and the plant's reality, not brittle recognition.
- **Generation effect** → generation/procedural items produce stronger memory than recognition.
- **Desirable difficulty** → scenario/transfer items are harder and more durable.

### IMPLEMENTATION + CONTENT NOTES
- Add a `cognitiveLevel`/`angle` tag per question (net-new metadata; the bank currently has difficulty + tags + concept tags, not angle). The engine can then ensure angle coverage per concept and diagnose by angle. **Content gap to flag (9.7):** audit each key concept for ≥2–3-angle coverage; objectives tested on a single angle (often recognition-only) need authored generation/scenario items. This is content authoring (founder/SME), never auto-generated.

## 9.4 SOPEEC-blueprint alignment — the bank IS the exam's shape

### THE STRUCTURE
The question bank is built to mirror the **real SOPEEC paper**: the **weighting** (e.g., ~54% of 3A1 is thermodynamics — so ~54% of 3A1 practice/mock weight is thermodynamics), the **difficulty mix** (the real spread, not all-easy), the **format** (the exam's MCQ style), and the **scope** (locked to the SOPEEC syllabus, taught lookup-and-apply for the open-book codes — never beyond syllabus, never memorize-the-code). Mocks sample at these weightings; the Exam Map (5.1) and readiness weight by them. The learner practicing thus practices *the exam*, proportioned correctly — time spent maps to marks at stake.

### THE FELT EXPERIENCE
"The practice feels like the exam" — same shape, same emphasis, same difficulty. No surprises on exam day because the bank rehearsed the real distribution.

### PSYCHOLOGY & SCIENCE
- **Transfer-appropriate processing** (again) at the *exam* grain → matching the exam's composition and format maximizes transfer.
- **Representative practice** → weighting practice by exam weight means effort is allocated where marks are, not uniformly.

### IMPLEMENTATION + CONTENT NOTES
- `EXAM_WEIGHTINGS` drives mock assembly + the Exam Map + readiness weighting (existing). **Content integrity:** all questions ORIGINAL, never leaked/reproduced; distractors target specific misconceptions; difficulty tagged honestly. **Gaps to flag (9.7):** verify per-objective question counts support the weightings (thin banks — some objectives <10 Q — under-serve heavily-weighted topics and floor the mastery check to one question; the founder's content loop thickens these); verify the difficulty distribution matches the real exam (not skewed easy).

## 9.5 Readiness validity — why the number actually predicts

### THE STRUCTURE
The readiness score is engineered to be a *real* predictor of exam performance, which is what makes it honest to show and motivating to chase. It predicts because:
1. **It weights by the exam blueprint** (`EXAM_WEIGHTINGS`) — mastering a 6-mark objective moves it more than a 1-mark one, mirroring the exam.
2. **It requires demonstrated mastery, not luck** — an objective is "solid" only at ≥80 over **≥5 attempts** (`MIN_SAMPLE`); a lucky single answer reads as "confirm," not solid.
3. **It is decay-adjusted** — overdue knowledge counts less (`effectiveMastery`), so the number reflects what you'd actually recall on exam day, not what you once knew.
4. **The green light requires the real proxy** — exam-ready needs **two timed mocks ≥70%**, the closest available simulation of the real paper; mastery alone can't turn it green.
The score is always framed as a **prediction, not a guarantee** (the moat), and is validated against reality over time.

### THE FELT EXPERIENCE
"When this says I'm ready, I believe it — because it made me prove it under exam conditions twice." The number is trusted, so it motivates.

### PSYCHOLOGY & SCIENCE
- **Predictive validity / calibration** → weighting + demonstrated-mastery + mock-gating make the score a genuine estimate, not vanity. **Honesty (the moat)** → "prediction, not promise" + publishing real correlation when earned is what keeps it credible to a skeptical audience.

### IMPLEMENTATION + CONTENT/DATA NOTES
- `computeReadiness` (weighted, decay-adjusted, mock-gated) is the single definition (Part 5). **Validation plan (flag):** once `pass_reports` (real self-reported outcomes) accumulate, compute the correlation between readiness-at-exam-time and pass/fail, calibrate the blend/threshold, and **publish the real predictive accuracy** as the platform's headline proof (the north-star, replacing the "—" pass rate honestly). Until then, the score is labeled a prediction everywhere.

## 9.6 Spaced repetition — review at the moment of near-forgetting

### THE STRUCTURE
Every missed/learned item enters SM-2 scheduling so it returns **just as memory starts to fade** — the spacing-effect sweet spot. Early intervals are short (1 day, then 6), lengthening as the item sticks; a miss resets it to soon. The learner experiences this only as the **"reviews due today" queue** that surfaces the right items at the right time and the gentle decay-to-"Review due" on the map — never as intervals or ease factors. The result: retention feels effortless and durable, and the readiness number stays honest about what they'd actually recall.

### THE FELT EXPERIENCE
"My reviews show up right when I'm about to forget, and clearing them takes five minutes and locks it back in." The learner feels a system that has their back, not a chore.

### PSYCHOLOGY & SCIENCE
- **Spacing effect + retrieval practice (Ebbinghaus; Cepeda; Roediger)** → reviewing at expanding intervals at near-forgetting is the most efficient route to long-term retention — exactly what an exam months out needs.
- **Just-in-time** → surfacing reviews at the optimal moment (not too soon = wasted, not too late = relearning) maximizes efficiency.

### IMPLEMENTATION NOTES
- SM-2 (`scheduler.ts`, constants in 0.8) over `srs_cards`; intake on miss across lesson/practice/exam/mock; the due queue powers `/review`, the Continue card's `review` action, the Flashcards "due" deck, and the map's "Review due" state. **Verify** practice misses seed SRS consistently (one `ALIGNMENT`/audit note flagged a possible gap — confirm `recordPracticeAnswer` → `intakeReviewCard` on practice misses, since the onboarding E2E asserts it does). Never expose intervals/ease to the learner.

## 9.7 The content-depth gaps to flag (never fabricate)

Per the governing rule (flag, don't fabricate), these are **content/data authoring tasks for the founder/SME** that this experience depends on. The renderer degrades gracefully without them, but the experience is fullest with them:
1. **Per-distractor misconception rationales** (`optionRationales`) — for the elaborated feedback (3.3) + mistake-pattern analysis (6.1). Many explanations are currently why-right only.
2. **Question angle tags** (recognition/generation/forward/reverse/conceptual/procedural/scenario/transfer) + ensuring **≥2–3-angle coverage per key concept** (9.3); author generation/scenario items for single-angle objectives.
3. **The Unit level** in the content tree (Part 0.7 data-model gap) — confirm the SOPEEC Unit→Chapter→Objective structure per paper and add the missing tier.
4. **The prerequisite graph** between objectives (6.3) — SME-authored edges.
5. **Thin banks** — objectives with <~10 questions (heavily-weighted ones especially) need thickening so mastery checks have ≥2 questions and weightings are served. The remaining **109 cycle-1 lessons** carry the length-tell distractor-parity issue (the founder's content loop).
6. **Flashcard decks** (front/back/why) per objective (7.3) — degrade to auto-derived from checks until authored.
7. **The CodeLookup reference dataset** (8.4) — ORIGINAL, SME-verified property tables (steam/refrigerant data), formula cards, and "where-to-find-it" code maps; **never reproduce CSA/ASME text** (IP).
8. **A second-angle explanation** per key concept for the struggle-session re-teach (6.4) — degrade to the existing re-teach beat + a worked example.
9. **Per-fact human safety verification** of the 3,487 served questions (they were batch-authorized to `human_verified`, not line-by-line safety-reviewed) — a launch-blocking content task before real public users.

# CLOSING — FOUNDER REVIEW: judgments, uncertainties & the build/content backlog

> The nine areas are specified to the standard. This closing surfaces everything the founder should decide or verify, and hands the implementer (Sonnet) and the content author (founder/SME) a clean backlog. Nothing here is hidden in the body.

## C.1 Design & business judgments to review (my recommendation in **bold**)

1. **Career Pass — removed (founder-confirmed).** The model is Free / Paper Pass / Class Pass / Practice Subscription / Teams. **Recommend** removing `career_pass` from `PRICING_PLANS`, the `all_access_annual` price key, and the now-unused `all_access` *tier* (or keep the enum value dormant). *Decision needed:* is there any annual all-classes product at all, or is the full platform strictly per-paper/per-class one-time? (Spec assumes the latter.)
2. **$149/mo Practice Subscription = single-paper-centered + $49 switch (founder-directed).** **Recommend** refining the shipped whole-bank `practice` tier to scope to one chosen paper, and adding the `practice_paper_switch` $49 Stripe price. *Decision:* confirm the $49 switch and whether a switch resets or preserves the monthly clock (spec preserves it).
3. **Practice → Paper Pass upgrade credit.** **Recommend** applying the current month's $149 (or prorated) as credit toward the Paper Pass so upgrading feels fair. *Decision:* exact credit policy (full month / prorated / none).
4. **Nav tutor tile labeled "Tutor," persona "the Chief" inside.** **Recommend** keeping the plain "Tutor" nav label for first-time clarity, with "Ask the Chief" as the persona everywhere contextual. *Decision:* accept or rename the tile to "Chief."
5. **Account-sharing enforcement posture.** **Recommend** the soft default (~3 devices → warn+flag; hard cap only at egregious sharing), configurable. *Decision:* the device cap + how aggressive.
6. **Exam sim feeds mastery + SRS.** **Recommend** the standalone `/exam` sim updates per-objective mastery + SRS on submit (so the "where I lost marks" report reflects in the map), matching the mock/chapter routes. *Decision:* confirm vs rehearsal-only.
7. **Confidence calibration scope.** **Recommend** confidence capture only on mastery checks + mocks (not routine practice) to avoid friction. *Decision:* accept the high-stakes-only scope.
8. **Readiness blend + thresholds.** The 50/50 mastery-mock blend, the 65 holes rule, and the 2×70% mock gate are the current model. *Decision (data-gated):* once `pass_reports` accrue, **recommend** calibrating the blend/threshold against real pass/fail and publishing the measured predictive accuracy as the headline proof.
9. **Marks-per-objective derivation.** The "marks are yours" + Exam Map cell allocation derive each objective's marks from `EXAM_WEIGHTINGS` normalized to 100. *Verify* the weightings are at objective grain (or define the chapter→objective split) so the marks math is exact.

## C.2 Uncertainties I'm flagging (where I was not certain)

- **The exact Unit structure per paper — RESOLVED** via the official SOPEEC syllabi (`docs/SOPEEC_SYLLABUS_STRUCTURE.md`): one always-present Unit (the Competency Area) + an optional Chapter tier in **3rd class only**; the DB's top-level "section" already **is** the Unit. See C.8. *(Remaining: confirm the built 3rd-class "sections" are the numbered Units before adding the Chapter tier; confirm the `EXAM_WEIGHTINGS` source.)*
- **Whether `EXAM_WEIGHTINGS` is per-objective or per-chapter.** Affects the Exam Map cell allocation + the "marks" copy; if per-chapter, split to objectives by an authored or even allocation.
- **Whether practice misses currently seed SRS.** An audit note and an onboarding E2E disagree; verify `recordPracticeAnswer → intakeReviewCard` on practice misses before relying on it (9.6).
- **Steam/refrigerant table IP.** Physical property *values* are facts (not copyrightable), but a specific published *table layout* could carry a thin copyright; the CodeLookup dataset must be **our own** tables/typesetting — SME to verify values, no layout reproduction (8.4).
- **The "marks" number when an objective is <1 mark.** Spec aggregates celebration to the chapter grain in that case; confirm the grain reads well.

## C.3 Net-new components/capabilities for Sonnet to build (from the spec)

- **Navigation/progress:** `CourseMap` (CLIMB + MAP, replaces the accordion), `ExamMap` (the 100-mark grid), `MasteryGrid`, `ReadinessTrajectory`, `ExamReport`; breadcrumbs on every deep surface; the single-readiness-definition + dashboard objective-filter fixes; post-auth landing → `/academy`; vocabulary unification (objective everywhere).
- **Learning modes:** Reader mode; Flashcards (on the SRS spine); the mode switcher.
- **Adaptive:** the per-concept miss store + `error_patterns` consumption; the mistake-pattern classifier; confidence capture + scoring; the prerequisite-graph trigger; the struggle-session intervention (re-teach → pre-loaded Chief → graceful pause); the adaptive **session runner** (chains review/practice/lesson/mock with one progress bar).
- **Exam:** the unified timed runner with the navigator + flag-and-return on *every* timed exam; the calm never-red timer (fix); the `CodeLookup` tool (sticky-header mobile tables).
- **Motivation:** the in-app weekly-anchor card; the near-mastery nudge; the quantified-marks tally; add `correct_streak_3` + `comeback` motivator moments.
- **Tutor context:** pass the failed question stem + chosen wrong option into `TutorTurnContext` (in-lesson miss context is currently dropped).
- **Reduced-motion + a11y + KaTeX-overflow** wired on every new surface per Part 0.

## C.4 Code changes flagged from the Domain-1 / pricing work (Sonnet)

- **Remove Career Pass:** `career_pass` plan in `pricing.ts`, the `all_access_annual` price key, the dormant `all_access` tier; update `STRIPE_SETUP.md` + `.env.example` (drop `all_access_annual`; the only subscription products become `practice_monthly` + `corporate_seat`).
- **Add the $49 `practice_paper_switch` Stripe price** + the switch flow; scope the `practice` tier to a chosen `paper_id`.
- **Finish the funnel (Domain 1):** PriceStep → Paper Pass (priced by class), paper-first Step 0 (6 paper cards), exam-date capture, split reveal into path+pace, "ACCESS UNTIL YOU PASS" badge, the P0 fixes (mobile "Start free" → `/onboarding`; escape the `max-w-sm` paywall; Button spinner), STEP N OF 7.
- **SEO:** programmatic per-paper / per-topic pages; the MDX blog; the founder page; verify the localhost-canonical fix in production.
- **Apply migrations `0016`–`0020`** (`supabase db push`) then `npm run db:types`; seed the founder/E2E entitlements.
- **Add the Unit tier** to the content data model once the structure is confirmed (C.2).

## C.5 Content/SME authoring backlog (founder — flag-don't-fabricate, see 9.7)

Per-distractor misconception rationales · question **angle** tags + ≥2–3-angle coverage per key concept · the **Unit** structure per paper · the **prerequisite graph** · thicken **thin banks** + finish the **109 cycle-1** parity lessons · authored **flashcard decks** · the **CodeLookup** reference dataset (original property tables / formulas / where-to-find maps) · a **second-angle explanation** per key concept (struggle re-teach) · **per-fact human safety verification** of the 3,487 served questions (launch-blocking before public users).

## C.6 The build order I recommend for Sonnet

1. **Finish Domain 1** (funnel Paper Pass + P0 fixes + remove Career Pass) — the live conversion path. 
2. **Navigation + first-login** (Parts 1–2): CourseMap, breadcrumbs, the single readiness number, the Continue engine wiring, vocabulary unification — the achievability moment + the daily home. 
3. **Lesson + progress + motivation** (Parts 3–5): the elaborated-feedback/option-rationale wiring, the Exam Map + readiness surfaces, the motivation mechanics — the core loop + its pull. 
4. **Adaptive + modes + exam** (Parts 6–8): patterns, sessions, Reader/Flashcards, the unified exam runner + navigator + CodeLookup + the report. 
5. **Teaching-structure data + content backlog** (Part 9 / C.5) in parallel with the founder/SME. 
6. **Apply migrations, wire analytics events into the new surfaces, account-sharing sessions, the founder dashboard, legal pages, perf/a11y pass** — the launch-mandatory foundations. 
Each step green (build/lint/tsc/tests) before the next, mobile-first, honoring the DECISIONS LEDGER.

## C.7 — REBRAND: "Power Eng Academy" → "Power Eng Academy" (Sonnet executes across the codebase)

The product is renamed **Power Eng Academy → Power Eng Academy**. The tutor persona ("the Chief" / "Ask the Chief") is unchanged. Execute the rename comprehensively, keep everything green, and honor the honesty moat. Note that "Power Eng Academy" is **not** a university/academy — so the "Uni / academy / university / academic-pioneer" framing must go too (not just the two-word name).

**1. The single source of truth — update first:** `src/contracts/constants.ts` `SITE`:
- `name: 'Power Eng Academy'`
- `domain` / `url` → the **founder-provided new domain** (flag — see step 7; do NOT guess a domain you don't own).
- `tagline` → drop "Canada's power-engineering academy." **Recommended (founder-approve):** "Canada's power-engineering exam prep — built by a power engineer." or simply "Pass your power engineering ticket."
- `notAffiliatedDisclaimer` → "Power Eng Academy is independent and not affiliated with SOPEEC, ABSA, or any provincial authority."

**2. Replace every HARDCODED brand literal** (these don't read from `SITE` today) — prefer `SITE.name` where a component can, else the literal string:
- `src/components/shell/nav-bar.tsx` (wordmark), `src/components/shell/marketing-header.tsx` (wordmark).
- `src/app/(marketing)/page.tsx` (the wordmark ~L128 + the founder-band line ~L243), `src/app/(marketing)/founder/page.tsx` (metadata title + body ×2), `src/app/(marketing)/blog/page.tsx` (eyebrow "The Power Eng Academy blog"), `src/app/(app)/tutor/page.tsx` (title), `src/app/(app)/dashboard/page.tsx` (title), and every page `<title>`/metadata template that hardcodes the name.
- `src/lib/weekly-report.ts` (subject lines, signature "— The Chief at Power Eng Academy", the https URLs, the unsubscribe URL).
- `src/modules/payments/stripe.ts` (`appInfo.name`/`url`).
- `src/modules/marketing/seo.ts` (the two FAQ question strings "How much does Power Eng Academy cost?" / "Is Power Eng Academy accredited…", the meta description, the de-index canonical comment), and the JSON-LD `Organization.name`.
- `src/modules/tutor/prompts.ts` `TUTOR_PERSONA` ("the master chief-engineer instructor at {SITE.name}…" already interpolates `SITE.name` — good; just fix the "Canada's power-engineering academy" phrase there).
- `src/app/globals.css` header comment.

**3. Domain, emails, handles:**
- All `powerengacademy.com` → the new domain. Emails `hello@`, `teams@`, `chief@`, the `mailto:` links, the unsubscribe URL.
- `src/modules/marketing/seo.ts` localhost-canonical fallback → the new production origin.

**4. Identifiers / config:**
- `package.json` `name` ("powerengacademy" → "power-eng-academy").
- `src/lib/analytics/anon-id.ts` `ANON_ID_KEY` ('peu_anon_id' → 'pep_anon_id'; safe pre-launch, no live ids to orphan).
- The E2E user `e2e@powerengacademy.test` → `e2e@powerengacademy.test` (update `auth.setup.ts`, the seed script, and the integration test) + re-seed.

**5. Positioning copy (the "academy/Uni/first" cleanup — honesty-critical):**
- Remove "academy", "university", "Uni", and the "academic pioneer" / "first AI-native academy" narrative everywhere; reframe to "Power Eng Academy" as focused exam-prep built by a power engineer.
- **Bundle in a honesty-moat FIX:** `src/components/marketing/hero-entrance.tsx` currently says "Canada's **first** AI-native power-engineering academy" — that violates the no-superlative ("first") and the no-"AI"-framing rules. Replace with an honest line, e.g.: "Power engineering exam prep, built in the open by a working, certified power engineer." (founder-approve).

**6. Tests + docs:**
- Update tests that assert the old name/domain (`seo.test.ts` stubs `https://powerengacademy.com`; any copy assertions). Keep the suite green.
- Update forward-looking docs (this spec, `OVERHAUL_PLAN.md`, `STRIPE_SETUP.md`, `README.md`) to the new name; historical commit messages and the `peu-audit-tmp` artifacts can stay as-is.

**7. Founder tasks (flag — cannot be delegated):** choose + acquire the new **domain** (recommend `powerengacademy.com` and/or `.ca`); set up the email addresses on it; do a **trademark/handle search** for "Power Eng Academy"; approve the new **tagline** + the reframed positioning copy (steps 1 & 5). Until the domain is provided, leave `SITE.domain`/`url` as a clearly-marked placeholder and do not deploy public canonical URLs against it.

**Acceptance:** a repo-wide search for `Power Eng Academy`, `powerengacademy`, `peu_`, "academy", "Uni" returns only intentional historical references (commit log, audit artifacts); the running app, emails, SEO, Stripe, and tests all say **Power Eng Academy**; build/lint/tsc/tests green.

## C.8 — SOPEEC structure resolved + paper subjects corrected

The Unit/Chapter uncertainty (was C.2) is **resolved** — see `docs/SOPEEC_SYLLABUS_STRUCTURE.md` for the full authoritative per-paper Unit→[Chapter]→Objective breakdown extracted from the official SOPEEC syllabi. Key actions for Sonnet/founder:
- **Correct the paper subjects in `PAPER_META`** (`src/contracts/constants.ts`) — the shipped subjects are WRONG (e.g. 3A1 is *Applied Mechanics + Thermodynamics*, not "Thermodynamics & Steam"; 3B1 is *Boilers & Pressure Vessels*, not "Refrigeration"). Use the corrected table in `SOPEEC_SYLLABUS_STRUCTURE.md` §2. Honesty-critical (engineers will spot wrong subjects on the paper cards).
- **Add the optional Chapter tier** for 3rd class only (4th class stays flat) per `SOPEEC_SYLLABUS_STRUCTURE.md` §1.
- **Confirm the `EXAM_WEIGHTINGS` source** — the syllabus lists structure but not per-area mark weightings; derive honest weightings from the per-paper question PDFs (`course-content/SOPEEC/.../*-questions.pdf`) and do not publish "54% thermodynamics" as fact until sourced.

---

*End of specification. Nine areas + foundations + closing, written incrementally and kept coherent via the DECISIONS LEDGER. Implement mobile-first; never lower the standard for a single screen.*
