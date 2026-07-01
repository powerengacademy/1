# Power Eng Academy — UI / Experience Spec (for a UI design engineer)

The target state by the end of the learning-space reorg (Stages 1–7). Describes the
design language, navigation/IA, every page, the learning space, the motion system, and
the component inventory. Stack: Next.js 14 (App Router) · TypeScript · Tailwind · Radix +
shadcn-style primitives · Framer Motion · Supabase. Aesthetic: **"academy meets
instrument panel."**

---

## 1. Design language & tokens

**Theme — warm-paper institutional (LIGHT).** Warm paper base, warm near-black ink, a
single confident **brass** accent used sparingly, crisp hairlines, soft shadows. One
accent only; success = verdigris green, danger = oxide red. Tokens are CSS variables in
`src/app/globals.css`; Tailwind maps semantic names in `tailwind.config.ts` (single
source of truth — components reference semantic tokens, never raw hex).

**Color (semantic → value):**
- `bg` `#f6f3ec` paper · `surface-1` `#fffdf8` (cards) · `surface-2` `#efe9dd` (wells/inputs) · `surface-3` `#e7e0d1`
- `text` `#211d18` · `text-secondary` `#5c5346` · `text-muted` `#6a6251` (AA 4.5:1) · `text-on-accent` `#fffdf7`
- `accent` (brass) `#8f6210` · `accent-soft` 10% brass · `border`/hairline `#e4ded1` · `border-accent` 28% brass
- `success` `#2f7d4f` · `danger` `#b3261e` (each with `-soft`/`-border`)
- **Gauge zones** (the signature dial): good `#2f7d4f`, mid `#9a6a14`, low `#b88a2e`, empty `#d8d0c0`, track `#e4ded1`.

**Type:** display/headings = **Crimson Pro** serif (academic gravitas, weight 600,
letter-spacing −0.01em); UI/body = **Inter**; data/instrument readouts = **Space Mono**
(uppercase labels, tracked). `font-saira` is a legacy alias → serif. Scale (`fontSize`
tokens): `display-1` clamp(40–68px), `display-2` clamp(28–42px), `course-h1`
clamp(32–50px), `card-h3` 24px, `h3` 21px, `big-stat` 64px mono, `sub` 19px, `body` 16px,
`eyebrow` 12px (0.18em tracked), `label`/`micro` 11px (0.12em). Body line-height 1.6.

**Shape & elevation:** radii `xs`2 `sm`3 `md`4 `lg`6 `xl`8 `2xl`10 `pill`. Shadows:
`soft` (hairline lift) and `panel` (card float, very soft). Max content width 1080px;
prose 68ch. Gradients: `progress` (brass→verdigris bar fill), `panel-amber`,
`amber-sheen`.

**Motion tokens:** durations `fast`120 / `DEFAULT`160 / `med`240 / `slow`320ms; ease
`standard` = `cubic-bezier(0.2,0.6,0.2,1)`. Framer spring for "pop" = stiffness 220 /
damping 26.

**Accessibility (non-negotiable):** WCAG 2.1 AA — visible focus ring (2px brass, 2px
offset) on every interactive element; ≥44px touch targets; AA contrast (muted text + the
oxide/brass tuned to pass); semantic roles (radiogroup, meter, alert/status live
regions). **`prefers-reduced-motion`** globally neutralizes all animation (every animated
component also renders its final state instantly via `useReducedMotionSafe`).

---

## 2. Information architecture & navigation (target)

**Two distinct spaces, distinct chrome:**

- **Marketing (public):** `MarketingHeader` (logo · nav · "Log in" + brass "Start free")
  + `Footer`. Routes: `/`, `/pricing`, `/courses` (+ `/courses/[slug]`, lesson reader),
  `/blog`, `/founder`. SSR + canonical + schema.org JSON-LD for SEO.
- **Academy (authed):** `AppShell` — sticky top `NavBar` + account avatar menu, and a
  mobile thumb-zone `BottomNav`. Auth + journey-resume gate.

**Academy nav model (collapses 7 → ~4 by Stage 5):**
- **My Academy** (`/academy`) → enrolled-classes home; single class deep-links straight to
  its **Class Home**. (Built.)
- **Class Home** (the daily command center — `/learn`, becoming class-scoped) with
  class-scoped sections: **Path** (curriculum map) · **Practice / Exam room** · **Review
  (due)** · **Tutor**. Plus **Account** (avatar menu: My Academy, Dashboard/Progress,
  Account, Sign out).
