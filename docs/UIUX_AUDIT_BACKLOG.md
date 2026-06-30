# UI/UX + Architecture Audit — Remaining Backlog

A deep multi-agent audit (isolation, IA, responsiveness, learning flow, design,
funnel, forms, edge/flow) ran on 2026-06-28. This file tracks what's **not yet
fixed**. Items already shipped are omitted (see git log: first-login dead-end,
breadcrumb-launches-exam, duplicate north-star writes, the isolation seal,
double-brand titles, dead trajectory, color-meaning badges, the double-gutter,
Input locked-state, dead text-h4).

Severity: **HIGH** = broken/unusable/integrity · **MED** = inconsistent/awkward ·
**LOW** = polish.

---

## Final launch pass (2026-06-29) — what's DONE and what's deliberately deferred

A comprehensive 6-surface launch audit ran and was worked to completion. **All HIGH and
nearly all MED findings are fixed** (see git log: practice gauge, tutor 403 + tutor cap,
pass_reports lock 0027, chapter exams surfaced, lesson entitlement gate, mock-exam
navigator, exam blank-confirm Dialog, AA contrast, hero video gating, OG/favicon, the full
onboarding overhaul, the admin dashboard build, account/billing summary, tier-aware nav,
dashboard metric honesty, code-lookup focus, webhook payment_status/partial-refund).

**Deliberately deferred (not launch-blocking):**
- **MED — /learn re-entry redesign.** Re-opening a mastered objective still runs the full
  ORIENT→MASTERY flow. The Read/Cards nudge + recommended dot are now mastery-aware, but a
  "you've mastered this — jump to the check / review / read" entry is still TODO.
- **MED — blog slug vs content.** `what-a-power-engineer-actually-earns-in-canada.mdx`
  promises salary figures but delivers "what a PE does." Founder content call: add sourced
  salary ranges or rename/redirect the slug.
- **LOW — public marketing pages are force-dynamic.** courses / course detail / lesson
  preview could use a cookieless anon client + `revalidate` ISR for better TTFB/CWV.
- **LOW — chapter-exam routes** rely on RLS only; a non-entitled user gets a 409/400 rather
  than a clean 402/upgrade like the mock route.
- **LOW — `has_course_access` (0011)** is a dead RLS predicate (everything uses
  `has_topic_access`); drop it or update ARCHITECTURE.md so there's one paywall source.
- **LOW — `ALLOW_DRAFT_CONTENT`** is neutered in production, but a Vercel PREVIEW deploy
  with it on would bypass the paywall — keep preview URLs auth/IP-gated.

**Founder decisions (not code):**
- The hardcoded **"100% pass rate"** big-stat has no sample size yet — legal/honesty risk
  until there's a credible verified N; drive it from `pass_reports` or soften the copy.
- Confirm the **"team of engineers and learning scientists"** + **"reviewed by a 1st-class
  chief"** claims are literally true, or soften to the verifiable version.
- Re-verify the **EXTERNAL_REFERENCE_FEES** (PanGlobal / ABSA) figures and bump `verifiedOn`.
- Apply migration **0027**; ensure **ALLOW_DRAFT_CONTENT is OFF** in production.

---

## Practice / practice-only-account / admin readiness audit (2026-06-29)

Verdict per area: **all three were "with-fixes", NOT launch-ready.** The 3 HIGH are
now FIXED (commit `2895c8e` + migration `0027`): the practice gauge (per-topic +
server-reconciled), the tutor 403 paid-boundary breach, and the spoofable
`pass_reports.verified`. Remaining:

### Practice section (core loop is otherwise sound)
- **MED — "endless" practice repeats.** Once the bounded ≤60 pool is exhausted,
  `select.ts` returns the closest-to-target question (often the one just answered),
  with no re-fetch and no "reload for fresh questions" cue. FIX: detect exhaustion in
  the runner → show a "you've worked through this set" state + `router.refresh()`, or
  exclude the just-answered id from the fallback so the same item never repeats.
  (`src/modules/practice/adaptive/select.ts:42-58`)
- **LOW — reveal a11y.** The correct option is conveyed by colour + an aria-hidden
  icon only; add visually-hidden "Correct answer" / "Your answer — incorrect" so AT
  announces the outcome per option. (`option-button.tsx`)
- **LOW — deep-link to an objective with no questions** silently swaps to all-topics;
  show a small "no questions for that objective yet" notice. (`practice/page.tsx:36-45`)

### Practice-only subscription account (needed before selling the Practice tier)
- **MED — no tier-aware nav/home.** Learn + Tutor are primary nav for everyone and
  `/learn` is the home for all tiers; a practice subscriber is funnelled into guided
  surfaces they don't own while Exam Sim is buried in "More". FIX: tier-aware nav/home
  (promote Practice + Exam Sim, frame Learn/Tutor as upgrade). (`nav-config.ts`)
- **MED — guided-lesson page dead-ends into a teaching-less shell** (RLS withholds the
  body but questions load), with NO upgrade wall. FIX: gate `/learn/[objectiveId]` on
  lesson access → render `<UpgradeWall feature="Guided lessons" .../>`.
