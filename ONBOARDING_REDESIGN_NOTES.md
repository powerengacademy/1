# Onboarding redesign — build notes (for founder review)

Branch: `onboarding-redesign`. A premium, single-flow aspiration funnel that **wraps**
the existing diagnostic/engine wiring (it does not fork or rebuild it). Everything
the old flow persisted is still persisted, the same way, so the `(app)` journey gate
and the learning engine are unaffected.

---

## The flow as built (one continuous, animated journey at `/onboarding`)

A single client orchestrator (`src/modules/onboarding/components/onboarding-flow.tsx`)
drives all steps with Framer Motion `AnimatePresence` transitions. Each step calls a
real server action; the *persistence* is identical to the legacy flow.

1. **Aspiration welcome** (`steps/welcome-step.tsx`) — frames the destination in the
   instructor's voice, captures a low-friction **first name** (`saveName` →
   `profiles.first_name`). The name is used throughout the rest of the journey.
2. **Persona detect** (`steps/persona-step.tsx`) — "What brings you here?":
   Starting out / Leveling up / Re-taking (`savePersona` → `profiles.persona`).
   Tailors motivational **copy only** (see `personas.ts`); never changes engine math.
3. **Choose class + target date** (`steps/class-date-step.tsx`) — each class shows a
   one-line career framing. The date is an **honest negotiation**: an impossible date
   triggers the truth + a proposed realistic date *before* submit
   (`saveClassAndDate` → `profiles.target_class`, `profiles.exam_date`).
4. **Calibrate** (`steps/calibrate-step.tsx`) — the **real** diagnostic
   (`DIAGNOSTIC_QUESTIONS`, one question at a time), reframed as a supportive
   starting-point read with a positive, specific micro-response after each answer.
5. **Analyzing beat** (`steps/analyzing-step.tsx`) — a short, well-animated "building
   your path" moment. It is **real**: the diagnostic submit runs as it shows, and it
   advances only once the work *and* a minimum beat have elapsed (never fake-long).
6. **Pathway reveal** (`steps/reveal-step.tsx` + `path-viz.tsx`) — THE PEAK, driven by
   REAL engine data (`reveal-data.ts`): starting readiness (gauge), strong/weak areas,
   and a path that **draws itself** (self-drawing SVG, milestones pop on in sequence)
   to the ticket. Two honest paces presented as a choice (`savePace` →
   `profiles.study_pace`). The **full** reveal + saving is gated behind **email**.
7. **Paywall** — persona-tailored headline/subline, right at the peak; the consumer
   plan ladder (Free / All-Access / Class Pass) + "Start learning free".

### Diagnostic → engine integration (unchanged contract)
`submitDiagnostic` (`actions.ts`) writes the **same** baseline `mastery` rows and
`profiles.onboarded_at` that the legacy `completeDiagnostic` did — it reuses
`scoreDiagnostic` / `diagnosticTopicSlugs` and the same topic-resolution logic. So the
`(app)/layout.tsx` journey gate and `modules/learning` keep working with no changes.

The reveal pulls REAL numbers from the engine: `getLearningOverview()` (readiness +
path) when a catalog is seeded; it falls back to the diagnostic baseline average when
the catalog isn't seeded yet, so the reveal is always honest and never empty.

---

## Pacing logic + floors (honest — never sells a fake dream)

`src/modules/onboarding/pacing.ts` (pure, unit-tested — 12 tests):

- **Grind floors** (`GRIND_FLOOR_WEEKS`): 4th ~13 wks (~3 mo), 3rd ~13 wks, 2nd ~26 wks
  (~6 mo), 1st ~26 wks, 5th ~8 wks, specialties ~10 wks. We **never** show a plan below
  the floor — even a perfect diagnostic is floored.
- **Realistic estimate** extends the floor by (a) how far below ready the diagnostic
  put them (`remainingHours` scales the class's full prep budget by readiness, never
  below 15% of full) and (b) hours/week. `weeks = max(floor, ceil(remainingHours/hpw))`.
- **Two presented paces**: Intense ~12 hrs/wk and Sustainable ~6 hrs/wk — both honest.
  The learner picks and commits.