- **Breadcrumbs**: Class → Chapter → Objective, so the learner always knows where they are.
- **Mobile `BottomNav`** (thumb arc, ≥44px, safe-area inset): 4 primaries (Class Home ·
  Path · Review · Tutor) + a **"More" sheet** (Radix Sheet: Courses · Exam · Account) with
  `aria-current` reflection. Class-scoped.

**The flow engine (one brain):** a single deterministic "next best action" resolves to
the in-path flow (Stage 0 reconciled it), surfaced as the hub's one primary action and as
`NextBestActionButton`. Decision order: diagnostic → due reviews → drill weak (exam soon)
→ exam sim (exam soon, ready) → next objective → explore.

---

## 3. Pages / surfaces

**Marketing**
- `/` landing — hero ("The definitive path to your ticket." + signature gauge), "The
  method" (4 principles), "the honest math" price anchor, "outcomes over hype" (live "—"
  pass rate until earned), founder build-in-public, free→paid ladder, email capture.
- `/pricing` — Free / Level Pass / All-Access / Corporate; honest anchor vs ~$850/paper;
  mobile-overflow-safe.
- `/courses` + `/courses/[slug]` — public catalog + SOPEEC syllabus tree (anon-readable);
  `/courses/[slug]/lessons/[lessonSlug]` access-gated lesson reader (MDX).
- `/blog`, `/blog/[slug]` (MDX, loading + not-found states), `/founder`.

**Auth / onboarding** (`(auth)` group, minimal chrome)
- `/login`, `/signup` (email/password + magic-link).
- `/onboarding` — the **premium animated funnel** (single client orchestrator): Welcome
  (name) → Persona → Class + honest date → Calibrate (real diagnostic) → Analyzing beat →
  **Pathway Reveal** (self-drawing path, real readiness, two honest paces) → email gate →
  persona-tailored paywall. Feeds the real engine (writes baseline mastery + onboarded_at).

**Academy** (`(app)` group, `AppShell`)
- `/academy` **My Academy** — enrolled-class card(s) (title, mastery bar, exam target,
  Enter); single-class pass-through.
- `/learn` **Class Home (hub)** — see §4. Lands on **TODAY**.
- `/learn/[objectiveId]` **the study loop** — guided lesson (orient → teach chunks →
  checks → practice → mastery), with a **step rail** + always-obvious "Next" (Stage 5) and
  in-context **Ask the Chief** (Stage 6).
- `/learn/chapter/[sectionId]` chapter exam · `/learn/mock` + `/learn/mock/[paperId]` mock
  exams → fold into an in-class **Exam room** (Stage 5).
- `/review` SRS due-today queue (real cards; demo-fallback bug fixed in Stage 3).
- `/tutor` "Ask the Chief" (standalone) + the contextual slide-over (Stage 6).
- `/dashboard` → **Progress** view (secondary; redesigned "climb not cliff" in Stage 7).
- `/account`, `/billing`.

Every route has real **loading / empty / error** states + error boundaries that report
(`global-error`, `not-found`, group `error.tsx`/`loading.tsx`), and a **"Report a
problem"** control on lessons/questions writing to a review queue.

---

## 4. The learning space (the heart)

**Class Home hub** (`/learn`) — one class-scoped command center, **lands on TODAY**:
1. **Class header** — class title (e.g. "4th Class"), readiness ring, exam countdown,
   streak. Calm, instrument-panel band.
2. **Today's focus (hero, one primary action)** — the single next best action as a large,
   thumb-reachable button ("Start today's session"), then the short session queue (due
   reviews + next objective + optional weak-drill) with per-item est-minutes. One screen,
   one obvious next step.
3. **Readiness snapshot** — readiness %, objectives-solid X/Y, qualifying mocks, "what's
   left to close" (weak objectives + gaps).
4. **Curriculum as an OPT-IN map** — sections collapsed by default (no 30k-px wall); each
   section row shows progress + chapter-exam unlock; expand to see objectives. Full map +
   node states in Stage 4.
5. **Ask the Chief** — persistent entry.

**Study loop** (`/learn/[objectiveId]`) — orient (objective + plant-floor hook + "Start
the lesson" / "Ask the Chief") → teach in digestible chunks → check-as-you-go (instant
feedback, re-teach on miss) → guided practice → mastery check (writes mastery EMA,
schedules SRS on misses) → **explicit "Next: …"**. Question UI = `OptionGroup`/
`OptionButton` (radiogroup, full keyboard nav).

**Curriculum map** (Stage 4) — chapters as a vertical journey (skill-tree feel); each
objective a node with band + mastery% and state: locked / available / in-progress /
mastered / needs-review. Progress visible at every altitude (objective → chapter → class).