- **MED — account mislabels the practice plan** ("Included in your plan" on a class
  that isn't) and never names the Practice subscription / price / status / renewal.
  FIX: a subscription summary card on /account + accurate "My Courses" labeling.
- **MED — ALLOW_DRAFT_CONTENT bypasses the lesson paywall** (service-role content
  client ignores RLS), so a practice/free user gets full guided lessons in preview
  mode. **Founder action: ensure ALLOW_DRAFT_CONTENT is OFF in production.**
- **LOW — flow engine** can route a practice user to a `/learn/[id]` lesson; pass tier
  into the coach so it only routes to entitled surfaces.

### Admin / founder dashboard (NOT launch-ready beyond the security fix)
- **HIGH — no revenue / MRR / active-subscriber visibility** (the #1 founder metric is
  absent). `metrics.ts` never queries `subscriptions`/`enrollments` and ignores
  `ai_usage.cost_usd`; only raw checkout-event counts. FIX: add active subscriptions by
  tier, MRR, new-paid-this-period, and a real $ AI-cost tile. **This is a real build.**
- **MED — admin verify action missing.** Now that 0027 locks `verified` to admins, add
  an admin-only (service-role) server action + UI to mark `pass_reports` verified, so
  the north-star can actually move (the "confirm these" tile has no button).
- **MED — tutor section mixes windows** (all-time Turns beside 30-day tokens under a
  "last 30 days" header); scope Turns to 30 days.
- **MED — one failed query zeroes the whole dashboard** silently (`Promise.all` +
  `emptyMetrics(configured=true)`); use `Promise.allSettled` + an `errored` flag.
- **MED — funnel counts raw events, not distinct users** (percentages can exceed 100%).
- **MED — "Exams submitted" undercounts** (the learning exam runner fires no analytics).
- **MED — "Lessons completed" vs "Objectives mastered" are mutually exclusive**, so
  Lessons completed reads near-zero; always fire `lesson_completed`.
- **MED — token totals capped at 10k rows + mislabeled; no $ AI cost tile.**
- **MED — no content-verification status** (questions by verification_status) despite
  it being the core safety promise.
- **MED — no active-learner/growth-over-time metrics** (only cumulative all-time).

---

## HIGH (functional — larger changes)

- **Exam runners — parity ACHIEVED (commit `8ad6d7c`); full extraction optional.** The
  mock/chapter runner now shuffles options (`optionDisplayOrder`, both grid + review,
  stored in original-index space so grading is unchanged), persists/resumes via
  `learning-exam-resume.ts`, and has an empty-questions guard. `/exam` got a compact
  sticky timer + a mobile-capped navigator + `scroll-padding-top` (WCAG 2.4.11).
  Grading was adversarially verified correct. **REMAINING (MED):** the mock/chapter
  runner still has NO per-question navigator (one long `<ol>` + a bottom Submit) — add
  a "jump to first unanswered" / question-grid. **Optional:** extract ONE shared runner
  to dedupe `/exam` and the learning runner.
- ~~**Full-sim excluded from readiness.**~~ DONE (`d51a5eb`): differentiated in the
  Exam-room card — timed MOCK PAPERS move the gate; the full simulation is a dress
  rehearsal that doesn't count. No readiness-math change.
- **Post-lesson treadmill — coach part DONE (`6e5c2e7`); re-entry remains.** The coach's
  next-best-action now sends only NEVER-attempted objectives to the full lesson (an
  attempted-but-weak one drills in practice), so the SessionPlanCard no longer loops a
  just-finished lesson. **REMAINING (MED, needs band loaded into the lesson view — also
  fixes the mode-nag):** on LessonRunner re-entry to an attempted objective start at
  PRACTICE/MASTERY not ORIENT; and stop flagging a just-finished objective as the
  CourseMap resume "Start" node (or mark it "keep going").
- **ExamSelectStep fake radiogroup** (`src/modules/onboarding/components/steps/exam-select-step.tsx`):
  declares `role="radiogroup"`/`radio` but no roving tabindex / arrow keys. FIX: use
  the existing `OptionGroup`/`OptionButton` primitive.

## MED — onboarding funnel
- **StepShell not unified (#14).** analyzing has no shell; reveal/price/email
  hand-roll a different "Step N of 7" eyebrow with NO progress rail. Make StepShell
  the single frame for all 7 phases; one ordered PHASES array as source of truth;
  fix `ONBOARDING_STEPS` (missing 'email') so `RAIL_STOPS` can't drift.
- **Reveal route illegible/inaccessible** (`reveal-step.tsx`): 968–1144px SVG in a
  ~327px column, no scroll cue, `fontSize 9` truncated to 11 chars, whole `<svg>`
  `aria-hidden`. FIX: vertical spine on mobile (or wrap), ≥11px labels, real `<ol>`
  text alternative, edge-fade + swipe hint if any horizontal scroll remains.
- **Reveal contradicts the entered exam date** — shows a slider-derived
  "Your target exam date" ignoring `data.targetDate`. Reconcile with the pacing
  module; relabel slider output "Projected ready date".
- **No focus/aria-live on phase change** (`onboarding-flow.tsx`): focus falls to
  `<body>`; analyzing has no `<h1>` for ~3.5s. Move focus to the step heading +
  announce "Step N of 7".
- **No reading-width discipline**: single-column steps stretch to ~976px on desktop.
  Default `max-w-xl`; let price/reveal opt into the wider container.
- **Pace slider** is a raw native range (<44px thumb). Style thumb ≥24px + ≥44px hit
  area, or promote to a shared Slider.

## MED — IA / nav
- **Account menu**: 4 rows → 2 destinations ('My courses' & 'Account' both `/account`;
  'My Academy' → `/learn` for single-class). Collapse / anchor / conditionally show.
- **Multi-class picker broken**: `classHomeHref` ignores its arg → every card lands
  on the active class's `/learn`. Switch active class first, or suppress the picker.
- **/courses label drift**: "Curriculum" (header) vs "Courses" (footer) vs
  "Course catalog" (page). Pick one noun.

## MED — forms
- **Promo input** (`checkout-with-promo.tsx`): no label `htmlFor`/`id`, no `aria-live`
  on result, mouse-only `focus:ring-1`, raw `text-[#046a4a]`.
- **FocusSelector** native `<select>` fires `setFocusedPaper` + `router.refresh()` on
  every arrow keypress. Use Radix Select / commit on blur + pending indicator.
- **Inline validation**: AccountForm/ClassStepForm/DiagnosticStepForm/EmailStep surface
  only a single top-of-form error (wrong field for password). Return field-keyed errors.

## MED — flow / edge
- **Hand-rolled modals** (exam blank-confirm, CodeLookup) declare `aria-modal` but no
  focus trap / scroll-lock / Escape (CodeLookup has Escape). Reimplement on Radix Dialog.
- **Tutor streams into `aria-live=polite`** → re-announces every token. Set
  `aria-live=off`/`aria-busy` while streaming; announce only the completed turn.
- **Admin "Tutor usage (last 30 days)"** mixes an all-time Turns count with 30-day
  token sums. Make the window consistent.
- **ExamMap mobile tap targets** ~31px per-cell and mis-target adjacent objectives.
  Make the OBJECTIVE BLOCK the <sm touch target.
- **Dashboard greenMarks** headline computed differently from the grid's allocation —
  can disagree by a few marks. Compute the headline from the same `allocateCells`.
- **Mode "learn by doing" nag always fires** (`isNotMastered={!view.isSample}`,
  isSample hardcoded false). Load the real mastery band; suppress once solid.
- **Completion over-claims mastery**: done-screen "mastered" is local (≥0.7 of the
  check) while the map uses persisted EMA≥80. Gate the copy on persisted band.
- **Cards mode**: fronts are bare MCQ stems ("Which is NOT…") with no options →
  unanswerable. Author cloze/Q-A prompts, or compose front from stem+options.

## MED — design system
- **SectionHeading** hardcodes `text-display-2 font-bold` regardless of level (page
  H1s disagree: courses display-2 vs pricing display-1; weight 700 vs 600 elsewhere).
  Scale with level; standardize on font-semibold; adopt/remove the dead `course-h1`.
- **Card radius drift**: many hand-rolled panels use `rounded-2xl`/`rounded-xl` vs the
  Card `rounded-lg` (onboarding price-step vs pricing PlanCard differ). Route through Card.
- **Shadow drift**: `shadow-2xl`/`shadow-xl`/`shadow-sm` bypass the cool-tinted
  `shadow-raised`/`shadow-card` tokens (FirstBeginMoment, MotivatorCard, billing-toggle).
- **No `success-text`/`warning-text` token**: AA hex (`#046a4a`/`#92400e`/`#b45309`)
  hardcoded in 5 files. Add tokens.
- **First-login sticky CTA overlap**: fixed `pb-[15rem]` clearance < the dynamic
  Zone-B stack height with a 2-line title. Measure, or clamp the title + raise reserve.

## LOW
- ExamMap capped `max-w-[576px]` strands desktop space beside it (center or 2-col at lg).
- Marketing section-padding rhythm differs per page (landing py-20/24, pricing 16/20,
  science 12/16). Introduce a Section spacing token.
- Hero (`hero-entrance.tsx`) uses raw `slate-*`/`indigo-*` + a duplicated `#0F172A`
  literal instead of tokens.
- Exam timer amber uses raw `text-[#b45309]` / `bg-[rgba(247,248,251,0.85)]` — use a
  shared "exam amber" + nav-backdrop token.

## Founder / data follow-ups
- Readiness-over-time series (e.g. `readiness_snapshots`) to re-enable the dashboard
  "Your climb" trajectory (currently removed — single same-day point can't chart).
- Sealed **in-app pricing/checkout** surface so paywall + "Add a course" CTAs don't
  link to the marketing `/pricing`|`/courses` (now softened by the auth-aware header).
- Per-distractor rationales: schema field + render-when-present (code) + SME-authored
  rationales (content).