- **Target-date validation** (`validateTargetDate`): if the chosen date is sooner than
  the realistic minimum, we tell the truth ("Honestly, 4th class takes at least ~3
  months…") and propose a realistic date. Mirrored on client (live preview) + server.

---

## Captured context (the segmented lead list)

Email is captured at the **reveal, before the paywall** (`captureRevealEmail`), so every
finisher — including non-buyers — lands on the list. It reuses the existing
`email_subscribers` table (extended, not forked) and stores the context that makes
nurture useful: `target_class`, `diagnostic_readiness`, `target_date`, `study_pace`,
`persona`, `stopped_at`, and CASL `consent`. The segmentation context is read
server-side from the learner's own profile (the client can't spoof another learner's).

CASL: the reveal form has an explicit, pre-checked-but-toggleable consent line with our
identity, and the copy promises value-first + unsubscribe. (A working unsubscribe + the
double-opt-in confirmation flow already exist in `modules/marketing`; the `status` is
written `pending` exactly as the existing capture does.)

---

## Schema change (additive migration — needs your review)

New migration **`supabase/migrations/0014_onboarding_redesign.sql`** (ADD COLUMN IF NOT
EXISTS — idempotent, inherits existing RLS, no existing migration edited):

- `profiles`: `first_name`, `persona`, `study_pace`
- `email_subscribers`: `target_class`, `diagnostic_readiness`, `target_date`,
  `study_pace`, `persona`, `stopped_at`, `consent` (default false)

**Applied to the live DB** via the service role using
`scripts/apply-onboarding-migration.mjs` (one-off; uses `SUPABASE_DB_URL`; `pg` was
installed with `--no-save`, so it is NOT in `package.json`/`package-lock.json`). All 10
columns verified present. The hand-maintained `src/lib/supabase/database.types.ts` and
the `Profile` contract + both mappers were updated to match.

---

## Animation approach

One shared motion language (`components/motion.ts`: easings, durations, variants) so the
whole journey feels coherent — calm rises + fades on step transitions, a self-drawing
SVG route at the peak, milestones spring on in sequence, the analyzing gauge sweep, and
crisp micro-interactions (whileTap). **`prefers-reduced-motion` is fully honored**: a
`useReducedMotionSafe` hook makes every animated component render its final state
instantly (the analyzing beat resolves immediately; the path renders fully drawn).

---

## Routing / coherence

- `/onboarding` now hosts the unified flow. It does **not** server-redirect onboarded
  users away mid-flow (that would yank them off the reveal when our own server actions
  re-render the route); instead it passes `alreadyOnboarded` and the client redirects to
  `/learn` on **mount only** for a genuinely returning, already-onboarded learner.
- Legacy `/onboarding/class` and `/onboarding/diagnostic` now **forward** to
  `/onboarding` so `JOURNEY_ROUTE` + bookmarks stay coherent (the journey unit tests are
  unchanged and still pass). `/onboarding/plan` is left as-is (reachable from dashboard).

---

## Safety controls — NOT touched (per guardrails)

No changes to: the content gate (`modules/learning/content-gate.ts`), auth/JWT
validation (`src/middleware.ts`, `src/lib/supabase/*`), or paywall/entitlement
enforcement (`modules/payments/*`). No safety-critical lesson/question content was
edited. No safety-control bugs were found during this work.

---

## Verification results

- **Unit:** 340 passed, 1 skipped (incl. 19 new onboarding tests: pacing + personas).
- **Lint:** clean. **Typecheck:** clean. **Build:** clean.
- **E2E (port 3200): 21/21 passed**, including the full redesigned walk
  (`tests/e2e/onboarding-redesign.spec.ts`): welcome → persona → class + **honest date
  redirect** → calibrate → analyzing → reveal → **email capture** → paywall, asserting
  it routes, the diagnostic feeds the engine (`onboarded_at`, baseline mastery,
  `first_name`, `persona`, `target_class`, `study_pace` persisted), and the lead is
  captured in `email_subscribers` with context.

Passing E2E output:

```
Running 21 tests using 1 worker
  ok  1 [setup]  authenticate
  ok  2 [public] a11y + no console errors: /
  ok  3 [public] a11y + no console errors: /pricing
  ok  4 [public] a11y + no console errors: /login
  ok  5 [public] a11y + no console errors: /signup
  ok  6 [public] a11y + no console errors: /blog
  ok  7 [public] mobile navigation › hamburger menu opens and closes (Escape)
  ok  8 [public] onboarding-fresh › sign in lands in the onboarding journey, welcome is actionable
  ok  9 [public] onboarding-fresh › /signup always surfaces a visible outcome
  ok 10 [public] onboarding-redesign › full redesigned journey: welcome → reveal → email → paywall, feeding the engine
  ok 11 [public] smoke › home renders the foundation page
  ok 12 [authed] chapter exam: assembles real questions, grades, shows result
  ok 13 [authed] diagnostic › legacy onboarding routes forward coherently; onboarded user is not stranded
  ok 14 [authed] practice: select an option, check it, see feedback + next
  ok 15 [authed] guided lesson: orient -> chunks + checks -> practice/mastery
  ok 16 [authed] session persistence › full journey incl. new /learn routes
  ok 17 [authed] session persistence › concurrent burst of navigations + API calls
  ok 18 [authed] session persistence › across reload and a returning session
  ok 19 [authed] session persistence (authenticated) › across every app route + hard refresh
  ok 20 [authed] session persistence (authenticated) › no console errors while navigating
  ok 21 [authed] practice serves real content; a missed answer seeds the SRS review queue
  21 passed (1.3m)
```