**Progress + readiness** — three consistent altitudes; the readiness ring is the
headline. **Stage 7:** lead with the **climb, not the cliff** (no wall of red gauges);
persona-tuned framing so an honest-low start reassures a beginner; milestone moments on
chapter-clear / exam-ready.

**Tutor — "The Chief"** — topic-grounded coaching; **one-tap from every stuck moment**
(missed check, confusing chunk) as a **slide-over** grounded in that objective/question
(Stage 6), plus a direct entry; deterministic offline-coach fallback when the API is
unreachable.

---

## 5. Motion / animation system

Motion is spent on **emotional beats + causal feedback**, never decoration. Framer Motion
+ the shared easings; all reduced-motion-safe.

- **Onboarding funnel** (the showcase): one shared motion language (`stepVariants`,
  `itemVariants`, `milestoneVariants`). Steps cross-fade + rise (`AnimatePresence mode=
  "wait"`, 0.42s in / 0.22s out, ease standard); children stagger in (0.06s). The
  **analyzing beat** (gauge sweep + sequential checkpoints) creates anticipation while the
  engine really computes.
- **Pathway Reveal** (the peak): an **SVG path that draws itself**; milestones **pop on**
  via spring (stiffness 220 / damping 26); the readiness `GaugeDial` animates up to the
  real value.
- **GaugeDial** (signature instrument): analog pressure-gauge sweep, `role="meter"` +
  aria values, color zones from mastery; reduced-motion → static final state.
- **Micro-interactions:** selection states (brass border + soft fill on `OptionButton`,
  `whileTap` scale 0.99), button feedback, `ProgressBar` brass→verdigris fill, streak,
  tab/accordion transitions, nav sheet slide, toast. Durations 120–320ms, ease standard.
- **Reduced motion:** global CSS rule kills animation; every component renders its final
  state instantly.

---

## 6. Component inventory (`@/components/ui` + shell + domain)

**Foundation primitives:** `GaugeDial` (signature), `Button` (variants incl. `amber`/
`ghost`, `loading`), `Card` (incl. `feature` variant, metal/amber panels), `Badge`,
`ProgressBar`, `ProgressRing`, `Stat`, `Eyebrow`, `Callout` (amber/live/fault/neutral),
`Skeleton`, `Input`, `SectionHeading`, `Container`, `Breadcrumb`.

**Radix-backed:** `Dialog`/`Sheet`, `Tabs`, `Accordion` (powers the opt-in curriculum map),
`Tooltip`, `Select`, `DropdownMenu`, `Avatar`, `Popover`, `Toaster`/`toast`.

**Domain:** `OptionButton` + `OptionGroup` (radiogroup w/ roving-tabindex keyboard nav),
`ChatBubble` + `TypingIndicator` (AA contrast), `StreakIndicator`, `NextBestActionButton`,
`SuggestionChip`/`ChipRow`.

**Shared states (hardening):** `LoadingState` · `EmptyState` · `ErrorState` (≥44px
actions, live regions); `ReportProblem` control.

**Shell:** `AppShell`, `NavBar`, `BottomNav` (+ "More" `Sheet`), `AccountMenu`,
`MarketingHeader`, `Footer`, `MobileNav`.

**New for the reorg:** `AcademyHome` (enrolled-class cards) [built]; Class Home hub
layout, the opt-in `CurriculumMap` (Accordion), the objective **step rail**, the
contextual **Tutor slide-over**, the redesigned **Progress** surface, class-scoped nav +
breadcrumbs.

---

## 7. What changes by end of the reorg (delta)

| Stage | UI/experience delta |
|---|---|
| 0 ✅ | One next-best-action brain (no dashboard/learn contradiction). |
| 1 ✅ | Catalog public (SEO funnel un-gated). |
| 2 ✅ | My Academy + enrolled-class identity (multi-class ready). |
| 3 | **Class Home lands on TODAY**; syllabus → opt-in map (kills the infinite-scroll wall); review shows **real cards** (demo bug fixed). |
| 4 | Curriculum **map** with node states + breadcrumbs. |
| 5 | Study-loop **step rail** + always-obvious next; in-class **Exam room**; **nav collapse** 7→~4 (fixes the authed-marketing-chrome wrinkle). |
| 6 | **One-tap "Ask the Chief"** slide-over from every stuck moment; out of the mobile "More" menu. |
| 7 | Progress **climb-not-cliff**; persona-tuned readiness; milestone moments. |

**North star for the UI engineer:** the **lesson orient screen** is the quality bar —
focused, one objective, plant-floor hook, in-context help. Make every academy surface as
calm and focused as that. The hype/aspiration tone stays; it earns trust when it's backed
by real numbers (readiness, honest math) and a product that visibly delivers.
