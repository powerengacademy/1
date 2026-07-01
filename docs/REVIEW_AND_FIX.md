# REVIEW_AND_FIX.md — Power Eng Academy, full pre-launch defect & improvement pass

> **To:** Sonnet (the engineer who will fix everything below).
> **From:** the final review pass — QA, UI/UX, accessibility, and conversion copy, on both canvases (375px mobile and 1280px+ desktop).
> **Standard judged against:** `docs/COMPLETE_EXPERIENCE_SPEC.md` + its DECISIONS LEDGER, **with two deliberate exceptions that are NOT defects:** (1) the brand stays **"Power Eng Academy" / "academy"** — Closing C.7 (rename to "Power Eng Academy") was intentionally not executed; (2) a short list of known-not-yet-built features (real `readiness_snapshots` data, server-side RLS/paywall, the prerequisite graph, per-distractor rationales, confidence-calibration persistence, the paper-scoped Practice switch flow) are noted as gaps, not bugs.
> **Baseline confirmed before review:** `npx tsc --noEmit` is **clean (exit 0)** and **462 unit tests pass** (+1 skipped). The codebase compiles and its logic is unit-sound; every defect below is the runtime/visual/UX/consistency/honesty class that the test suite does not reach.
> **How findings are tagged:** `[area-N]` IDs are stable. Each has Where / Problem / Expected / Fix (+ Evidence). 200 findings total: **12 CRITICAL, 38 HIGH, 92 MEDIUM, 58 LOW** across 12 areas, plus the full landing rewrite in §4.

---

## 1. Executive summary

**Overall state.** The platform is *demo-coherent but not launch-ready*. The architecture is sound — it compiles clean, all 462 unit tests pass, the design tokens in `globals.css` match the LEDGER hex values exactly, `motion.ts` matches the motion spec almost line-for-line, and most spec copy is present. What's broken is everything the test suite can't see: **how it renders on a phone, what colour a state actually paints, whether motion respects reduced-motion, whether the copy keeps the honesty moat, and what happens in the loading / empty / error / dead-end states.** The defects cluster tightly in those gaps, and several would each, on their own, damage the first impression or the brand's core honesty promise.

**The worst problems, in order:**

1. **A root-cause colour-token scramble corrupts state colour across the whole app.** `Stat`, `Badge`, and the primary `Button` have inverted tone maps: `tone="amber"` renders **indigo** (`text-accent`), `tone="live"` renders **emerald** (`text-success`), and — worst — `Stat`'s **default** tone is `amber`, so *every untoned Stat is indigo*. This single bug is the upstream cause of ~12 separate colour-state findings (the "65% pass mark" stat in indigo, "Overall mastery" permanently indigo regardless of value, the exam "2 minutes" chip and "Question N of M" badge in indigo, weak-area bars in indigo, etc.). The LEDGER's entire premise is *one colour = one meaning*; right now indigo (the "single next action" colour) is sprayed across passive metadata. **Fixing the three tone maps + sweeping the call sites is the highest-leverage change in this document.** (See `designsystem-3`, `landing-4`, `progress-8/9`, `exam-6/20`, `tutor-misc-9`.)

2. **Honesty-moat breaches — the brand's only real moat.** The audience is skeptical tradespeople who fact-check and price-check; the moat is "every number is true and checkable." Today the landing advertises **"3,500+" questions** when the audited, true figure is **2,927 / zero wrong keys** (`landing-1`); the `/founder` and hero copy claim the product was **"built by a 1st-class chief who passed every paper,"** contradicted by the build log "studying for my own 3rd class" (`landing-2`); the paywall and the post-payment screen use the **banned word "unlock"** (`account-1/5`); pricing claims **"the best question bank in the trade"** (`account-2`); the funnel **pre-checks a marketing-consent box** (dark pattern + CASL) and then silently discards it (`funnel-2`); the WeeklyAnchorCard is fed hardcoded zeros so it tells *every* learner **"Quiet week"** even after they mastered objectives (`motivation-1`); flashcards claim cards **"will come back when you need them"** while the SRS write is a no-op TODO (`lesson-2`); and a **retired "DAY STREAK" counter** ships live on the dashboard against the spec's explicit, non-negotiable no-streak decision (`motivation-2`). Each of these is a small edit and a large credibility risk.

3. **The mobile canvas — the primary canvas for this audience — is under-served.** The single most important action is repeatedly missing from the thumb zone or hidden: on the **first-login screen the primary "Begin your first lesson" CTA renders *behind* the fixed bottom nav** (`firstlogin-1`); the **lesson, exam, and progress surfaces have no bottom-anchored primary CTA at all** (`lesson-3`, `exam-16`, `progress-14`); the MotivatorCard sits bottom-centre **over** the nav (`motivation-5`). The shared `OptionButton` is **~51px tall with 15.5px text** (below the 54px/16px answer-option rule) — one component that degrades the lesson, exam, review, and funnel at once (`lesson-5`, `exam-10`, `review-4`, `funnel-5`). Tap targets under 44px and body text under 16px recur in nav tiles, chips, map cells, dismiss buttons, the syllabus tree, the code-lookup search, and the promo-code input (which also triggers iOS input-zoom).

4. **Every route's loading state is a spinner, not a content-shaped skeleton** — a flat violation of the skeletons-everywhere law, systemic because the shared `LoadingState` *is* a spinner and most routes lack a `loading.tsx` (`designsystem-6`, `firstlogin-5`, `lesson-8`, `progress-10`, `exam-14`, `review-3`, `tutor-misc-5`).

5. **Structural duplication and divergence.** The route that *actually powers the mock exam* (`LearningExamRunner`) is the **old pre-spec design**: its timer **flashes red near zero** (the exact bug spec 8.2 ordered removed), it shows **"180:00"** instead of `H:MM:SS`, it has **no question navigator, no flag-and-return, no blank-confirmation, and no CodeLookup** (the open-book tool is unreachable in the real sim) — 4 of the area's CRITICALs (`exam-1/2/3/4`). The Progress surface shows **two divergent readiness numbers** (`progress-1`) and an **ExamMap green-mark count computed differently from the grid it sits on** (`progress-2`). There are two markdown renderers, two `EmptyState` components, and a legacy **`/onboarding/plan` route that crashes** because it references the removed `all_access` (Career Pass) plan (`funnel-1`).

6. **Reduced-motion law and spec-fidelity gaps in navigation.** Several animated components (`ReturnGreeting`, `WeeklyAnchorCard` exit, MAP tile hover, `MotivatorCard`) ignore `prefers-reduced-motion`. Navigation swaps to desktop at **md (768px) instead of lg (1024px)** so tablets lose the bottom nav (`nav-1`); there's **no contextual mobile top bar / back affordance** (`nav-5`); the breadcrumb never truncates (`nav-3`); the CourseMap **summit can never light** (`nav-9`); and locked map nodes are **untappable on touch** (`nav-2`).

**The themes to internalize before fixing:** *one component, many wins* (the tone maps and `OptionButton` each fix a whole cluster); *the honesty moat is non-negotiable and cheap to honour*; *design for the 375px thumb first*; *skeletons not spinners, everywhere*; *every terminal screen needs a forward action*; and *consolidate the duplicates* (one exam runner, one readiness number, one EmptyState, one markdown renderer).

---

# 2. CRITICAL bugs (must fix)

Each of these breaks the experience, loses data, dead-ends the user, or violates the honesty moat. Grouped by area in journey order.

## CRITICAL — Landing / Marketing surfaces

#### [landing-1] Proof section claims "3,500+" questions, contradicting the audited 2,927 figure and the "independently audited" heading
*CRITICAL · honesty · canvas: both · confidence: high*

- **Where:** / (home) — src/app/(marketing)/page.tsx:220 (proof Stat array) under heading at :211-217
- **Problem:** The platform-proof section's heading states "Every question independently audited" yet the stat below shows an unverified, inflated count of "3,500+" unique questions. The honesty moat's only provable count is 2,927 original questions, independently audited, zero wrong answer keys. "3,500+" is both larger than the audited figure and uncited, and the section omits the strongest provable proof points (the 2,927 / zero-wrong-keys claim and "reviewed by a 1st-class chief power engineer").
- **Expected:** Per LEDGER honesty moat: state "2,927" original questions and add the "zero wrong answer keys / independently audited" proof; never an inflated or uncited superlative count.
- **Fix:** In page.tsx:220 change the stat value from '3,500+' to '2,927' with label 'Original questions, audited'. Replace or add a stat for 'Zero' / 'Wrong answer keys' (or '0' wrong keys), and consider a stat/line for 'Reviewed by a 1st-class chief power engineer'. Keep '227' lessons. Reconcile the heading copy so the numbers shown are exactly the audited ones.
- **Evidence:**
```
{ value: '3,500+', label: 'Unique questions', tone: 'default' as const },
```

## CRITICAL — The Funnel / Onboarding

#### [funnel-1] /onboarding/plan crashes — references removed all_access (Career Pass) plan
*CRITICAL · functional · canvas: both · confidence: high*

- **Where:** /onboarding/plan · src/app/(onboarding)/onboarding/plan/page.tsx:28 (+ redirect from src/modules/auth/actions.ts:216)
- **Problem:** The page builds `consumer = [byId('free'), byId('all_access'), byId('class_pass')]`. PRICING_PLANS only contains free/paper_pass/class_pass (verified — Career Pass/all_access was removed), so byId('all_access') returns undefined (the `!` only silences TypeScript). That undefined is mapped into <PlanCard plan={plan}/>, and PlanCard immediately reads `plan.priceCad` (plan-card.tsx:18), throwing 'Cannot read properties of undefined'. This route is still a live target: the legacy completeDiagnostic action redirect('/onboarding/plan') at auth/actions.ts:216 and JOURNEY_ROUTE.plan point here.
- **Expected:** No Career Pass / all_access anywhere in user-facing pricing (LEDGER: 'There is NO Career Pass'). The page must render real plans without crashing.
- **Fix:** In src/app/(onboarding)/onboarding/plan/page.tsx replace `const consumer = [byId('free'), byId('all_access'), byId('class_pass')]` with `const consumer = [byId('free'), byId('paper_pass'), byId('class_pass')]`. Better: redirect this legacy route to /onboarding like class/diagnostic do, since the live funnel is /onboarding. Also filter out any undefined before mapping into PlanCard as a guard.
- **Evidence:**
```
const consumer = [byId('free'), byId('all_access'), byId('class_pass')];
```

#### [funnel-2] Marketing-consent checkbox is pre-checked (dark pattern + CASL) and then ignored
*CRITICAL · honesty · canvas: both · confidence: high*

- **Where:** /onboarding (account step) · src/modules/onboarding/components/steps/email-step.tsx:38, :88-96; persistence in src/modules/onboarding/actions.ts:307-316
- **Problem:** The 'Email me my schedule and study tips' consent box defaults to checked (`useState(true)`). The LEDGER bans pre-checked opt-ins ('NO dark patterns ... no pre-checked upsells', Part 0.10 absolute), and Canadian CASL requires express (un-pre-checked) consent. Worse, the value is functionally dead: handleCreateAccount sends `consent`, createAccountSchema parses it, but createAccountFromFunnel never destructures or uses `consent` (it only writes profile + mastery, never email_subscribers), so checking the box records nothing.
- **Expected:** Consent unchecked by default; checking it must actually subscribe the learner (write email_subscribers with consent=true).
- **Fix:** Change email-step.tsx:38 to `React.useState(false)`. In createAccountFromFunnel, destructure `consent` and, when true, upsert an email_subscribers row (reuse the captureRevealEmail payload pattern: source 'onboarding_account', consent: true) so the opt-in is honored.
- **Evidence:**
```
const [consent, setConsent] = React.useState(true);
```

## CRITICAL — First-login & Auth

#### [firstlogin-1] Mobile primary CTA is hidden behind the fixed bottom nav
*CRITICAL · cross-canvas · canvas: mobile · confidence: high*

- **Where:** /learn first-login · src/app/(app)/learn/first-login-page.tsx:137-167 (CTA) vs src/components/shell/bottom-nav.tsx:64 (nav)
- **Problem:** The bottom-anchored 'Begin your first lesson →' CTA group is rendered with 'fixed bottom-0 left-0 right-0 z-20', but the AppShell always renders the mobile BottomNav with 'fixed inset-x-0 bottom-0 z-40 ... md:hidden'. Both occupy bottom-0; the nav (z-40, ~64px+safe-area tall) paints on top of the CTA (z-20). The primary button sits at the bottom of the CTA group, so on every phone (<768px) it is directly behind / overlapped by the Learn/Practice/Review/Tutor bar — the single most important action on the most important screen is obscured and likely untappable. The map's 'pb-40' clears the CTA but nothing offsets the CTA above the nav.
- **Expected:** On mobile the primary CTA must sit fully within the thumb zone ABOVE the bottom nav and be the topmost interactive layer. Per spec 1.3 it is the unmissable bottom-anchored action.
- **Fix:** Offset the fixed CTA wrapper to clear the bottom nav: change bottom positioning to sit above the ~56px nav + safe-area (e.g. style bottom: 'calc(56px + env(safe-area-inset-bottom))' or add 'bottom-[var(--bottom-nav-h)]'), and raise its z-index above the nav (z-50) OR hide the AppShell BottomNav on the first-login /learn state. Also extend the Zone C map bottom padding to clear BOTH the CTA and the nav so the last node is not occluded.
- **Evidence:**
```
first-login-page.tsx:138 `className="fixed bottom-0 left-0 right-0 z-20 px-5 pb-safe-bottom"` ; bottom-nav.tsx:64 `className="fixed inset-x-0 bottom-0 z-40 border-t border-border ... md:hidden"`
```

#### [firstlogin-2] Degraded 'no path yet / lessons being prepared' state is unimplemented — dead-end
*CRITICAL · state · canvas: both · confidence: high*

- **Where:** /learn first-login · src/app/(app)/learn/first-login-page.tsx:136 (mobile) and :197 (desktop)
- **Problem:** Both the mobile Zone B and the desktop left-rail Start-here card+button are guarded by `{firstObjectiveHref && ( ... )}` with no else branch. When getLearningOverview returns no path (catalog still seeding) — i.e. firstObjectiveHref is null — the entire next-step card and primary button vanish. The spec-required fallback (next-step card 'Your lessons are being prepared.' with body 'Your {className} path is almost ready...' and a primary button 'Explore the course map' linking to /courses) does not exist anywhere in the file. With no path, sections is also empty so the CourseMap is omitted too, leaving only a welcome header + a 0% ring + an empty 'Your path' header that reads '0 objectives ... stand between you and exam-ready.' There is no forward action — a dead-end screen, explicitly forbidden ('Never a blank screen').
- **Expected:** Spec 1.2 Empty/degraded: render the 'Your lessons are being prepared.' card with the className body copy and a 'Explore the course map' primary button linking to /courses. Never a blank/forward-less screen.
- **Fix:** Add an else branch for firstObjectiveHref === null in both layouts: render a feature Card with heading 'Your lessons are being prepared.' and body "Your {classLabel} path is almost ready. Check back shortly — we'll email you the moment it's live." plus a full-width primary Button (asChild Link href="/courses") labeled 'Explore the course map'. Keep it in the same sticky/left-rail slot as the normal CTA.
- **Evidence:**
```
first-login-page.tsx:136 `{firstObjectiveHref && (` and :197 `{firstObjectiveHref && (` — no fallback rendered when null
```

## CRITICAL — Motivation & dopamine system

#### [motivation-1] WeeklyAnchorCard fed hardcoded zeros — always shows "Quiet week"
*CRITICAL · honesty · canvas: both · confidence: high*

- **Where:** /learn — src/app/(app)/learn/page.tsx:99-106 (data) + src/components/learning/WeeklyAnchorCard.tsx:69
- **Problem:** The WeeklyAnchorCard is mounted with objectivesMastered={0}, daysStudied={0}, and readinessStart === readinessCurrent (both readiness.score). The card computes isQuietWeek = daysStudied === 0 && objectivesMastered === 0, which is therefore ALWAYS true, and readinessDelta is always 0. So every learner — including one who just mastered several objectives this week — sees "Quiet week — that happens. One session today gets the momentum back." This is a dishonest summary of real progress and breaks Part 4.8 ("Honest numbers only") and the honesty moat (4.0: nothing manufactured, real movement is celebrated).
- **Expected:** Per spec 4.8: header "This week"; body computed from real ISO-week data: "{objectivesMastered} objectives mastered · readiness {oldR}% → {newR}% · {reviewsDone} reviews kept sharp." Quiet-week copy only when the week truly had no activity.
- **Fix:** Compute real weekly metrics server-side (objectives mastered this ISO week, readiness at week start vs now from study_days + mastery deltas, reviews completed) and pass them in; do not pass literal zeros. Until real data exists, do NOT render the card rather than show a false "Quiet week" to active learners.
- **Evidence:**
```
learn/page.tsx: objectivesMastered={0} ... readinessStart={readiness.score} readinessCurrent={readiness.score} ... daysStudied={0}  |  WeeklyAnchorCard.tsx:69 `const isQuietWeek = daysStudied === 0 && objectivesMastered === 0;`
```

## CRITICAL — Progress visualization & dashboard

#### [progress-1] Two divergent readiness numbers on the Progress surface (ledger violation)
*CRITICAL · consistency · canvas: both · confidence: high*

- **Where:** /dashboard — src/modules/dashboard/study-plan.ts:62-65 (readinessPercent) + src/modules/dashboard/components/study-plan-card.tsx:21-23 vs src/app/(app)/dashboard/page.tsx:156,167 (overview.readiness.score)
- **Problem:** StudyPlanCard's ring shows readinessPercent = round(averageMastery / EXAM_READY_MASTERY * 100) labeled "{n}% to exam-ready", while the ExamMap header (page.tsx:156) and ReadinessTrajectory (page.tsx:167) show overview.readiness.score labeled "{n}% ready". These are two different formulas, so the same page presents two conflicting readiness percentages.
- **Expected:** Spec line 837: "This spec mandates one readiness definition everywhere ... No surface may show a second, divergent readiness number." Readiness must come from computeReadiness/getLearningOverview everywhere.
- **Fix:** Drive every readiness readout from overview.readiness.score (computeReadiness). Either pass overview.readiness.score into StudyPlanCard for its ring, or remove readinessPercent from StudyPlan and have the card consume the canonical score. Delete the averageMastery/EXAM_READY_MASTERY readiness formula so no second definition exists.
- **Evidence:**
```
study-plan.ts:62 `const readinessPercent = Math.max(0, Math.min(100, Math.round((averageMastery / EXAM_READY_MASTERY) * 100)))` ; study-plan-card.tsx:23 `label={`${plan.readinessPercent}% to exam-ready`}` ; page.tsx:156 `readinessPct={overview.readiness.score}`
```

## CRITICAL — Exam simulation

#### [exam-1] Mock exam (LearningExamRunner) timer flashes RED near zero — the exact bug spec 8.2 ordered removed
*CRITICAL · consistency · canvas: both · confidence: high*

- **Where:** /learn/mock/[paperId] · src/modules/learning/components/exam-runner.tsx:363-370 · LearningExamRunner active bar
- **Problem:** The mock timer turns red (text-danger) at ≤60s and is otherwise plain text-text — there is no calm→amber-at-15-min escalation, no 2-minute chip, and no one-time blank-clearing note. This is precisely the inverted/panic timer behavior spec 8.2 says to replace.
- **Expected:** Spec 8.2 + LEDGER: calm (>15 min) text-secondary; amber (text-warning) ≤15 min with a one-time note 'make sure every question has an answer (blanks count wrong)'; an amber '2 minutes' chip ≤2 min; NEVER red/danger, never flash. The standalone ExamRunner (exam-runner.tsx:228-273) already implements this — port it.
- **Fix:** Remove the `remaining <= 60 ? 'text-danger'` logic. Implement the same thresholds as the standalone runner: nearEnd = remaining <= 900 → text-warning + one-time amber note; twoMin = remaining <= 120 → amber chip (use Badge tone='partial', NOT 'amber'); never apply text-danger. Add a 'time left' micro label.
- **Evidence:**
```
className={cn('font-mono text-body font-semibold tabular-nums', remaining <= 60 ? 'text-danger' : 'text-text')}
```

#### [exam-2] Timer reads minutes:seconds (e.g. "180:00") instead of the required H:MM:SS — both runners
*CRITICAL · functional · canvas: both · confidence: high*

- **Where:** /exam src/app/(app)/exam/exam-runner.tsx:45-50 (formatClock) · /learn/mock src/modules/learning/components/exam-runner.tsx:67-71 (mmss)
- **Problem:** Both clock formatters output MM:SS with no hours field. For a real 3-hour mock (10800s) the timer displays '180:00' and counts down through impossible minute values — confusing and unlike the real exam paper clock.
- **Expected:** Spec 8.2: 'Format: H:MM:SS counting down from 3:00:00, tabular mono.'
- **Fix:** Replace both formatters with an H:MM:SS formatter: h = floor(s/3600); m = floor((s%3600)/60); sec = s%60; return `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`. Keep tabular-nums.
- **Evidence:**
```
formatClock: `const m = Math.floor(s / 60); ... return `${String(m).padStart(2,'0')}:${...}`;`  /  mmss: `const m = Math.floor(Math.max(0,total)/60); return `${m}:${String(s).padStart(2,'0')}`;`
```

#### [exam-3] CodeLookup (open-book tool) is unreachable in the mock/chapter exam — the actual exam sim has no reference tool
*CRITICAL · functional · canvas: both · confidence: high*

- **Where:** /learn/mock/[paperId] · src/modules/learning/components/exam-runner.tsx (entire active view, lines 354-422) · LearningExamRunner
- **Problem:** Per spec 8.1 the mock IS the exam simulator ('100 questions, 3 hours, SOPEEC-weighted, open-book for codes'). The LearningExamRunner never imports or renders <CodeLookup>, so there is no Code-lookup entry point anywhere in a mock. The open-book skill the sim is supposed to teach cannot be practised in the primary exam surface.
- **Expected:** Spec 8.4: CodeLookup 'available in the exam sim'; tool entry 'Code lookup' (book icon) in the exam bar. The standalone runner wires it (exam-runner.tsx:31, 100, 278-282, 429).
- **Fix:** Import CodeLookup into LearningExamRunner, add a codeLookupOpen state and a 'Code lookup' button (book icon) to the active bar, and render <CodeLookup open={codeLookupOpen} onClose={...} />. Timer keeps running while open.
- **Evidence:**
```
No `import { CodeLookup }` and no `Code lookup` button anywhere in exam-runner.tsx; the active bar only has '{answered}/{q.length} answered' + timer (lines 359-371).
```

#### [exam-4] Mock/chapter runner has no question navigator, no flag-and-return, and no blank-confirmation — renders 100 questions as one giant scroll
*CRITICAL · functional · canvas: both · confidence: high*

- **Where:** /learn/mock/[paperId] · src/modules/learning/components/exam-runner.tsx:379-419 · LearningExamRunner
- **Problem:** The mock runner maps every question into one long <ol> (no single-question canvas), has no navigator grid, no per-question flag toggle, and Submit fires immediately with no blank-warning dialog. Spec 8.3/8.5/8.6 explicitly state the mock/chapter runner LACKS these and must gain them. On a phone a 100-question scroll with no jump/flag/triage is unusable for the bank-the-easy-marks exam strategy.
- **Expected:** Spec 8.3 (navigator: answered=indigo/blank=grey/flagged=amber, sheet <1024px, rail ≥1024px), 8.5 (flag toggle + 'Review flagged ({n})'), 8.6 (blank-confirm dialog 'You've left {n} questions blank — and blanks count as wrong...'). 'One unified timed runner' (8.1 impl).
- **Fix:** Consolidate onto the standalone ExamRunner design (single-question canvas + navigator + flag + blank-confirm + CodeLookup), or port those features into LearningExamRunner. Add flagged Set state, a navigator (sheet on mobile / rail on desktop), and a blank-confirmation dialog before submit. Ideally delete the duplicate and make /learn/mock use the unified runner.
- **Evidence:**
```
`<ol className='flex flex-col gap-6'>{q.map(...)}` renders all questions; Submit button onClick={() => void submit()} with no blank check (lines 406-413); no `flagged` state, no navigator nav element.
```

## CRITICAL — Account / Billing / Checkout / Pricing

#### [account-1] Upgrade wall uses the banned word "unlock" (honesty-moat violation)
*CRITICAL · honesty · canvas: both · confidence: high*

- **Where:** /* paywall interstitial */ src/modules/payments/components/upgrade-wall.tsx:20,23 (UpgradeWall)
- **Problem:** The honesty moat (Part 0.10) bans "unlock" as a superlative-class word. The upgrade wall uses it twice in user-facing copy: the eyebrow "Upgrade to unlock" and the default body "Unlock it to study toward your ticket…".
- **Expected:** No banned words. Per LEDGER, banned list explicitly includes "unlock". Reframe to plain, honest language describing what the learner gets (e.g. eyebrow "Part of the full platform"; body "This is part of the full academy — get it to study toward your ticket with everything the platform offers.").
- **Fix:** In src/modules/payments/components/upgrade-wall.tsx remove both uses of "unlock": change the Eyebrow text (line 20) to e.g. "Part of the full platform" and the default reason string (line 23) to drop "Unlock it" in favour of "Get it to study…" or "Add this to study…". Also fix the doc-comment on line 6 for consistency.
- **Evidence:**
```
<Eyebrow>Upgrade to unlock</Eyebrow>  …  {reason ?? 'This is part of the full academy. Unlock it to study toward your ticket with everything the platform offers.'}
```

---

# 3. HIGH / MEDIUM / LOW bugs & polish — by area

## 3.1 Landing / Marketing surfaces

*3 HIGH · 8 MEDIUM · 7 LOW (CRITICALs for this area are in §2).*

**Area assessment:** The marketing surfaces are well-structured and mostly reduced-motion-safe, but carry one CRITICAL honesty-moat violation (the proof section advertises "3,500+" questions instead of the audited 2,927 figure, while the heading claims "independently audited") and a HIGH internal honesty contradiction on /founder ("built by a 1st-class chief who passed every paper" vs a build-log entry "studying for my own 3rd class"). There are real color-state bugs: the shared Stat component's tone mapping is inverted (tone="amber" renders indigo, tone="live" renders emerald), so the "65%" pass-mark stat renders in the action-accent indigo and "Live" renders emerald — and "live" is emerald across Badge+Stat although the ledger defines live as indigo. The email-capture button violates the loading-state law (disabled, no spinner). Plus AA contrast failure on the dark hero's fine print, off-token hero indigo (indigo-500/#6366f1 instead of accent #4f46e5), the signature gauge hidden on the primary mobile canvas, sub-44px footer tap targets, and an orphaned /founder route.

### HIGH

#### [landing-2] Founder page internally contradicts itself on the founder's credential (1st-class chief vs studying 3rd class)
*HIGH · honesty · canvas: both · confidence: medium*

- **Where:** /founder — src/app/(marketing)/founder/page.tsx:45-52 (hero h1 + lead) vs :33 (build-log entry); also hero copy at src/components/marketing/hero-entrance.tsx:60
- **Problem:** The /founder hero asserts the product is "Built by a 1st-class chief power engineer ... someone who has passed every paper," but the build-log card on the same page says "Studying for my own 3rd class." A 1st-class chief who has passed every paper would not be studying for a 3rd class. The home hero similarly says prep is "built by a 1st-class chief power engineer," while the moat's provable fact is only that content is "reviewed by a 1st-class chief power engineer."
- **Expected:** Honesty moat: only state provable facts. The verified fact is "reviewed by a 1st-class chief power engineer." Copy must not claim the builder personally passed every paper if the founder is studying for a 3rd class.
- **Fix:** Reconcile the claim across founder/page.tsx and hero-entrance.tsx to the provable form (e.g. 'reviewed by a 1st-class chief power engineer' / 'built by a working power engineer'). Remove 'passed every paper' unless verifiably true. (Copy rewrite is a separate task, but flag the factual contradiction now.)
- **Evidence:**
```
h1: "Built by a 1st-class chief power engineer" + "someone who has passed every paper" — vs UPDATES: "Studying for my own 3rd class" / "I'll share my real study sessions"
```

#### [landing-3] Email-capture submit button shows no spinner in its loading state (dimmed-button defect)
*HIGH · state · canvas: both · confidence: high*

- **Where:** / (home) email capture + reused elsewhere — src/modules/marketing/email-capture-form.tsx:81-83
- **Problem:** On submit the button is set disabled={pending} (so opacity-50 dims it) and the label swaps to 'Submitting…', but it does NOT use the Button's loading prop, so no Loader2/spinner renders. Part 0.6 explicitly: a loading button MUST show a spinner + present-continuous label; a dimmed button with no spinner is a defect. aria-busy is also not set.
- **Expected:** Loading state shows a 16px spinner left of a present-continuous label, button disabled, aria-busy=true (Part 0.6 Button spec).
- **Fix:** Change the button to use the canonical loading API: <Button type="submit" loading={pending} className="sm:shrink-0">{ctaLabel}</Button> (drop the manual disabled/ternary text — Button renders the spinner, disables itself, and sets aria-busy). Keep ctaLabel; the spinner + 'Submitting…'/present-continuous label come from Button.
- **Evidence:**
```
<Button type="submit" disabled={pending} className="sm:shrink-0">{pending ? 'Submitting…' : ctaLabel}</Button>
```

#### [landing-4] Stat tone mapping is inverted/mislabeled — "65%" pass-mark renders in the action-accent indigo
*HIGH · consistency · canvas: both · confidence: high*

- **Where:** src/components/ui/stat.tsx:15-19 (toneClass); used at src/app/(marketing)/page.tsx:146 and :221
- **Problem:** Stat's toneClass maps amber → 'text-accent' (indigo #4f46e5) and live → 'text-success' (emerald #059669). So on the proof cards the '65% SOPEEC pass mark' stat (tone:'amber') renders in INDIGO — the color reserved for the single next action — which misassigns the one-meaning color system. The token names also lie: a future author choosing tone='amber' gets indigo, tone='live' gets emerald.
- **Expected:** One meaning per color. A pass-mark threshold is not the 'next action', so it must not be indigo; amber tone must render amber (#d97706); live must render the live/now color (indigo per LEDGER).
- **Fix:** Fix stat.tsx toneClass to be semantically correct: amber → 'text-warning' (amber), live → 'text-accent' (indigo), success/earned → 'text-success', default → 'text-text'. Then re-pick tones in page.tsx: '65%' pass mark = neutral/default (or amber), 'Saved vs competitors' = success, 'Live' readiness = live(indigo). Update the StatProps tone union accordingly.
- **Evidence:**
```
const toneClass = { amber: 'text-accent', live: 'text-success', default: 'text-text' } as const;
```

### MEDIUM

#### [landing-5] "Live" state rendered emerald in Badge + Stat, but the ledger assigns live/now to indigo
*MEDIUM · consistency · canvas: both · confidence: medium*

- **Where:** src/components/ui/badge.tsx:15 (live tone) + src/components/ui/stat.tsx (live tone); surfaced at /founder founder/page.tsx:53 ("◉ LIVE BUILD LOG") and / page.tsx:221 ("Live · Readiness tracking")
- **Problem:** Badge tone='live' = 'text-success' (emerald) and Stat tone='live' = emerald. The DECISIONS LEDGER color system defines Indigo #4f46e5 as the one color for 'now/live', and Emerald only for earned/mastered/correct. The 'LIVE BUILD LOG' badge and the 'Live' readiness stat therefore use the earned-progress color for a live/now concept.
- **Expected:** Live/now indicators use indigo (the accent), not emerald (which means earned/correct).
- **Fix:** Decide one convention and apply everywhere: if 'live' must signal now per the ledger, repoint the Badge 'live' tone and Stat 'live' tone to indigo (accent/accent-soft). If a green 'indicator lamp' is an intentional exception, document it in the ledger; otherwise this is a cross-cutting color-state violation.
- **Evidence:**
```
live: 'border-success-border bg-success-soft text-success'
```

#### [landing-6] Dark hero fine print (slate-500 on #0F172A) fails WCAG AA contrast
*MEDIUM · accessibility · canvas: both · confidence: high*

- **Where:** Hero — src/components/marketing/hero-entrance.tsx:91 ("Free to begin · no card required.")
- **Problem:** The caption uses text-slate-500 (#64748b) at text-label (12px) on the #0F172A hero. Computed contrast ≈ 3.7:1, below the 4.5:1 AA minimum for normal-size text. The same 12px-on-dark muted ink is a recurring risk.
- **Expected:** AA contrast (≥4.5:1) on all normal text per Part 0.9.
- **Fix:** Raise the caption to at least text-slate-400 (#94a3b8 ≈ 5.9:1) or text-slate-300 on #0F172A; verify ≥4.5:1. Apply the same to any other slate-500 text on the dark hero.
- **Evidence:**
```
className="text-label text-slate-500" ... Free to begin · no card required.
```

#### [landing-7] Hero primary CTA and accents use raw indigo-500 (#6366f1) instead of the accent token #4f46e5
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** Hero — src/components/marketing/hero-entrance.tsx:74 (CTA bg-indigo-500/hover indigo-400), :50 (text-indigo-400 headline span), :37 (eyebrow indigo-300)
- **Problem:** The primary 'Begin your training' CTA is bg-indigo-500 (Tailwind #6366f1 = accent-bright/'mid', reserved for focus glow/highlights), not the canonical accent #4f46e5 (Tailwind indigo-600). Hover lightens to indigo-400 (the token rule is hover DARKENS to accent-hover #4338ca). The headline span and eyebrow also use raw indigo-300/400 palette rather than design tokens, so the brand accent is the wrong shade and drifts from globals.css tokens.
- **Expected:** The single primary action uses the accent token #4f46e5 with accent-hover #4338ca; highlights/glow use accent-bright. Use tokens, never raw hex/palette (Part 0.2).
- **Fix:** Repoint the hero CTA to the accent token (indigo-600/#4f46e5) with hover accent-hover (#4338ca); use the accent token for the headline highlight span. If a dark-surface variant is required, add token-based dark classes rather than Tailwind indigo-300/400/500. Consider reusing <Button> with a dark focus-offset variant instead of a hand-rolled link.
- **Evidence:**
```
className="...bg-indigo-500 px-6 ... hover:bg-indigo-400 focus-visible:ring-indigo-400..."
```

#### [landing-8] Signature HeroGauge is hidden below 1024px — absent on the primary mobile canvas and on tablet; hero is sparse on phones
*MEDIUM · cross-canvas · canvas: mobile · confidence: high*

- **Where:** Hero — src/app/(marketing)/page.tsx:96-98 (hidden lg:block) within the min-h-screen hero at :92-101
- **Problem:** The brand-signature pressure-gauge instrument is wrapped in `hidden lg:block`, so it never appears on mobile (<640px, the declared primary canvas) or tablet (640-1023px). On those canvases the hero is a single dark column of text inside a min-h-screen section, leaving large empty dark space and dropping the signature instrument exactly where most of the audience (phones in break rooms) will see it. (The gauge itself is correctly disclaimed as 'Illustrative sample / not a published stat' where shown.)
- **Expected:** Mobile is designed first with equal care; the signature instrument should have a mobile-appropriate placement, and the hero should not read as bare on 375px (Part 0.1).
- **Fix:** Render a scaled HeroGauge on mobile/tablet (e.g. below the CTAs, smaller size, keeping the 'Illustrative sample' chip) instead of hiding it; or restructure the mobile hero so the dark section is content-sized (drop min-h-screen on mobile) and doesn't leave a sparse void. Verify on 375px and at 768px.
- **Evidence:**
```
<div className="hidden lg:block"><HeroGauge value={95} /></div>
```

#### [landing-9] Footer links are 12px with no padding — tap targets far below 44px on mobile
*MEDIUM · accessibility · canvas: mobile · confidence: high*

- **Where:** Footer — src/components/shell/footer.tsx:8-22 (wrapper text-label; inline <Link>s with no min height/padding)
- **Problem:** The footer wrapper is text-label (12px) and the nav links (Courses/Pricing/Blog/Log in) are inline with only gap spacing and no vertical padding, so each tap target is roughly the 12px line height — well under the 44px minimum, and the muted 12px ink is small for body-level links on a phone.
- **Expected:** All interactive targets ≥44px; spacing between adjacent targets ≥8px (Part 0.1/0.9).
- **Fix:** Give each footer link block padding (e.g. inline-flex min-h-11 items-center px-1 py-2) and increase the link text to ≥14px; keep ≥8px gaps. Verify hit areas at 375px.
- **Evidence:**
```
<div className="...py-10 text-label text-text-muted"> ... <Link href="/courses" className="hover:text-text">Courses</Link>
```

#### [landing-10] /founder build-in-public page is orphaned — not linked from header nav or footer
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** Nav config src/components/shell/nav-config.ts:47-52 (MARKETING_NAV) and src/components/shell/footer.tsx:9-22; route exists at src/app/(marketing)/founder/page.tsx
- **Problem:** The founder build-in-public surface is a route but appears in neither MARKETING_NAV (Curriculum/Pricing/The Method/Blog) nor the footer link row, so users cannot reach it from anywhere on the site. CLAUDE.md §2 calls this a first-class trust surface; as built it is undiscoverable.
- **Expected:** Primary marketing surfaces are reachable from the global nav/footer.
- **Fix:** Add a link to /founder in MARKETING_NAV (e.g. label 'Build in public' or 'Founder') and/or the footer link list in footer.tsx. Confirm the mobile menu (which maps MARKETING_NAV) then exposes it too.
- **Evidence:**
```
MARKETING_NAV: Curriculum, Pricing, The Method (/#method), Blog — no /founder entry; footer links: Courses, Pricing, Blog, Log in
```

#### [landing-11] "POPULAR" badge on a pre-launch product is unprovable social proof
*MEDIUM · honesty · canvas: both · confidence: medium*

- **Where:** / (home) free→paid ladder — src/app/(marketing)/page.tsx:254 (<Badge tone="amber" mono>POPULAR</Badge>)
- **Problem:** The featured Paper Pass card carries a 'POPULAR' badge, but the site is pre-launch (email capture + 'coming soon' founder/blog). With no audience yet, 'POPULAR' is an invented popularity claim — the kind of unprovable social proof the honesty moat forbids. (Separately, the badge tone='amber' actually resolves to indigo, see the color-discipline finding.)
- **Expected:** No fabricated/unprovable claims or invented social proof (Part 0.10 dark-pattern rule).
- **Fix:** Replace 'POPULAR' with a provable label (e.g. 'Best value' only if defensible, or 'Recommended' framed as the team's recommendation, or remove the badge) until real usage data exists.
- **Evidence:**
```
{tier.featured && (<Badge tone="amber" mono>POPULAR</Badge>)}
```

#### [landing-12] Featured pricing card stacks three indigo focal points (badge, price, CTA)
*MEDIUM · consistency · canvas: both · confidence: medium*

- **Where:** / (home) ladder — src/app/(marketing)/page.tsx:253-266 (Badge tone="amber"→indigo, price text-accent, Button variant="amber"→indigo)
- **Problem:** On the featured Paper Pass card, the 'POPULAR' badge (tone amber renders indigo), the price (text-accent indigo) and the CTA (variant amber renders indigo via Button) are all indigo. The color system reserves indigo for the single next action; three competing indigo emphases on one card dilute the 'one accent = one next thing' discipline (the hero similarly stacks indigo chip + headline span + CTA).
- **Expected:** One indigo focal point per card/instrument region; secondary elements use neutral/text tokens (Part 0.2 discipline: 'if two things are indigo, one is wrong').
- **Fix:** Reduce indigo to the single CTA per card: render the price in text (default) ink and the badge in a neutral/success tone, leaving only the button indigo. Audit the hero for the same (e.g. keep only the CTA indigo).
- **Evidence:**
```
<Badge tone="amber" mono>POPULAR</Badge> ... <p className="font-mono text-readout font-bold text-accent"> ... <Button asChild variant={tier.featured ? 'amber' : 'ghost'} fullWidth>
```

### LOW

#### [landing-13] Incumbent anchor "$600+ per paper" is hardcoded in the contrast card instead of using the pricing constant
*LOW · consistency · canvas: both · confidence: high*

- **Where:** / (home) them-vs-us card — src/app/(marketing)/page.tsx:118
- **Problem:** The 'old way' card hardcodes '$600+ per paper' as a string, while the honest-math section (page.tsx:189) correctly interpolates INCUMBENT_PRICE_PER_PAPER_CAD. If the anchor constant changes, this line silently drifts and the two figures disagree.
- **Expected:** Honesty anchors come from the single source (INCUMBENT_PRICE_PER_PAPER_CAD), never hardcoded.
- **Fix:** Replace the literal with the constant: `$${INCUMBENT_PRICE_PER_PAPER_CAD}+ per paper — with no teaching included` (it is already imported in this file).
- **Evidence:**
```
<li>$600+ per paper — with no teaching included</li>
```

#### [landing-14] Hero entrance animation uses off-ledger ease and duration
*LOW · interaction · canvas: both · confidence: high*

- **Where:** Hero — src/components/marketing/hero-entrance.tsx:22 (FADE_UP transition)
- **Problem:** The hero fade-up uses ease [0.2, 0.6, 0.2, 1] and duration 0.55s, neither of which is in the motion system (standard EASE is [0.2, 0.8, 0.2, 1]; durations are fast .14 / base .22 / slow .42s). Reduced-motion is handled correctly (empty variants → final state), but the timing values are off-token.
- **Expected:** Motion uses the named EASE [0.2,0.8,0.2,1] and the fast/base/slow duration tokens (Part 0.5).
- **Fix:** Change the ease to [0.2, 0.8, 0.2, 1] and the duration to 0.42 (slow) for the hero reveal, so it matches the shared motion tokens.
- **Evidence:**
```
transition: { delay: i * 0.1, duration: 0.55, ease: [0.2, 0.6, 0.2, 1] }
```

#### [landing-15] display-1 type scale never drops below 40px — hero h1 is oversized on 375px vs the 28px mobile spec
*LOW · visual · canvas: mobile · confidence: medium*

- **Where:** tailwind.config.ts:69 ('display-1': clamp(40px,6vw,64px)); consumed by hero-entrance.tsx:47 and founder/page.tsx:45
- **Problem:** The type scale defines Display-1 (mobile) at 28px/1.15 and desktop 40px/1.1, but the implemented utility is clamp(40px,6vw,64px) — a 40px floor on mobile and a 64px ceiling on desktop. The hero h1 is therefore ~40px on a 375px phone (vs the spec's 28px), forcing more wrapping/visual weight than designed.
- **Expected:** Display-1 = 28px mobile / 40px desktop (Part 0.3 type scale).
- **Fix:** Adjust the display-1 token toward the spec, e.g. clamp(28px, 6vw, 40px), and verify the hero/founder headlines on 375px and 1280px. (display-2 clamp(28px..40px) likewise exceeds the 22px mobile spec — review together.)
- **Evidence:**
```
'display-1': ['clamp(40px,6vw,64px)', { lineHeight: '1.04', letterSpacing: '-0.02em' }]
```

#### [landing-16] SectionHeading titles use font-bold (700) instead of the serif-600 headline weight
*LOW · consistency · canvas: both · confidence: high*

- **Where:** src/components/ui/section-heading.tsx:33; affects method/proof/ladder/email headings on / and the blog/founder section headings
- **Problem:** SectionHeading renders the title with `font-bold` (700). Headlines inherit serif via the global h1-h6 rule (so family is correct), but the spec specifies serif weight 600 for Display headlines; 700 makes these section titles heavier than the hero/contrast headings which use font-semibold.
- **Expected:** Display headlines = serif 600 (Part 0.3).
- **Fix:** Change font-bold to font-semibold in section-heading.tsx:33 so all section titles match the 600 headline weight.
- **Evidence:**
```
<Tag className="text-display-2 font-bold text-text">{title}</Tag>
```

#### [landing-17] Footer has no Terms/Privacy links
*LOW · functional · canvas: both · confidence: high*

- **Where:** Footer — src/components/shell/footer.tsx:9-22
- **Problem:** The footer links to Courses/Pricing/Blog/Log in and the 'not affiliated' line, but there are no Terms of Service or Privacy Policy links. CLAUDE.md §11 lists ToS/Privacy as required before launch; their absence from the global footer is a compliance gap.
- **Expected:** A persistent footer route to ToS and Privacy (PIPEDA) per CLAUDE.md §11/§5.19.
- **Fix:** Add Terms and Privacy links to the footer link row once those pages exist (note as a known gap if the legal pages are not yet built).
- **Evidence:**
```
footer links: Courses, Pricing, Blog, Log in — no /terms or /privacy
```

#### [landing-18] Founder "follow along" CTA uses an amber (watch-out) Callout for a positive message
*LOW · consistency · canvas: both · confidence: medium*

- **Where:** /founder — src/app/(marketing)/founder/page.tsx:81 (<Callout tone="amber">)
- **Problem:** A friendly 'Want to follow along? Start free…' CTA is wrapped in a Callout tone='amber'. Amber in the color system means needs-work / watch-out / misconception; using it for a neutral-positive promo CTA misapplies the instructive-warning color.
- **Expected:** Amber callouts are for watch-outs/misconceptions/honesty notes; a positive CTA should use info (indigo-soft) or neutral.
- **Fix:** Change the Callout tone to 'info' (or use a plain Card) for the follow-along CTA in founder/page.tsx:81. Verify the rendered amber styling there matches the Callout tone meaning.
- **Evidence:**
```
<Callout tone="amber" className="flex flex-col gap-4 ..."> ... Want to follow along? Start free ...
```

#### [landing-19] Hero illustrative gauge is fixed at value=95 (residual implied-readiness risk, desktop-only)
*LOW · honesty · canvas: desktop · confidence: low*

- **Where:** / (home) — src/app/(marketing)/page.tsx:97 (<HeroGauge value={95} />); component src/components/marketing/hero-gauge.tsx:18,39-45
- **Problem:** The hero gauge reads 95 (emerald 'good' zone). It is well-mitigated — an 'Illustrative sample' chip, label 'Exam-ready (illustrative)', and caption 'Sample figure, not a published stat' — so it is not a moat violation as built. Residual risk: a near-perfect 95 still visually implies an outcome, and because the gauge is desktop-only (hidden <lg) the disclaimers never reach mobile users at all.
- **Expected:** Illustrative instruments must read clearly as samples and not imply an unearned pass-rate/readiness (Part 0.10).
- **Fix:** Optional polish: use a more obviously mid/representative value (e.g. 72) to reduce 'perfect score' implication while keeping the disclaimers; or, if the gauge becomes visible on mobile (see cross-canvas finding), ensure the 'Illustrative sample' chip + caption travel with it. No change strictly required given current disclaimers.
- **Evidence:**
```
<HeroGauge value={95} /> ; chip 'Illustrative sample' ; caption 'Sample figure, not a published stat.'
```

## 3.2 The Funnel / Onboarding

*4 HIGH · 8 MEDIUM · 6 LOW (CRITICALs for this area are in §2).*

**Area assessment:** The live anonymous-first funnel (/onboarding) is coherent and mostly honest: it reads PRICES_CAD correctly (4th $399 / 3rd $449), shows the "ACCESS UNTIL YOU PASS" framing, has no Career Pass, uses "the Chief", and the analyzing step is a finite 3.5s beat, not a forever spinner. However there are serious defects. CRITICAL: the legacy /onboarding/plan route (still a live redirect target after the legacy diagnostic) looks up a removed `all_access` Career Pass plan and will throw at render; and the account step pre-checks the marketing-consent box (dark-pattern + CASL) while never actually persisting that consent. HIGH: form errors are not announced (no role=alert), teaching feedback is rendered at 11px, answer options are ~47px (below the 54px rule), and the chosen paper + study pace are silently dropped at account creation. The progress indicator is also inconsistent — the animated rail/counter only exists for steps 1–3, the analyzing screen shows no step number at all, and steps 5–7 are bespoke text with no progress bar. Several color-state and mobile-ergonomics issues round it out.

### HIGH

#### [funnel-3] Form errors are not announced to screen readers (no role=alert)
*HIGH · accessibility · canvas: both · confidence: high*

- **Where:** All funnel inputs · src/components/ui/input.tsx:54-58 (consumed by email-step.tsx email field, exam-select name)
- **Problem:** The Input error is rendered as `<p id={errorId} className="text-label text-danger">{error}</p>` with no role=alert / aria-live. It is linked via aria-describedby, but a dynamically-appearing error after a failed submit (e.g. the account-creation accountError surfaced on the email field) is not announced unless focus happens to be on that input. The LEDGER A11y rule requires 'errors via role=alert'.
- **Expected:** Validation/submit errors announced live via role=alert (or aria-live=assertive) on appearance.
- **Fix:** Add `role="alert"` to the error <p> in input.tsx:54-58. Since this is shared, confirm no double-announcement elsewhere; alternatively wrap the email-step account error in its own role=alert region above the form.
- **Evidence:**
```
{error && (
  <p id={errorId} className="text-label text-danger">
    {error}
  </p>
)}
```

#### [funnel-4] Diagnostic/hook teaching feedback rendered at 11px (text-label)
*HIGH · visual · canvas: both · confidence: high*

- **Where:** /onboarding hook + calibrate · src/modules/onboarding/components/steps/hook-question-step.tsx:114-123 and calibrate-step.tsx:168-178
- **Problem:** The 'Why the correct answer is right' / 'Why your choice is a common mistake' explanation paragraphs use `text-label`, which is defined as 11px (tailwind.config.ts:86). This is substantive teaching content (the core value of the hook/diagnostic) shown at 11px in text-text-secondary — well under the LEDGER 'Body >=16px' rule and a real readability/contrast problem on phones.
- **Expected:** Reading/teaching copy at >=16px (text-body).
- **Fix:** Change the explanation and distractor-note paragraphs in hook-question-step.tsx (lines 114, 120) and calibrate-step.tsx (lines 168, 174) from `text-label` to `text-body` (or `text-body-sm` 14px at minimum). Reserve text-label (11px) for eyebrows/meta only.
- **Evidence:**
```
<p className="text-label text-text-secondary"><span className="font-semibold text-text">Why the correct answer is right: </span>{question.explanation}</p>
```

#### [funnel-5] Answer options are ~47px tall — below the 54px answer-option minimum
*HIGH · accessibility · canvas: mobile · confidence: high*

- **Where:** /onboarding hook + calibrate · src/components/ui/option-button.tsx:22
- **Problem:** OptionButton uses `px-4 py-3.5 text-[15.5px] leading-snug` with no min-height. py-3.5 (14px each side) + ~17px line box ≈ 45–47px tall. The LEDGER requires 'answer options >=54px tall'. These are the diagnostic/hook answer choices a learner taps repeatedly on a phone between shifts.
- **Expected:** Answer options >=54px tall.
- **Fix:** Add a `min-h-[54px]` (and keep items-center for vertical centering, or items-start with enough padding) to optionButtonVariants base in option-button.tsx:22, e.g. add `min-h-[54px] items-center`. Verify multi-line options still meet 54px.
- **Evidence:**
```
'flex w-full items-start gap-3 rounded-md border px-4 py-3.5 text-left font-sans text-[15.5px] leading-snug ...'
```

#### [funnel-6] Selected paper and chosen study pace are never saved to the profile
*HIGH · functional · canvas: both · confidence: high*

- **Where:** /onboarding account creation · src/modules/onboarding/components/onboarding-flow.tsx:154-161 (and createAccountSchema has no paper field)
- **Problem:** The funnel is 'paper-first' (engineers pick 4A/4B/3A1/etc.) and lets them set a pace via the reveal slider, but handleCreateAccount only sets firstName/targetClass/targetDate/diagnostic/consent. `paperCode` (the specific paper) and `hoursPerWeek` (pace) are never added to the FormData and createAccountSchema has no paperCode field, so both are discarded. The learner's exact paper selection and pacing — heavily emphasized through the whole funnel — do not reach /learn.
- **Expected:** The selected paper (and a derived study_pace) persist to the profile so the post-funnel experience matches what was promised.
- **Fix:** Add the paper to the account payload (extend createAccountSchema + profiles with a target_paper column, or at minimum persist it) and map hoursPerWeek to a Pace and send it as `pace` in handleCreateAccount; have createAccountFromFunnel write study_pace (it already reads `pace` from the schema but the client never sends it).
- **Evidence:**
```
if (targetClass) form.set('targetClass', targetClass);
form.set('targetDate', targetDate);
form.set('diagnostic', diagnosticRaw);
// no form.set('paper', ...) and no form.set('pace', ...)
```

### MEDIUM

#### [funnel-7] /onboarding/plan shows 'Step 3 of 3' — inconsistent with the 7-step funnel
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** /onboarding/plan · src/app/(onboarding)/onboarding/plan/page.tsx:33
- **Problem:** This legacy plan page renders a 'Step 3 of 3' counter and a 100% ProgressBar, contradicting the live funnel's 'Step N of 7' progression. If a learner reaches it (legacy diagnostic redirect), the step model visibly conflicts with the rest of onboarding.
- **Expected:** One consistent progress model across onboarding; legacy routes should fold into /onboarding.
- **Fix:** Redirect /onboarding/plan to /onboarding (matching class/diagnostic redirects). If kept, remove the 'Step 3 of 3' counter or align it to the 7-step model.
- **Evidence:**
```
<p className="font-mono text-label uppercase tracking-label text-text-muted">Step 3 of 3</p>
```

#### [funnel-8] Progress rail/counter is inconsistent across the funnel; step 4 number never appears
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** /onboarding · step-shell.tsx:74-95 vs analyzing-step.tsx (no shell), reveal-step.tsx:66, price-step.tsx:60, email-step.tsx:61
- **Problem:** Steps 1–3 (exam-select/hook/calibrate) render inside StepShell with the animated progress rail + 'N / 7' counter + role=progressbar. The analyzing screen renders outside StepShell with NO step number at all, and reveal/price/email render bespoke '<p>Step 5/6/7 of 7</p>' text with no progress bar and no progressbar role. Net effect: the visible step sequence is 1, 2, 3, (blank on analyzing), 5, 6, 7 — step 4 is never shown — and the animated rail/semantics vanish after step 3.
- **Expected:** A single consistent progress indicator (rail + counter + role=progressbar) on every funnel screen, numbered 1..7 with no gaps.
- **Fix:** Render analyzing, reveal, price, and email inside StepShell (or a shared shell) so all seven screens share the same rail/counter/aria. Give analyzing stepIndex 4, reveal 5, price 6, email 7.
- **Evidence:**
```
<p className="font-mono text-label uppercase tracking-label text-accent">Step 5 of 7 · Your path</p>  // reveal-step.tsx — plain text, no rail
```

#### [funnel-9] Analyzing wave uses off-palette violet/indigo, not the one accent
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** /onboarding analyzing · src/modules/onboarding/components/steps/analyzing-step.tsx:73,78
- **Problem:** The wave track uses `bg-indigo-100` (hardcoded Tailwind palette) and the moving bar uses `linear-gradient(to right, #818cf8, #7c3aed, #818cf8)`. #7c3aed is violet-600 and #818cf8 is indigo-400 — neither is the single accent indigo (#4f46e5) defined in tokens. The LEDGER mandates one accent meaning everywhere and pulling colors from tokens, not hardcoded hexes.
- **Expected:** Indigo accent from design tokens (var(--color-accent)) for the in-progress/processing animation; no raw hex or palette classes.
- **Fix:** Replace bg-indigo-100 with a token surface (e.g. bg-accent-soft) and the gradient hexes with the accent token (e.g. a gradient built from var(--color-accent)). Remove #7c3aed entirely.
- **Evidence:**
```
background: 'linear-gradient(to right, #818cf8, #7c3aed, #818cf8)',
```

#### [funnel-10] Reveal pacing callout uses amber (needs-work color) for neutral/positive info
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** /onboarding reveal · src/modules/onboarding/components/steps/reveal-step.tsx:141
- **Problem:** The live 'exam-ready in approximately N weeks · Your target exam date: ...' callout uses `<Callout tone="amber">`. Per the color-state system amber = needs-work / below pass line / instructive warning. This is neutral/encouraging information about the plan, not a warning — amber here misuses the one-meaning-everywhere color system (contrast it with class-date-step.tsx which correctly uses amber for the impossible-date warning and 'live' for an OK date).
- **Expected:** Neutral/positive plan info uses 'live' (indigo) or a neutral tone; amber reserved for needs-work/timing warnings.
- **Fix:** Change the reveal pacing Callout tone from 'amber' to 'live' (or neutral) in reveal-step.tsx:141.
- **Evidence:**
```
<Callout tone="amber" role="status" aria-live="polite">At {hoursPerWeek} hrs/week — exam-ready in approximately ...
```

#### [funnel-11] Custom radiogroups (paper select, pace presets) lack roving tabindex / arrow-key support
*MEDIUM · accessibility · canvas: both · confidence: high*

- **Where:** /onboarding exam-select + reveal · exam-select-step.tsx:89-135, reveal-step.tsx:98-118
- **Problem:** Both groups declare role=radiogroup with role=radio buttons but are hand-rolled (not the canonical OptionGroup, which implements WAI-ARIA roving tabindex, arrow-key nav, Home/End, selection-follows-focus). As built, every paper/pace radio is its own Tab stop and arrow keys do nothing — the wrong keyboard model for a radiogroup. The app already has the correct primitive (OptionGroup) used in hook/calibrate.
- **Expected:** Radiogroups use roving tabindex (one tab stop) with arrow-key selection, per the LEDGER 'roving-tabindex radiogroups for option sets'.
- **Fix:** Wrap the paper cards (exam-select) and the pace preset cards (reveal) in OptionGroup, or replicate its roving-tabindex/arrow-key logic. At minimum apply roving tabIndex so the group is a single tab stop.
- **Evidence:**
```
<div role="radiogroup" aria-label={`${cls} class papers`} className="flex flex-col gap-2"> ... <motion.button role="radio" ...> // no roving tabindex / onKeyDown
```

#### [funnel-12] Onboarding layout vertically centers content — tall steps can clip off the top with no scroll
*MEDIUM · visual · canvas: mobile · confidence: medium*

- **Where:** src/app/(onboarding)/layout.tsx:10
- **Problem:** The layout is `min-h-dvh flex flex-col items-center justify-center`. When a step is taller than the viewport (e.g. price with two stacked cards + the -top-3 badge, or calibrate with an option list + feedback) at 375px, `justify-center` on an overflowing flex container pushes content above the scroll origin in many browsers, making the top (logo, headline, first card) unreachable.
- **Expected:** Tall steps remain fully scrollable from the top on small screens.
- **Fix:** Change justify-center to a top-aligned/auto-margin pattern that still centers short content, e.g. use `justify-start` with `my-auto` on the inner wrapper, or `min-h-dvh py-... overflow-y-auto` without forcing center. Verify the price step at 375px scrolls to reveal both cards fully.
- **Evidence:**
```
<main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
```

#### [funnel-13] Primary CTAs are not bottom-anchored/sticky on mobile
*MEDIUM · interaction · canvas: mobile · confidence: medium*

- **Where:** /onboarding all steps · step-shell.tsx:108-115 (and reveal/price/email inline buttons)
- **Problem:** StepShell's footer comment claims 'Bottom-anchored action region (Fitts's Law)' but the footer is rendered in normal flow with just `mt-1` — it is not position:sticky/fixed. reveal/price/email put their primary button at the end of long content too. On tall steps the primary action sits below the fold, contrary to the LEDGER mobile rule (bottom-anchored full-width primary CTA in the thumb zone).
- **Expected:** On <640px the primary CTA is bottom-anchored/sticky and full-width in the thumb zone.
- **Fix:** Make the StepShell footer `sticky bottom-0` with a bg-to-transparent gradient mask on mobile (sm:static for desktop), and route reveal/price/email primary buttons through the same footer slot so they inherit the anchoring.
- **Evidence:**
```
{footer && (<motion.div ... className="mt-1 flex flex-col gap-3">{footer}</motion.div>)}
```

#### [funnel-14] Reveal route requires horizontal scroll on mobile with 9px truncated labels
*MEDIUM · visual · canvas: mobile · confidence: medium*

- **Where:** /onboarding reveal · src/modules/onboarding/components/steps/reveal-step.tsx:171-278
- **Problem:** HorizontalRoute lays nodes at 88px spacing + 44px pad; for a typical class with ~8+ chapters SVG_W >> 375px, so the 'peak' path visual is inside an overflow-x-auto strip the learner must scroll sideways, and the L→R draw animation runs partly off-screen. Chapter labels are fontSize 9 and truncated to 11 chars + ellipsis — effectively unreadable on a phone. The whole SVG is also aria-hidden, so non-sighted users get only the '{n} chapters · {m} objectives' caption.
- **Expected:** The path hero reads on a 375px screen without sideways scrolling and with legible labels (the spec's PathViz was a vertical, thumb-first spine for exactly this reason).
- **Fix:** On mobile render the route vertically (reuse the vertical PathViz spine pattern) or wrap/scale the horizontal route to fit width; raise label font-size to >=11px and avoid 11-char truncation, or show full chapter names in an accompanying list.
- **Evidence:**
```
const label = rawLabel.length > 12 ? rawLabel.slice(0, 11) + '…' : rawLabel; ... fontSize={9}
```

### LOW

#### [funnel-15] Steps 5–7 have no exit animation — motion snaps mid-funnel
*LOW · interaction · canvas: both · confidence: high*

- **Where:** /onboarding · reveal-step.tsx:59-63, price-step.tsx:53-57, email-step.tsx:54-58
- **Problem:** These three screens are motion.sections with initial/animate but no `exit` variant, while they live inside the orchestrator's <AnimatePresence mode="wait">. Steps 1–3 (StepShell) define an exit (rise+fade). So transitions out of reveal/price/email snap instantly, inconsistent with the calm exit used earlier in the same flow.
- **Expected:** Consistent enter/exit motion across all funnel steps, all reduced-motion gated.
- **Fix:** Give reveal/price/email an `exit` matching stepVariants.exit (opacity 0, y:-10, 0.22s), gated on reduced motion — or render them through StepShell so they inherit it.
- **Evidence:**
```
<motion.section initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-7">  // no exit
```

#### [funnel-16] Orphaned funnel step components left in the tree (welcome/persona/class-date/path-viz)
*LOW · consistency · canvas: n/a · confidence: high*

- **Where:** src/modules/onboarding/components/steps/welcome-step.tsx, persona-step.tsx, class-date-step.tsx; components/path-viz.tsx
- **Problem:** onboarding-flow.tsx only imports ExamSelect/Hook/Calibrate/Analyzing/Reveal/Price/Email. WelcomeStep, PersonaStep, ClassDateStep, and PathViz are not used by the live flow (the reveal uses an inline HorizontalRoute, not PathViz). Dead components drift from the shipped design (e.g. PathViz is the vertical spine the spec actually wanted) and invite accidental reuse/confusion.
- **Expected:** Components in the funnel module reflect what ships; obsolete steps removed or clearly marked.
- **Fix:** Delete the unused step components (welcome/persona/class-date) and path-viz.tsx, or, for PathViz, adopt it for the mobile reveal route per the horizontal-scroll finding above.
- **Evidence:**
```
onboarding-flow.tsx imports: ExamSelectStep, HookQuestionStep, CalibrateStep, AnalyzingStep, RevealStep, PriceStep, EmailStep — no WelcomeStep/PersonaStep/ClassDateStep/PathViz
```

#### [funnel-17] Paper Pass feature claims 'open-book' simulator — not in the spec's verified facts
*LOW · honesty · canvas: both · confidence: medium*

- **Where:** /onboarding price · src/modules/onboarding/components/steps/price-step.tsx:31
- **Problem:** The Paper Pass feature list says 'Full exam simulation — 100 questions, real SOPEEC weighting, open-book'. The LEDGER's verified simulator fact is '100-question/3-hour SOPEEC-weighted simulator' with 'blanks wrong, no feedback until submit' — 'open-book' is not an established/verified attribute and reads as an unverified product claim.
- **Expected:** Only state verified facts about the simulator (100 questions, 3 hours, SOPEEC weighting).
- **Fix:** Replace 'open-book' with a verified attribute (e.g. '3-hour timed, no feedback until you submit') in price-step.tsx:31, or drop it.
- **Evidence:**
```
'Full exam simulation — 100 questions, real SOPEEC weighting, open-book',
```

#### [funnel-18] Free plan lists 'Take the placement diagnostic' after it has already been completed
*LOW · copy · canvas: both · confidence: medium*

- **Where:** /onboarding price · src/modules/onboarding/components/steps/price-step.tsx:25
- **Problem:** By the price step the learner has already finished the diagnostic (calibrate + analyzing). Listing 'Take the placement diagnostic' as a future Free benefit is stale/confusing copy.
- **Expected:** Free-tier benefits should reflect what's still ahead (first lesson, full path view), not a step already done.
- **Fix:** Replace 'Take the placement diagnostic' with an accurate free benefit (e.g. 'Your readiness score from today's diagnostic') in price-step.tsx FREE_FEATURES.
- **Evidence:**
```
const FREE_FEATURES = ['Your first lesson — free','See your full learning path','Take the placement diagnostic'] as const;
```

#### [funnel-19] Analyzing step uses a fixed 3.5s 'Analyzing your diagnostic' delay though the diagnostic doesn't shape the path
*LOW · honesty · canvas: both · confidence: medium*

- **Where:** /onboarding analyzing · src/modules/onboarding/components/steps/analyzing-step.tsx:32-37
- **Problem:** The screen shows 'Analyzing your diagnostic…' on a fixed 3500ms timer, while onboarding-flow's own comment states 'Diagnostic scores DO NOT affect the path ... it creates investment.' A timed pseudo-analysis that doesn't drive the path borders on a fabricated-process pattern. (It does compute a readiness baseline, and reduced-motion skips straight to the result, which mitigates it.)
- **Expected:** Processing copy/duration should reflect real work; avoid manufactured wait framed as analysis.
- **Fix:** Either shorten/remove the artificial timer (transition as soon as reveal data is ready) or soften the copy to be honest about what's happening (e.g. 'Building your path…'), keeping the reduced-motion instant path.
- **Evidence:**
```
const t = setTimeout(() => setPhase('result'), 3500);
```

#### [funnel-20] Analyzing result CTA is not full-width/bottom-anchored, unlike every other step button
*LOW · interaction · canvas: mobile · confidence: high*

- **Where:** /onboarding analyzing · src/modules/onboarding/components/steps/analyzing-step.tsx:137-139
- **Problem:** Every other funnel primary uses `size="lg" fullWidth`. The analyzing 'See your path →' button is a default-size (h-12/48px), non-full-width, centered button — inconsistent sizing and not in the thumb zone on mobile.
- **Expected:** Consistent primary CTA treatment (size lg, full-width on mobile) across the funnel.
- **Fix:** Add `size="lg" fullWidth` to the Button in ResultPhase (analyzing-step.tsx:137).
- **Evidence:**
```
<Button size="lg" onClick={onDone}>See your path →</Button>  // missing fullWidth
```

## 3.3 First-login & Auth

*3 HIGH · 4 MEDIUM · 4 LOW (CRITICALs for this area are in §2).*

**Area assessment:** The auth surfaces are solid (labeled inputs at 16px, focus-visible rings, magic-link fallback, correct post-auth redirect to /academy, rate limiting). The first-login /learn screen implements the three core feelings well (welcome, ReadinessRing with summit tick + PASS label + climb line, single bottom-anchored CTA with a one-shot pulse, finite-credential line, stops counter). However it has two showstoppers on the PRIMARY (mobile) canvas: (1) the bottom-anchored "Begin your first lesson" CTA is fixed at z-20 directly underneath the AppShell's z-40 fixed bottom nav, so the single most important action in the product is obscured by the nav on phones; and (2) the spec-required "no path yet / lessons being prepared" degraded state is entirely unimplemented — when there is no resume pointer the CTA group is silently dropped, producing a dead-end with no forward action ("Never a blank screen" is violated). Additional significant gaps: the 640–1023px tablet two-column/MAP-grid behavior is missing (the screen stays single-column CLIMB up to 1024px), the dismissible independence/honesty footer is absent, the route loading state is a spinner instead of a content-shaped skeleton, and the finite-credential line labels chapters as "units".

### HIGH

#### [firstlogin-3] Tablet (640–1023px) layout wrong: stays single-column CLIMB with bottom-anchored CTA
*HIGH · cross-canvas · canvas: both · confidence: high*

- **Where:** /learn first-login · src/app/(app)/learn/first-login-page.tsx:73 (mobile wrapper), :130 (view=climb), :171 (desktop wrapper), :233 (view=map)
- **Problem:** The component only splits at the lg breakpoint (1024px): the mobile single-column CLIMB layout renders for everything <1024px ('flex flex-col lg:hidden') and passes view="climb"; the desktop two-column/MAP layout is 'hidden ... lg:block'. Spec 1.5 requires that at 640–1023px the screen is TWO columns (narrower left rail, ring 180px), the CourseMap is the MAP grid (3-up at 768px), and the primary button is NOT bottom-anchored (it sits in the left rail). At exactly 768px the current build shows the phone CLIMB spine with a floating bottom CTA — the wrong canvas. CourseMap is also served view="climb" up to 1023px when spec says MAP at ≥640px.
- **Expected:** 640–1023px: two-column layout, ring 180px, CourseMap MAP view (≥3 tiles/row), Start-here card + button in the (sticky) left rail, not bottom-anchored. Spec 1.5.
- **Fix:** Introduce the spec breakpoints: render CLIMB + bottom-anchored CTA only below sm (640px), and render the two-column MAP layout from sm upward with a narrower left rail until lg (e.g. base two columns with w-[38%] rail, ring size responsive 180→220). Switch CourseMap view to 'map' at ≥640px. Drop the bottom-anchored CTA at ≥640px in favour of the left-rail button.
- **Evidence:**
```
first-login-page.tsx:73 `<div className="flex flex-col lg:hidden">` ; :130 `<CourseMap sections={sections} summitLabel={summitLabel} view="climb" />` ; :171 `className="hidden pb-16 pt-8 lg:block"`
```

#### [firstlogin-4] Dismissible independence/honesty footer missing from first login
*HIGH · honesty · canvas: both · confidence: high*

- **Where:** /learn first-login · src/app/(app)/learn/first-login-page.tsx (entire component — no footer)
- **Problem:** Spec 1.2 requires a first-login-only, dismissible orientation/honesty footer: "You're studying toward the {paperOrClassLabel} exam. We're independent — not affiliated with SOPEEC, ABSA, or any provincial authority. Your readiness number is our honest prediction, not a promise." This string does not appear in FirstLoginPage. The ReadinessRing carries a partial sub-caption ('Our prediction from your practice — not a promise.') but the independence/'not affiliated with SOPEEC, ABSA' disclaimer — a honesty-moat element required on this screen — is absent (it exists only in the public footer/constants, not on first-login /learn).
- **Expected:** Render the dismissible footer with the exact independence + honest-prediction copy on first login only.
- **Fix:** Add a dismissible footer block (local state or stored-dismissed flag) at the bottom of both layouts with the spec 1.2 copy, interpolating classLabel for {paperOrClassLabel}. Include a labeled dismiss control with focus-visible.
- **Evidence:**
```
grep for 'not affiliated'/'SOPEEC, ABSA' returns only src/contracts/constants.ts:175 and src/components/shell/footer.tsx — none inside first-login-page.tsx
```

#### [firstlogin-5] Route loading state is a spinner, not a content-shaped skeleton
*HIGH · state · canvas: both · confidence: high*

- **Where:** /learn loading · src/app/(app)/loading.tsx:5-9 (no learn/loading.tsx override)
- **Problem:** The (app) route loading fallback renders a spinner (LoadingState → Loader2 animate-spin), and there is no src/app/(app)/learn/loading.tsx. The ledger mandates skeletons (not spinners) for every route loading state, shaped like the real content; spec 1.7 specifically wants 'a ring-shaped skeleton + a spine/grid of node skeletons (no spinner)' for /learn. The first-login screen therefore flashes a generic centered spinner instead of the ring/map skeleton.
- **Expected:** A content-shaped skeleton for /learn: a ring-shaped placeholder + skeleton next-step card + skeleton spine/grid nodes. No spinner.
- **Fix:** Add src/app/(app)/learn/loading.tsx rendering a skeleton that mirrors the first-login layout (ring circle skeleton, Start-here card skeleton, and a column/grid of node skeletons), reusing the app's Skeleton primitive. Keep it reduced-motion-safe (shimmer gated).
- **Evidence:**
```
loading.tsx:6 `<LoadingState label="Loading your workspace…" />` ; state.tsx:45 `<Loader2 className="h-7 w-7 animate-spin text-accent" aria-hidden="true" />`
```

### MEDIUM

#### [firstlogin-6] Finite-credential line labels chapters as 'units'
*MEDIUM · consistency · canvas: both · confidence: medium*

- **Where:** /learn first-login · src/app/(app)/learn/page.tsx:49 and first-login-page.tsx:65-68
- **Problem:** unitCount is computed as path.sections.length, and the headline reads 'grouped into {unitCount} units'. Per spec 1.7 path.sections ARE chapters ('path.sections (chapters)'), and spec 1.2 says to use 'units' only when real Units exist in the data, otherwise read '{chapterCount} chapters'. Units are not in the data model (sections = top-level topics = chapters), so the central achievability fact mislabels the structure level — it states a count of 'units' that are actually chapters.
- **Expected:** Until a real Unit grouping exists in the data, the finite-credential line should read '{chapterCount} chapters' (chapterCount = path.sections.length). Spec 1.2 fallback + 1.7.
- **Fix:** Rename the derived count to chapterCount and change the copy to '... grouped into {chapterCount} chapters, ...' (keep the units branch only behind a real units-present check). Align the variable name in first-login-page.tsx accordingly.
- **Evidence:**
```
page.tsx:49 `const unitCount = path.sections.length;` ; first-login-page.tsx:67 `\`${objectiveCount} objectives, grouped into ${unitCount} units, stand between you and exam-ready...\``
```

#### [firstlogin-7] Desktop primary CTA lacks the indigo glow (shadow-accent)
*MEDIUM · visual · canvas: desktop · confidence: high*

- **Where:** /learn first-login · src/app/(app)/learn/first-login-page.tsx:213
- **Problem:** The desktop left-rail primary button is `<Button asChild size="lg" className="w-full">` with no shadow-accent, whereas the mobile PulsingButton uses `className="w-full shadow-accent"`. Spec 1.4 states the desktop CTA is 'still the one indigo glow on the screen', so it must carry the accent glow.
- **Expected:** Desktop primary CTA shows the single indigo shadow-accent glow (spec 1.4).
- **Fix:** Add 'shadow-accent' to the desktop CTA's className at first-login-page.tsx:213.
- **Evidence:**
```
first-login-page.tsx:213 `<Button asChild size="lg" className="w-full">` vs :254 `<Button asChild size="lg" className="w-full shadow-accent">`
```

#### [firstlogin-8] Field-level validation errors are not announced (no role=alert/live region)
*MEDIUM · accessibility · canvas: both · confidence: high*

- **Where:** /login, /signup · src/components/ui/input.tsx:54-58
- **Problem:** The Input renders its validation error in a plain `<p id={errorId} className="text-label text-danger">` linked via aria-describedby but with no role="alert" / aria-live. With react-hook-form mode 'onBlur' (login-form.tsx:28, signup-form.tsx:20), errors appear after blur and are not announced to screen-reader users when they appear. Spec 0.9 requires 'errors via role=alert'. Form-level Callouts have role=alert, but per-field client-validation errors do not.
- **Expected:** Each field error is announced when it appears (role="alert" or an aria-live region). Spec 0.9 WCAG AA.
- **Fix:** Add role="alert" (or aria-live="assertive") to the error <p> in input.tsx so newly-shown field errors are announced.
- **Evidence:**
```
input.tsx:55 `<p id={errorId} className="text-label text-danger">` — no role/aria-live
```

#### [firstlogin-9] Auth submit buttons keep a static label while loading (no present-continuous text)
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** /login, /signup · src/modules/auth/components/submit-button.tsx:10-16
- **Problem:** SubmitButton passes loading={pending} to Button (which adds a spinner) but renders children unchanged, so while submitting the button still reads 'Sign in' / 'Create account' / 'Send magic link'. The ledger requires a loading button to show a spinner PLUS a present-continuous label ('Starting…'). The spinner is present (so not the worst case), but the label does not switch to e.g. 'Signing in…' / 'Creating account…'.
- **Expected:** Loading state shows spinner + present-continuous label (ledger / spec 0.5).
- **Fix:** Accept an optional pendingLabel prop on SubmitButton (or swap children when pending) and pass 'Signing in…', 'Creating account…', 'Sending link…' from each form. Keep aria-busy.
- **Evidence:**
```
submit-button.tsx:13 `<Button type="submit" loading={pending} disabled={pending} {...props}>{children}</Button>` — children never change on pending
```

### LOW

#### [firstlogin-10] Primary CTA is 56px tall, spec calls for 52px
*LOW · visual · canvas: both · confidence: medium*

- **Where:** /learn first-login · src/app/(app)/learn/first-login-page.tsx:213, :254 (size="lg") via src/components/ui/button.tsx:36
- **Problem:** The primary 'Begin your first lesson →' button uses size="lg" which maps to 'h-14' (56px). Spec 1.3/1.4 specify a 52px primary button. Above the 44px minimum, so functional, but off the spec value.
- **Expected:** 52px-tall primary CTA per spec 1.3/1.4.
- **Fix:** Either add a 52px size token or override height to ~52px (h-[52px]) on the first-login primary CTA to match spec; ensure ≥44px retained.
- **Evidence:**
```
button.tsx:36 `lg: 'h-14 px-7 text-base'` (h-14 = 56px)
```

#### [firstlogin-11] First-login 'slim top bar' with class chip not implemented
*LOW · consistency · canvas: mobile · confidence: medium*

- **Where:** /learn first-login · src/app/(app)/learn/first-login-page.tsx (no top bar) — generic AppShell NavBar shown instead
- **Problem:** Spec 1.3 Zone A specifies a slim 56px top bar with a mono '4th Class' class chip on surface-2 (left) and a 36px initials avatar (right). FirstLoginPage renders no such bar; the generic AppShell NavBar appears at top. The class chip is part of the achievability framing (it names the credential the learner committed to). Spec notes the bar 'becomes the nav on scroll', so the generic nav is partially acceptable, but the class chip identity element is missing.
- **Expected:** A first-login top zone surfacing the class chip (e.g. '4th Class' mono pill) per spec 1.3.
- **Fix:** Add a class chip (mono pill on surface-2 with classLabel) into Zone A near the welcome header, or extend the AppShell nav for first-login to show it. Low priority; confirm against Part 2 nav decisions.
- **Evidence:**
```
first-login-page.tsx:87-92 renders only the welcome headline+sub; no class chip element exists in the file
```

#### [firstlogin-12] WeeklyAnchorCard exit animation not gated on reduced motion
*LOW · interaction · canvas: both · confidence: high*

- **Where:** /learn (returning) · src/components/learning/WeeklyAnchorCard.tsx:107
- **Problem:** The card's initial/animate are reduced-motion-gated, but the AnimatePresence exit is hardcoded `exit={{ opacity: 0, y: -6 }}`. Under prefers-reduced-motion the dismiss still animates a vertical translate, violating the reduced-motion law (opacity-only, zero layout shift).
- **Expected:** Reduced motion: exit is opacity-only / instant with no transform.
- **Fix:** Make exit conditional: `exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}`.
- **Evidence:**
```
WeeklyAnchorCard.tsx:107 `exit={{ opacity: 0, y: -6 }}` (not gated on `reduced`)
```

#### [firstlogin-13] Magic-link sign-in drops the deep-link 'next' param
*LOW · functional · canvas: both · confidence: medium*

- **Where:** /login · src/modules/auth/actions.ts:134 (signInWithMagicLink) and src/modules/auth/components/login-form.tsx:54
- **Problem:** The password form forwards the `next` param via a hidden input (login-form.tsx:72), but the magic-link form does not, and signInWithMagicLink hardcodes emailRedirectTo to '/auth/callback?next=/academy'. A user arriving at /login?next=/learn/xyz who chooses the magic link lands on /academy instead of their intended destination.
- **Expected:** Magic-link sign-in should honour the same `next` redirect as password sign-in.
- **Fix:** Pass `next` into the magic form (hidden input) and incorporate it into emailRedirectTo (validated to start with '/').
- **Evidence:**
```
actions.ts:134 `options: { emailRedirectTo: \`${siteOrigin()}/auth/callback?next=/academy\` }` ; login-form.tsx magic form has no `next` hidden input
```

## 3.4 Navigation architecture

*5 HIGH · 9 MEDIUM · 8 LOW (CRITICALs for this area are in §2).*

**Area assessment:** The shell is structurally sound (skip link, single sliding indicator per surface, reduced-motion gating on indicators, correct LEDGER node-state words, indigo primary button despite the legacy "amber" variant name) but diverges from Part 2 in several material ways. The single worst problems: (1) the desktop/mobile swap fires at md (768px) instead of lg (1024px), so tablets in the 768–1023px band lose the bottom nav the spec mandates; (2) locked/in-preparation CourseMap nodes use a hover Tooltip on a non-focusable disabled div, so on the primary phone canvas tapping them does nothing — a dead interaction where the spec requires a BottomSheet; (3) the Breadcrumb has no compact/truncation behaviour (it just wraps) even though labels.ts documents a non-existent variant="compact"; (4) the mobile More sheet's first row is "Courses" → /courses (the public marketing catalog) instead of the spec's "Course map", and the sheet omits Settings/Sign out; (5) there is no contextual mobile top bar (no back affordance, class chip, or breadcrumb — the shell renders the desktop NavBar at every width). The CourseMap summit can never light (no readiness prop), the MAP view has no progress rail, and there is no Map/Climb view toggle.

### HIGH

#### [nav-1] Desktop/mobile nav swap fires at md (768px) not lg (1024px) — tablets lose the bottom nav
*HIGH · cross-canvas · canvas: both · confidence: high*

- **Where:** src/components/shell/nav-bar.tsx:43; src/components/shell/bottom-nav.tsx:64; src/components/shell/app-shell.tsx:47
- **Problem:** The top NavBar links show at md (≥768px) and the BottomNav hides at md (≥768px), so a 768–1023px tablet gets the desktop top nav and NO bottom nav. Spec 2.1 BREAKPOINT: 'Bottom nav persists until ≥1024px, then swaps to the top NavBar. At 768px the learner still has the bottom nav.'
- **Expected:** Bottom nav visible and top nav links hidden through 1023px; swap to top NavBar only at ≥1024px (lg).
- **Fix:** Change `md:flex` → `lg:flex` on the NavBar nav (nav-bar.tsx:43), `md:hidden` → `lg:hidden` on the BottomNav (bottom-nav.tsx:64), and `md:pb-8` → `lg:pb-8` on <main> (app-shell.tsx:47) so the bottom nav and its content reserve persist to 1024px.
- **Evidence:**
```
nav-bar.tsx:43 `className="hidden items-center gap-1 justify-self-center md:flex"`; bottom-nav.tsx:64 `... backdrop-blur-nav md:hidden`; app-shell.tsx:47 `... pb-24 md:pb-8 ...`
```

#### [nav-2] Locked / in-preparation CourseMap nodes are not tappable on mobile (hover tooltip on a disabled div, no BottomSheet)
*HIGH · interaction · canvas: mobile · confidence: high*

- **Where:** src/modules/learning/components/course-map.tsx:214-234 (ClimbNode non-servable branch)
- **Problem:** Non-servable (locked / in_preparation) nodes render a `<div aria-disabled cursor-not-allowed>` wrapped in a Radix Tooltip. Tooltips open on hover/focus and a non-focusable div receives neither on a touch tap, so a phone user tapping a locked node gets no feedback. Spec 2.2: 'Tapping a node: ... locked → a BottomSheet with the lock copy + "what unlocks this"'. The copy is also merged/wrong: both states show the generic '{label} — content coming soon' instead of the distinct spec strings 'Locked — finish {prereqChapterTitle} first.' and 'Coming soon — we're still writing this one.'
- **Expected:** Tapping a locked/in-preparation node opens a BottomSheet with the state-specific copy; the trigger must be a real tappable/focusable control on touch.
- **Fix:** Make the non-servable node a <button> that opens a Sheet (bottom) on tap; render in_preparation copy 'Coming soon — we're still writing this one.' and (when a prereq exists) locked copy 'Locked — finish {prereqChapterTitle} first.' plus a 'what unlocks this' line. Keep the desktop tooltip as a hover affordance only.
- **Evidence:**
```
course-map.tsx:219 `<div className="flex min-h-[44px] min-w-[44px] cursor-not-allowed ... opacity-60" aria-disabled="true"`; :229 `<p className="text-text-muted">{label} — content coming soon</p>`
```

#### [nav-3] Breadcrumb has no compact/middle-truncation — it wraps on narrow widths
*HIGH · visual · canvas: both · confidence: high*

- **Where:** src/components/ui/breadcrumb.tsx:23; referenced by src/modules/catalog/labels.ts:80-82
- **Problem:** The Breadcrumb renders a single `flex flex-wrap` row with no truncation and no `variant` prop. Spec 2.3 requires it to 'never wrap; if it would, the middle segments truncate (Unit first, then Chapter) with an ellipsis + title, always preserving Class · Paper · current Objective', and on mobile collapse to two nodes via `variant="compact"`. labels.ts:80-82 even documents 'rendered by Breadcrumb with variant="compact"' — but no such prop exists, so the mobile collapse is unimplemented and long trails wrap to multiple lines.
- **Expected:** A `variant="compact"` mode (back chevron + parent chapter + popover) for mobile, and middle-segment ellipsis truncation on desktop so the trail never wraps.
- **Fix:** Add a `variant?: 'full' | 'compact'` prop to Breadcrumb. compact: render `‹ {parentChapter}` + a popover with the full trail. full: replace `flex-wrap` with a non-wrapping row that truncates Unit then Chapter (min-w-0 + truncate + title attr), always keeping Class · Paper · current Objective.
- **Evidence:**
```
breadcrumb.tsx:23 `<ol className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-text-muted">`; labels.ts:81 `* Mobile (compact): just the parent chapter label (rendered by Breadcrumb with variant="compact")`
```

#### [nav-4] Mobile More sheet routes 'Courses' to the public marketing catalog instead of the Course map
*HIGH · functional · canvas: mobile · confidence: high*

- **Where:** src/components/shell/nav-config.ts:68-73 (BOTTOM_NAV_MORE)
- **Problem:** Spec 2.1 lists the More sheet items as 'Course map · Exam simulator · Progress · Account · Settings · Sign out', and 2.2 says the CourseMap is reachable 'from More → Course map (full-screen)'. The implementation's first overflow item is `{ label: 'Courses', href: '/courses' }`, which is the PUBLIC marketing catalog — so a signed-in phone user has no entry to the full-screen Course map and is instead dropped onto a marketing page.
- **Expected:** A 'Course map' row that opens the full-screen CourseMap (e.g. /learn/map or equivalent), not the public /courses catalog.
- **Fix:** Replace the 'Courses' overflow entry with `{ label: 'Course map', href: '/learn/map', iconKey: 'path' }` (or the actual full-screen map route). Keep the public catalog out of the authed More sheet.
- **Evidence:**
```
nav-config.ts:69 `{ label: 'Courses', href: '/courses', iconKey: 'courses' },`
```

#### [nav-5] No contextual mobile top bar — shell renders the desktop NavBar at every width; no back affordance/class chip/breadcrumb and no header `variant` prop
*HIGH · functional · canvas: mobile · confidence: high*

- **Where:** src/components/shell/app-shell.tsx:43; src/components/shell/nav-bar.tsx:27-75
- **Problem:** AppShell always renders <NavBar> (wordmark + hidden links + avatar) for all breakpoints. Spec 2.1 MOBILE requires a 56px contextual top bar: on a home surface a class chip (e.g. '4th Class') left + avatar right; on a deep surface a 44px back affordance (chevron + 'Back') left + truncated breadcrumb center + a contextual action right. The IMPLEMENTATION NOTE explicitly says 'The top bar's contextual modes are a `variant` prop on the shell header (home | deep)'. None of this exists, so on a phone there is no in-shell way back from a lesson and no class chip.
- **Expected:** A mobile top bar with `variant='home'|'deep'`: class chip (home) or back affordance + breadcrumb (deep).
- **Fix:** Add a `variant: 'home' | 'deep'` prop threaded from the shell. On mobile render the class chip (home) or a 44px back button + compact Breadcrumb (deep). Keep the desktop 3-zone NavBar at ≥1024px.
- **Evidence:**
```
app-shell.tsx:43 `<NavBar items={APP_NAV} right={<AccountMenu initials={initials} />} />` (no variant, no mobile contextual mode); nav-bar.tsx has only wordmark/links/avatar zones.
```

### MEDIUM

#### [nav-6] App wordmark links to the public marketing home ('/') instead of /learn
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** src/components/shell/nav-bar.tsx:34-40
- **Problem:** Spec 2.1 DESKTOP: 'left = wordmark (→ /learn)'. In the authed shell the wordmark links to '/', sending a signed-in learner to the public marketing landing page rather than their class home.
- **Expected:** Authed-shell wordmark links to /learn.
- **Fix:** Make the wordmark href configurable (prop) and pass '/learn' from AppShell, or hardcode '/learn' in NavBar since it is only used by the authed shell.
- **Evidence:**
```
nav-bar.tsx:35 `href="/"` on the wordmark Link.
```

#### [nav-7] AccountMenu omits 'Settings' and adds a duplicate 'My courses' (both 'My courses' and 'Account' link to /account)
*MEDIUM · consistency · canvas: desktop · confidence: high*

- **Where:** src/components/shell/account-menu.tsx:48-61
- **Problem:** Spec 2.1 avatar menu items: 'My Academy · Progress · Account · Settings · Sign out'. The implementation renders My Academy, Progress, My courses, Account, Sign out — 'Settings' is missing and 'My courses' is an extra item that points to the same /account route as 'Account', so two rows do the same thing.
- **Expected:** Five rows: My Academy · Progress · Account · Settings · Sign out.
- **Fix:** Remove the 'My courses' item and add `<Link href="/settings">Settings</Link>` (create the route if absent) so the menu matches the spec order.
- **Evidence:**
```
account-menu.tsx:54-56 `<Link href="/account">My courses</Link>`; :57-59 `<Link href="/account">Account</Link>` (duplicate destination); no Settings item.
```

#### [nav-8] More sheet omits Settings and Sign out (and Sign out is not a danger-tinted row)
*MEDIUM · consistency · canvas: mobile · confidence: high*

- **Where:** src/components/shell/nav-config.ts:68-73; src/components/shell/bottom-nav.tsx:126-167 (MoreSheetContent/MoreSheetLink)
- **Problem:** Spec 2.1 says the More sheet lists six items ending with 'Settings' and 'Sign out', with Sign out 'visually separated at the bottom and is the only danger-tinted row.' BOTTOM_NAV_MORE has only four items (Courses/Exam Sim/Progress/Account); the sheet renders no Settings, no Sign out, and MoreSheetLink has no danger variant.
- **Expected:** Six rows incl. Settings and a danger-tinted, bottom-separated Sign out (mirroring the avatar dropdown's sign-out POST).
- **Fix:** Add Settings to BOTTOM_NAV_MORE and append a separated Sign-out row in MoreSheetContent that calls the same /api/auth/signout POST as AccountMenu, styled with the danger token (text-danger).
- **Evidence:**
```
nav-config.ts:68-73 (four items only); bottom-nav.tsx:159 `active ? 'bg-accent-soft text-accent' : 'text-text hover:bg-surface-1'` (no danger styling for any row).
```

#### [nav-9] CourseMap summit can never light to 'Exam-Ready' — no readiness/ready prop is passed in
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** src/modules/learning/components/course-map.tsx:269-283 (SummitBadge), :572-617 (CourseMap props); src/app/(app)/learn/page.tsx:187
- **Problem:** Spec 2.2: the summit is 'grey + aspirational until exam-ready, then emerald glow + a one-time milestonePop ... Summit lights when readiness.ready === true', with a sublabel 'Clear every objective + pass two timed mocks to light this up.' SummitBadge always renders grey (bg-surface-2 / text-text-secondary) and CourseMapProps has no readiness/ready field, so the lit emerald state and the sublabel are impossible.
- **Expected:** Summit accepts a `ready` flag, renders emerald glow + serif ticket name when ready (with the one-time milestonePop, reduced-motion-safe) and shows the sublabel when not yet reached.
- **Fix:** Add `ready?: boolean` to CourseMapProps, pass `readiness.ready` from /learn, and in SummitBadge branch styling (emerald glow + milestonePop on first light, gated by useReducedMotionSafe) plus render the not-yet sublabel.
- **Evidence:**
```
course-map.tsx:271-281 SummitBadge fixed `bg-surface-2 ... text-text-secondary`; CourseMapProps (47-55) has no readiness/ready; learn/page.tsx:187 `<CourseMap sections={path.sections} summitLabel={summitLabel} />` passes no ready flag.
```

#### [nav-10] CourseMap progress rail incomplete — no '% ready', MAP view has no rail at all, and the bar tints by solid% not readiness zone
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** src/modules/learning/components/course-map.tsx:140-162 (ClimbHeader), :532-555 (MapView)
- **Problem:** Spec 2.2 rail copy: '{solidCount} / {objectiveCount} objectives solid' + '{readiness}% ready', with 'a slim 0→100 progress bar tinted by readiness zone' (and on desktop a CourseProgressRail spanning the top with counter + readiness% + bar). ClimbHeader shows only the solid count and its ProgressBar value is solidPct (not readiness), with no readiness zone tint; MapView renders no rail whatsoever.
- **Expected:** Both views show the counter + '{readiness}% ready' and a bar tinted by the readiness gauge zone (>=80 emerald / 45-79 indigo-bright / <45 amber).
- **Fix:** Pass `readiness` into CourseMap; render the counter + '{readiness}% ready' and a readiness-zone-tinted bar in both ClimbHeader and a new CourseProgressRail at the top of MapView.
- **Evidence:**
```
course-map.tsx:147 `const pct = totalObjectives > 0 ? Math.round((solidCount / totalObjectives) * 100) : 0;` then :155 `<ProgressBar value={pct} ...>`; MapView (532-555) returns only the section bands, no rail.
```

#### [nav-11] No Map · Climb view toggle anywhere
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** src/modules/learning/components/course-map.tsx:572-617 (CourseMap)
- **Problem:** Spec 2.2 DESKTOP: 'A view toggle (top-right: "Map · Climb") lets a desktop user switch to the vertical CLIMB'; mobile gets a 'Map' toggle 'when the screen is wide enough (≥640px landscape).' CourseMap accepts a `view` prop but never renders a toggle control, so users cannot switch views.
- **Expected:** A Map/Climb segmented toggle rendered at ≥640px that flips `activeView`.
- **Fix:** Add a segmented 'Map · Climb' control (visible ≥640px) that sets activeView; persist the choice in state. Hide it below 640px (CLIMB only).
- **Evidence:**
```
CourseMap only branches on `activeView` (course-map.tsx:603-616) with no toggle UI rendered.
```

#### [nav-12] buildBreadcrumb ignores classLevel — root segment is generic 'Class home' instead of the actual class (e.g. '4th Class')
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** src/modules/catalog/labels.ts:84-100
- **Problem:** Spec 2.3 full trail is '{Class} › {Paper} › {Unit} › {Chapter} › {Objective}', e.g. '4th Class › Paper 4A › ...'. buildBreadcrumb accepts `classLevel` but never uses it; it pushes a generic `{ label: 'Class home', href: '/learn' }`, so the breadcrumb loses the class identity. The classLevel param is dead code.
- **Expected:** Root segment shows the class label (classLevelLabel(classLevel)) when provided.
- **Fix:** Use `objective.classLevel ? classLevelLabel(objective.classLevel) : 'Class home'` for the root label (import classLevelLabel from this same module).
- **Evidence:**
```
labels.ts:95 `items.push({ label: 'Class home', href: '/learn' });` while `classLevel` (declared :90) is never referenced afterward.
```

#### [nav-13] MAP grid tile density wrong — auto-fill of 64px tiles yields ~10–15 per row, not the spec's ~3–4 (768px) / ~6 (1080px)
*MEDIUM · visual · canvas: desktop · confidence: medium*

- **Where:** src/modules/learning/components/course-map.tsx:513
- **Problem:** Spec 2.2/BREAKPOINT: MAP shows '~6 per row at 1080px' and '3–4 tiles per row' at 768px. The grid uses `repeat(auto-fill,minmax(64px,1fr))` with gap-2, so at ~1080px content it packs ~13–15 columns of 64px tiles with large empty 1fr gaps — far denser and visually sparse vs the spec.
- **Expected:** ~6 columns at 1080px, ~3–4 at 768px.
- **Fix:** Use a larger track min (e.g. `repeat(auto-fill,minmax(150px,1fr))`) or explicit responsive column counts (grid-cols-3 sm:grid-cols-4 lg:grid-cols-6) so tile counts match the spec; let tiles size up or stay centered within wider cells.
- **Evidence:**
```
course-map.tsx:513 `className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2"`
```

#### [nav-22] /learn primary action does not consume the resolver via the canonical NextBestActionButton (Continue-card duplication risk)
*MEDIUM · consistency · canvas: both · confidence: medium*

- **Where:** src/app/(app)/learn/page.tsx:128-129; src/components/ui/next-best-action-button.tsx
- **Problem:** Spec 2.4 wants ONE Continue card at the top of /learn driven by resolveNextAction's six outcomes, surfaced through the canonical NextBestActionButton, with a ≤3-chip 'rest of today' then the CourseMap. The returning-learner /learn page instead renders SessionPlanCard from `today` (the dashboard's own primary) and never imports NextBestActionButton or resolveNextAction — exactly the duplication the implementation note warns about ('/learn currently computes its own primary from today.items[0]; instead have /learn consume resolveNextAction').
- **Expected:** The /learn primary action is the resolver's next-best-action rendered via NextBestActionButton, so it cannot diverge from the dashboard resolver.
- **Fix:** Wire resolveNextAction(LearnerState) into /learn and render its result through NextBestActionButton (mapping each NextActionType to the spec copy), with the 'rest of today' chips from coach.planTodaySession, keeping SessionPlanCard secondary or merging it.
- **Evidence:**
```
learn/page.tsx imports (1-12) include SessionPlanCard but not NextBestActionButton/resolveNextAction; :129 `<SessionPlanCard plan={today} weekMessage={week.message} />` is the primary.
```

### LOW

#### [nav-14] CLIMB view does not auto-center on the next node when opened
*LOW · interaction · canvas: mobile · confidence: high*

- **Where:** src/modules/learning/components/course-map.tsx:289-377 (ClimbView)
- **Problem:** Spec 2.2: 'The current scroll position auto-centers on the next node on open.' ClimbView has no scrollIntoView / ref on the resume node, so a long path opens scrolled to the top (summit) rather than centered on the indigo 'Start' node.
- **Expected:** On mount, scroll the resume node into view (centered), gated to skip smooth-scroll under reduced motion.
- **Fix:** Attach a ref to the `o.isResume` ClimbNode and call ref.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }) in a mount effect.
- **Evidence:**
```
ClimbView (289-377) renders nodes via map with no ref or effect that scrolls the resume node into view.
```

#### [nav-15] Mobile More 'BottomSheet' has no grab handle, no swipe-down dismiss, and fades rather than slides up
*LOW · interaction · canvas: mobile · confidence: high*

- **Where:** src/components/ui/dialog.tsx:48 (bottom sideClasses); src/components/shell/bottom-nav.tsx:127-147 (MoreSheetContent)
- **Problem:** Spec 2.1 mobile: the More sheet is a 'BottomSheet (grab handle, slides up, swipe-down to dismiss)'. The bottom Sheet is a plain Radix Dialog with `data-[state=open]:animate-fade` (a fade, not a slide-up), renders no grab-handle element, and has no swipe-to-dismiss gesture.
- **Expected:** A visible grab handle at the top, a slide-up entrance, and swipe-down-to-dismiss.
- **Fix:** Add a centered grab-handle bar to the bottom SheetContent, give the bottom variant a slide-up keyframe (translateY), and add a drag-to-dismiss handler (e.g. Framer Motion drag='y' with a dismiss threshold) gated on reduced motion.
- **Evidence:**
```
dialog.tsx:48 `bottom: 'inset-x-0 bottom-0 w-full rounded-t-2xl border-t data-[state=open]:animate-fade'`; MoreSheetContent (bottom-nav.tsx:127) renders DialogTitle/list but no handle.
```

#### [nav-16] Top NavBar is 56px tall (h-14) but the spec calls for a 64px desktop NavBar
*LOW · visual · canvas: desktop · confidence: high*

- **Where:** src/components/shell/nav-bar.tsx:32
- **Problem:** Spec 2.1 DESKTOP: 'Sticky top NavBar, 64px'. The single header uses `h-14` (56px) at every width; the mobile bar should be 56px and the desktop NavBar 64px.
- **Expected:** 64px (h-16) at desktop (≥1024px); 56px on mobile.
- **Fix:** Make the header height responsive: `h-14 lg:h-16` so desktop matches the 64px spec while mobile keeps 56px.
- **Evidence:**
```
nav-bar.tsx:32 `<div className="mx-auto grid h-14 max-w-content grid-cols-[1fr_auto_1fr] ...">`
```

#### [nav-17] Bottom-nav icons are 20px (spec 24px) and the active indicator is a top hairline, not a pill behind the tile
*LOW · visual · canvas: mobile · confidence: high*

- **Where:** src/components/shell/bottom-nav.tsx:80, :85
- **Problem:** Spec 2.1 mobile: 'an icon (24px) above a 11px label' and 'the sliding indigo pill behind it'. The tile icons are size={20} and the active indicator is a 2px top bar (`top-0 h-0.5 bg-accent`) rather than a filled indigo pill behind the tile.
- **Expected:** 24px icons; a sliding indigo pill (accent-soft) behind the active tile.
- **Fix:** Set the tile Icon size to 24, and change the motion.span indicator to a full-tile pill (inset-1, rounded-pill, bg-accent-soft, -z-10) to match the desktop pill treatment.
- **Evidence:**
```
bottom-nav.tsx:85 `<Icon size={20} aria-hidden="true" />`; :80 `className="absolute inset-x-3 top-0 h-0.5 rounded-pill bg-accent"`
```

#### [nav-18] More-sheet rows are 52px tall; spec specifies 56px rows
*LOW · visual · canvas: mobile · confidence: high*

- **Where:** src/components/shell/bottom-nav.tsx:157
- **Problem:** Spec 2.1: More sheet items are '56px rows with leading icons'. MoreSheetLink uses `min-h-[52px]`.
- **Expected:** 56px row height.
- **Fix:** Change `min-h-[52px]` to `min-h-[56px]`.
- **Evidence:**
```
bottom-nav.tsx:157 `'flex min-h-[52px] items-center gap-3 rounded-md px-3 py-3 text-body ...'`
```

#### [nav-19] Bottom nav lacks the spec's soft upward shadow
*LOW · visual · canvas: mobile · confidence: high*

- **Where:** src/components/shell/bottom-nav.tsx:62-65
- **Problem:** Spec 2.1: the fixed bottom nav is 'surface-1 with a top hairline and a soft upward shadow.' The nav has a top border but no upward shadow.
- **Expected:** A soft upward (negative-y) shadow above the bar.
- **Fix:** Add an upward shadow utility (e.g. a custom shadow like `shadow-[0_-2px_12px_rgba(0,0,0,0.06)]`) to the bottom nav container.
- **Evidence:**
```
bottom-nav.tsx:64 `... border-t border-border bg-[rgba(247,248,251,0.92)] pb-[env(safe-area-inset-bottom)] backdrop-blur-nav md:hidden` (no shadow utility).
```

#### [nav-20] Review-due node carries both an amber ring and an amber pip; spec is indigo ring + amber pip
*LOW · consistency · canvas: both · confidence: high*

- **Where:** src/modules/learning/components/course-map.tsx:88-91
- **Problem:** Spec 2.2 node states: 'Review due = indigo ring + a small amber "due" pip'. The needs_review style applies an indigo border AND an amber ring (ring-1 ring-amber-400) AND the amber pip, double-encoding amber and muddying the single-meaning color system.
- **Expected:** Indigo ring/border + a single amber due pip (no amber ring).
- **Fix:** Drop the amber ring (`ring: ''`) for needs_review; keep the indigo border + the amber pip rendered at :197/:417.
- **Evidence:**
```
course-map.tsx:88-91 `needs_review: { base: 'bg-surface text-accent border-2 border-accent', ring: 'ring-1 ring-amber-400' }`
```

#### [nav-21] MAP tile hover lift is not gated on reduced motion
*LOW · accessibility · canvas: desktop · confidence: high*

- **Where:** src/modules/learning/components/course-map.tsx:459-468 (MapTile)
- **Problem:** The reduced-motion law requires every animated element to gate on useReducedMotionSafe(). The servable MapTile applies `whileHover={{ y: -2, boxShadow: ... }}` with a 0.12s transition unconditionally; reduced-motion users still get the lift animation.
- **Expected:** Under reduced motion the tile renders its final state with no hover transform.
- **Fix:** Thread `reduced` into MapTile and set `whileHover={reduced ? undefined : { y: -2, boxShadow: 'var(--shadow-card)' }}`.
- **Evidence:**
```
course-map.tsx:461 `whileHover={{ y: -2, boxShadow: 'var(--shadow-card)' }}` with no reduced check (reduced is in scope in MapTile's parent but not threaded into MapTile).
```

## 3.5 The Lesson experience & modes

*4 HIGH · 14 MEDIUM · 4 LOW (CRITICALs for this area are in §2).*

**Area assessment:** The guided lesson state machine (LessonRunner) is structurally faithful to Part 3 — phases, sessionStorage resume, concept-placed checks, worked-example/Watch-out badges (badge tone names are misleading but render the correct colors), KaTeX overflow is handled globally, and the OptionGroup has a correct roving-tabindex radiogroup. The most serious problems are on the PRIMARY (mobile) canvas and around honesty: there is no bottom-anchored full-width primary CTA anywhere (all actions are inline mid-card), the DONE screen ends on "Back to your path" instead of the spec's forward pull (no "Next objective / Keep going / reviews due", no readiness delta), the wrong-answer CHECK "ask the Chief about this one" link silently routes to the lesson/practice page instead of the tutor, and Flashcard ratings are a no-op TODO while the completion screen claims the cards "will come back when you need them" (a false scheduling claim). A cluster of tap-target/answer-option sizing violations (options ~51px < 54px, mode switcher 36px, confidence segments < 44px), spinner-instead-of-skeleton loading states, pre-answer worked-solution leakage in practice, 11px instructional copy, an unreachable struggle-escalation step, and several net-new Reader/Cards gaps round out the list.

### HIGH

#### [lesson-1] Wrong-answer "ask the Chief about this one" link routes to the lesson/practice page, not the tutor
*HIGH · functional · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId] · src/modules/learning/components/lesson-runner.tsx:896-899 (CheckCard wrong branch)
- **Problem:** In a teach-beat CHECK miss, the only Chief affordance is a text link labelled "ask the Chief about this one" whose href is remediation.reteachHref — i.e. /learn/{objectiveId} (the current page, reloading and resetting the check) or /practice?topic={id}. It never opens the tutor. The link text promises the Chief but navigates somewhere else.
- **Expected:** Spec 3.3 wants a wrong-answer panel with a "Re-read this beat" button (→ the matching teach beat) plus tutor access. The sibling QuestionCard (line 187-194) correctly wraps the same label in <TutorSheet topicId={objectiveId}>.
- **Fix:** Wrap the "Ask the Chief about this one" text in <TutorSheet topicId={objectiveId} topicTitle={objectiveTitle}> exactly as QuestionCard does, and add a real "Re-read this beat" Button that calls onBack() (the previous teach step). Do not point a Chief link at remediation.reteachHref.
- **Evidence:**
```
Re-read “{reteachHeading}” above, or{' '}<Link href={remediation.reteachHref} className="text-accent ...">ask the Chief about this one</Link>.
```

#### [lesson-2] Flashcard ratings are a no-op; completion screen falsely claims cards are scheduled to return
*HIGH · honesty · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId]?mode=cards · src/modules/learning/components/lesson-flashcards.tsx:314-329 (handleRate) and 260-263 (CompletionScreen)
- **Problem:** handleRate has a TODO and never calls scheduleSrsReview or fires review_completed — the SM-2 grade is discarded and only the local index advances. Yet the completion screen tells the learner "{n} cards will come back when you need them." That is an untrue claim about a system action that did not happen — a Honesty-Moat violation for an anti-manipulation audience.
- **Expected:** Spec 7.3: "Ratings map into scheduleSrsReview. Fire review_completed per rated card," and the deck-complete copy "Deck done. {n} cards scheduled to come back at the right time." should only appear if scheduling actually occurred.
- **Fix:** Wire handleRate to call the scheduleSrsReview server action with currentQuestion.id and grade (and fire review_completed). Until that is wired, change the completion copy so it does not assert scheduling (e.g. "Deck done." with no "will come back" promise).
- **Evidence:**
```
// TODO: call scheduleSrsReview(questionId, grade) server action here. ... For now we advance client-side.  /* and */  {cardCount} {cardCount === 1 ? 'card' : 'cards'} will come back when you need them.
```

#### [lesson-3] No bottom-anchored full-width primary CTA on mobile — every action is inline mid-card
*HIGH · interaction · canvas: mobile · confidence: high*

- **Where:** /learn/[objectiveId] · src/modules/learning/components/lesson-runner.tsx (teach 603-619, orient 468-475, practice/mastery via QuestionCard 178-198, done 542-565)
- **Problem:** All primary actions ("Continue →", "Check answer", "Got it — next →", "Let's get into it →", "Back to your path") render inline inside the content card in a flex-wrap row, often after a Back button. On a 375px phone — the explicitly primary canvas for shift workers — the next move is wherever the content happens to flow, not in the thumb zone.
- **Expected:** Spec 3.0 mobile: "Bottom: the single primary action, full-width, 52px, bottom-anchored, shadow-accent. Its label is always the one next move." Desktop keeps it inline at the bottom of the column.
- **Fix:** On <640px, render the active phase's single primary action as a position:fixed bottom-0 inset-x-0 full-width min-h-[52px] button with shadow-accent and safe-area padding; keep secondary actions (Back, Ask the Chief) inline above it. Keep the desktop inline layout via sm: breakpoints.
- **Evidence:**
```
<Button onClick={() => { setLastChunkHeading(step.heading); advance(); }}>{step.misconceptions ? "I'm ready to prove it →" : step.workedExample ? 'Makes sense — continue →' : 'Continue →'}</Button>  (inline inside flex-wrap items-center gap-3, no fixed/bottom positioning)
```

#### [lesson-4] DONE screen ends on "Back to your path" — no forward next-objective pull and no readiness delta
*HIGH · state · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId] · src/modules/learning/components/lesson-runner.tsx:478-565 (done branch)
- **Problem:** The completion screen's primary CTA is <Button asChild><Link href="/learn">Back to your path</Link></Button> — a backward return. There is no "Next: {nextObjectiveTitle}" / "Keep going →" card, no "{n} reviews are due — clear them" link, and no readiness count-up. The peak-end + open-next-loop moment the lesson is engineered for is absent.
- **Expected:** Spec 3.7: forward step = a feature card "Next: {nextObjectiveTitle}" button "Keep going →", plus "{n} reviews are due — clear them" and "Back to your map"; plus the readiness delta line "Readiness {old}% → {new}%" (animated count-up). Spec 3.6 pass button = "See what's next →".
- **Fix:** Consume the flow engine (Part 2.4) to render a 'feature' next-objective card with primary "Keep going →" (on pass) routing to the next objective; add a "{n} reviews are due — clear them" link when reviews exist; keep "Back to your map" secondary; and add the readiness delta line (pass pre/post readiness from getLearningOverview) with a reduced-motion-safe count-up.
- **Evidence:**
```
<div className="flex flex-wrap gap-3"><Button asChild><Link href="/learn">Back to your path</Link></Button>{!mastered && masteryTotal >= 2 && (<Button ...>Try the mastery check again</Button>)}<TutorSheet ...><Button variant="ghost">Ask the Chief</Button></TutorSheet></div>
```

### MEDIUM

#### [lesson-5] Answer options are ~51px tall — below the 54px minimum
*MEDIUM · accessibility · canvas: mobile · confidence: high*

- **Where:** All CHECK/practice/mastery questions · src/components/ui/option-button.tsx:22 (optionButtonVariants base)
- **Problem:** Single-line options compute to py-3.5 (14px×2 = 28px) + text-[15.5px] at leading-snug (~21px) + 1px borders ≈ 51px tall, under the spec's 54px answer-option minimum. The 15.5px text is also below the 16px body floor.
- **Expected:** Ledger: "answer options >=54px tall"; "Body >=16px". Spec 3.3: "each OptionButton ≥54px."
- **Fix:** Add min-h-[54px] and items-center to the base variant, and bump the text to 16px (text-body) so options are both ≥54px tall and ≥16px.
- **Evidence:**
```
'flex w-full items-start gap-3 rounded-md border px-4 py-3.5 text-left font-sans text-[15.5px] leading-snug ...'
```

#### [lesson-6] Mode switcher segments are 36px tall — below the 44px tap-target minimum
*MEDIUM · accessibility · canvas: mobile · confidence: high*

- **Where:** /learn/[objectiveId] (Learn·Read·Cards control) · src/modules/learning/components/mode-switcher.tsx:43
- **Problem:** The Learn/Read/Cards segments use min-h-[36px], failing the 44px tap-target rule on the primary canvas where this control sits under the breadcrumb.
- **Expected:** Ledger: "Tap targets >=44px." Spec 7.0 mobile: a thumb-reachable 3-segment control.
- **Fix:** Change min-h-[36px] to min-h-[44px].
- **Evidence:**
```
'relative flex min-h-[36px] items-center gap-1 rounded-md px-4 text-label font-medium transition-colors ...'
```

#### [lesson-7] Mastery confidence segments are below 44px
*MEDIUM · accessibility · canvas: mobile · confidence: high*

- **Where:** /learn/[objectiveId] mastery phase · src/modules/learning/components/lesson-runner.tsx:692-702 (How sure? control)
- **Problem:** The Guessing/Fairly sure/Certain segments use px-3 py-2 with text-label (11px), computing to roughly 27px tall — well under 44px.
- **Expected:** Spec 6.2 mobile: "each segment ≥44px."
- **Fix:** Add min-h-[44px] and raise the label to text-body-sm/body so each confidence segment is ≥44px and legible.
- **Evidence:**
```
'flex-1 rounded-md border px-3 py-2 font-mono text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
```

#### [lesson-8] Route loading states use a spinner, not a content-shaped skeleton
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** src/app/(app)/learn/[objectiveId]/loading.tsx:4-9 and src/app/(app)/learn/chapter/loading.tsx:4-9
- **Problem:** Both route loading fallbacks render <LoadingState> (a Loader2 spinner). The spec mandates skeletons shaped like the real content for every route loading state.
- **Expected:** Ledger: "Skeletons (not spinners) for every route loading state, shaped like the real content."
- **Fix:** Replace LoadingState with a skeleton matching the lesson shell: breadcrumb bar, mode-switcher pill row, an orient/feature card block, and an options-list placeholder (use the existing shimmer keyframe). Do the same for the chapter-exam shell.
- **Evidence:**
```
<LoadingState label="Loading your lesson…" />  (LoadingState renders <Loader2 className="... animate-spin" />)
```

#### [lesson-9] Mode recommendation and "learn by doing" nudge key off isSample, not actual mastery
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId] · src/app/(app)/learn/[objectiveId]/page.tsx:68,72 (and ModeSwitcher isNotMastered)
- **Problem:** isNotMastered is passed as !view.isSample, and the honest nudge fires on (mode !== 'learn' && !view.isSample). isSample marks a free/sample objective, not mastery. A fully-mastered (non-sample) objective therefore still shows "Learn recommended" + the "you learn it by doing" nudge, and a sample objective never does — both wrong.
- **Expected:** Spec 7.0: the Learn-recommended dot and the Read/Cards nudge fire only when the objective is < solid (unmastered); once solid, Read/Cards are surfaced equally with no nudge.
- **Fix:** Load the objective's mastery band (solid?) in loadGuidedLesson/getProfile path and pass a real isNotMastered = band !== 'solid'; drive both the recommended dot and the nudge from that.
- **Evidence:**
```
isNotMastered={!view.isSample}  /* and */  {mode !== 'learn' && !view.isSample && (<Callout ...>Reading helps — but you learn it by doing....)}
```

#### [lesson-10] Guided-practice worked solution is shown BEFORE answering and uses wrong copy
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId] practice phase · src/modules/learning/components/lesson-runner.tsx:165-176 (QuestionCard scaffold)
- **Problem:** The scaffold renders both a hint and a full "Show worked solution" that prints question.explanation while !revealed — so the learner can read the answer reasoning before committing, defeating retrieval. The labels are also "Need a hint?" and "Show worked solution", not the spec's strings, and the worked solution disappears after submit instead of being available afterward.
- **Expected:** Spec 3.4: "Hint link: 'Show a hint' (one nudge). After answering, a 'See the worked solution' expandable appears." The worked method is post-answer, not pre-answer.
- **Fix:** Rename the hint link to "Show a hint"; remove the pre-answer solution; after revealed, render a "See the worked solution" expandable that shows question.explanation. Keep the hint pre-answer only.
- **Evidence:**
```
{scaffold && !revealed && (<div ...><button onClick={() => setHint(true)} ...>Need a hint?</button><button onClick={() => setSolution(true)} ...>Show worked solution</button></div>)}{scaffold && solution && !revealed && <Callout tone="neutral">{question.explanation}</Callout>}
```

#### [lesson-11] Phase-intro guidance sentences rendered at 11px (text-label)
*MEDIUM · visual · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId] · src/modules/learning/components/lesson-runner.tsx:652 (practice) and 682 (mastery)
- **Problem:** "Now you try — same ideas, less hand-holding." and "Mastery check — no hints this time. Show it's yours." are full instructional sentences rendered with text-label (11px), far below readable body size, and the spec calls for the practice intro to be a Callout.
- **Expected:** Spec 3.4: phase intro is "a one-line Callout: 'Now you try — same ideas, less hand-holding.'" Body copy must be ≥16px.
- **Fix:** Render the practice intro as <Callout tone="info"> with text-body; render the mastery intro at text-body (not text-label).
- **Evidence:**
```
<p className="text-label text-text-secondary">Now you try — same ideas, less hand-holding.</p>  /* and */  <p className="text-label text-text-secondary">Mastery check — no hints this time. Show it's yours.</p>
```

#### [lesson-12] Struggle escalation ladder incomplete — the Chief-escalation step is unreachable dead code
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId] · src/modules/learning/components/lesson-runner.tsx:374-377, 549-551, 721-723 (only ever set struggleLevel to 1) vs 754-764 (level ≥2 UI)
- **Problem:** struggleLevel is only ever set to 1 (3 consecutive misses, certain+wrong, or a second mastery fail) or reset to 0 via "Try again →". It is never advanced to 2/3, so the "Still fighting you? Let's get the Chief on it" escalation branch (struggleLevel >= 2) can never display. The spec's 3-step ladder collapses to step 1 only. The TutorSheet is also not pre-seeded with the concept/recent wrong answers.
- **Expected:** Spec 6.4: escalate Step 1 (re-teach) → Step 2 (Ask the Chief pre-loaded) → Step 3 (permission to pause) as struggle persists.
- **Fix:** Advance struggleLevel on continued struggle (e.g. "Try again →" after a level-1 intervention that is immediately followed by another miss, or a 2nd mastery fail → level 2; a 3rd → level 3). Pre-seed the TutorSheet context with {concept, recentWrongOptions} when escalating. (Pre-loaded tutor context is a known flagged gap; at minimum make level 2 reachable.)
- **Evidence:**
```
if (consecutiveMissesRef.current >= 3 && struggleLevel === 0) { setStruggleLevel(1); ... }  /* nothing ever sets 2 or 3; */  {struggleLevel >= 2 && (<>...Still fighting you? Let's get the Chief on it...</>)}
```

#### [lesson-13] Mastery not-pass screen lacks the precise score, named weak concept, and "Re-learn {concept}" routing
*MEDIUM · copy · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId] done branch (not mastered) · src/modules/learning/components/lesson-runner.tsx:492-561
- **Problem:** On a not-pass the screen shows the whole-lesson tally and a generic "You missed a few — those are scheduled for review..." but omits the spec's specific recovery: the "{score}%" line, the named shaky concept, and a "Re-learn {weakConcept}" button that routes to the matching beat. Only "Try the mastery check again" is offered for recovery.
- **Expected:** Spec 3.6 not-pass body: "You're at {score}%. One concept is still shaky: {weakConcept}. Five minutes on it and you'll have this." Buttons: "Re-learn {weakConcept}" (→ the matching beat) and "Try the mastery check again".
- **Fix:** Show the mastery score % (masteryCorrect/masteryTotal), name the weakest missed concept (from the missed questions' conceptTag/reteachHeading), and add a "Re-learn {weakConcept}" Button that jumps to that teach step (setStepIndex to that beat, setPhase('teach')).
- **Evidence:**
```
"You missed a few — those are scheduled for review. Revisit the lesson or ask the Chief, then come back to the check."  (no score%, no weakConcept, no Re-learn button)
```

#### [lesson-14] Flashcard completion header uses an undefined font-size class (text-heading-2)
*MEDIUM · visual · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId]?mode=cards · src/modules/learning/components/lesson-flashcards.tsx:259
- **Problem:** "Deck done." is styled text-heading-2, but the Tailwind theme defines no 'heading-2' fontSize (it has display-1/2, course-h1, card-h3, h3, etc.), so no size token is applied and the heading falls back to inherited size.
- **Expected:** Headlines use defined serif sizes (e.g. text-h3 / font-serif), consistent with the lesson DONE header at line 492.
- **Fix:** Use font-serif text-h3 (or text-card-h3) for the "Deck done." heading to match the rest of the lesson surfaces.
- **Evidence:**
```
<h2 className="text-heading-2 font-semibold text-text">Deck done.</h2>  (no 'heading-2' key in tailwind.config.ts fontSize)
```

#### [lesson-15] Flashcard primary uses amber variant and rating labels leak SM-2 grade numbers without color coding
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId]?mode=cards · src/modules/learning/components/lesson-flashcards.tsx:266 and 29-34, 389-401
- **Problem:** The completion primary "Review the lesson →" uses variant="amber" (amber = needs-work/below-pass in the color-state system) for a neutral navigation action. The rating buttons are labelled "Missed (1)", "Hard (3)", "Good (4)", "Easy (5)" — engine-internal SM-2 grades exposed in user-facing copy — and all four are variant="ghost" with no Missed=amber / Easy=emerald coding.
- **Expected:** Spec 7.3: rating row "Missed · Hard · Good · Easy" with Missed amber and Easy emerald; amber is reserved for needs-work meaning. Engine-internal grade numbers stay out of UI copy.
- **Fix:** Use the default/accent primary variant for "Review the lesson →"; drop the "(1)/(3)/(4)/(5)" from labels; color the Missed button amber and Easy emerald (others neutral).
- **Evidence:**
```
<Button asChild variant="amber" size="md" fullWidth>...Review the lesson →</Button>  /* and */  { label: 'Missed (1)', grade: 1 }, { label: 'Hard (3)', grade: 3 }, { label: 'Good (4)', grade: 4 }, { label: 'Easy (5)', grade: 5 }
```

#### [lesson-16] Reader mode missing reading-progress bar, sticky bottom check CTA, mini-TOC, and the minutes meta
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId]?mode=read · src/modules/learning/components/lesson-reader.tsx (whole) + page.tsx:83-88
- **Problem:** The Reader renders the body and an end CTA but omits: the slim top reading-progress bar, the sticky bottom "Quick mastery check →" after ~80% scroll (it is only an inline card at the very end), the desktop left mini-TOC of headings, and the mastered-objective CTA variant. estMinutes is never passed from page.tsx, so the "· ~{n}-min read" meta never renders.
- **Expected:** Spec 7.2 mobile: slim reading-progress bar on top + sticky bottom "Quick mastery check →" after ~80% scroll; desktop: left mini-TOC with jump links; header "{title} · {minutes}-min read".
- **Fix:** Add a scroll-driven reading-progress bar, a sticky bottom mastery-check CTA appearing past ~80% scroll, a desktop heading TOC (lg: left column), pass estMinutes from the page, and swap the end CTA copy for mastered objectives ("Refresh done. Add it to today's reviews?").
- **Evidence:**
```
{estMinutes && (<span ...>· ~{estMinutes}-min read</span>)}  // estMinutes prop is never provided by ObjectiveLessonPage when rendering <LessonReader />
```

#### [lesson-17] Flashcards: card can't flip back, no swipe, and no desktop key rating / arrow nav
*MEDIUM · interaction · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId]?mode=cards · src/modules/learning/components/lesson-flashcards.tsx:105-114 (Space-only flip), 124 & 181 (onClick only when !isFlipped)
- **Problem:** Flip is only forward (onClick fires only when !isFlipped; Space only flips when !isFlipped) — once flipped you cannot tap to see the prompt again. There is no swipe-up to flip or swipe to review answered cards (spec mobile), and on desktop there is no 1–4 rating or arrow-key navigation — only Space to flip.
- **Expected:** Spec 7.3: "Tap or swipe-up to flip"; "Swipe between answered cards to review"; desktop "rating via buttons or keys 1–4; arrow keys to move."
- **Fix:** Allow tapping a flipped card to flip back; add swipe-up-to-flip and horizontal swipe to revisit answered cards on touch; on desktop bind 1/2/3/4 to the four ratings and Left/Right arrows to navigate answered cards.
- **Evidence:**
```
onClick={!isFlipped ? onFlip : undefined}  /* and */  if (e.code === 'Space' && !isFlipped) { e.preventDefault(); onFlip(); }
```

#### [lesson-18] Persistent "Ask the Chief" is unreachable before answering in practice and mastery phases
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId] · src/modules/learning/components/lesson-runner.tsx practice 645-667 / mastery 675-728 (no Chief entry until a wrong answer at 186-195)
- **Problem:** There is no persistent top-bar Chief affordance. In the practice and mastery question phases, the only Chief access (TutorSheet) appears after a wrong answer; before answering, the learner cannot reach the Chief (orient/done/teach have their own buttons, but practice/mastery pre-answer have none). Spec requires Ask-the-Chief always available.
- **Expected:** Spec 3.0: "Ask-the-Chief entry (always available)" as persistent chrome (top-bar icon on mobile / rail button on desktop), contextual inside a check.
- **Fix:** Add a persistent Ask-the-Chief affordance to the LessonRunner chrome (a 44px icon button in a slim top bar on mobile, a rail button on desktop) available in every phase, including pre-answer practice/mastery.
- **Evidence:**
```
Practice/mastery cards render LessonStepRail + the QuestionCard only; the wrong-answer branch is the sole TutorSheet: {!correct && (<TutorSheet topicId={objectiveId}><button ...>Ask the Chief about this one</button></TutorSheet>)}
```

### LOW

#### [lesson-19] Correct option does not render the drawn check (checkDraw) specified for the CHECK
*LOW · interaction · canvas: both · confidence: high*

- **Where:** src/components/ui/option-button.tsx:64-86 (correct state) — checkDraw defined unused at src/components/ui/motion.ts:105-112
- **Problem:** On a correct answer the option only gets an emerald border/tint via CSS; there is no drawn checkmark. The checkDraw variant exists in the motion language but is never used.
- **Expected:** Spec 3.3 mobile: "the correct option gets an emerald border + a drawn check (checkDraw)."
- **Fix:** When state === 'correct', render a small emerald SVG check on the option using the checkDraw variant (gated on useReducedMotionSafe → final state instantly).
- **Evidence:**
```
correct: 'border-success bg-success-soft',  // no <motion.svg variants={checkDraw} ...> rendered on the correct option
```

#### [lesson-20] Mid-lesson exit does not show the "Saved. Pick up right here…" toast
*LOW · state · canvas: both · confidence: medium*

- **Where:** /learn/[objectiveId] · src/modules/learning/components/lesson-runner.tsx (no exit/leave handler; navigation is via the breadcrumb only)
- **Problem:** Progress is persisted to sessionStorage, but leaving mid-lesson (breadcrumb/back) gives no reassurance. The spec's quiet on-leave toast is absent.
- **Expected:** Spec 3.0: "a quiet toast on leave: 'Saved. Pick up right here when you're back.'"
- **Fix:** On navigation away mid-lesson (route change handler), show a transient toast "Saved. Pick up right here when you're back."
- **Evidence:**
```
No router-event/beforeunload handler exists in LessonRunner; only the sessionStorage effect at lines 322-334.
```

#### [lesson-21] Teach-beat Chief link and ORIENT eyebrow copy deviate from spec strings
*LOW · copy · canvas: both · confidence: high*

- **Where:** /learn/[objectiveId] · src/modules/learning/components/lesson-runner.tsx:616 and 463
- **Problem:** The teach-beat Chief link reads "Confused? Ask the Chief" instead of the spec's "Stuck? Ask the Chief", and the ORIENT outcome eyebrow reads "By the end you'll be able to" without the spec's colon ("By the end, you'll be able to:").
- **Expected:** Spec 3.0: "Stuck? Ask the Chief". Spec 3.1: "By the end, you'll be able to:".
- **Fix:** Change the teach link to "Stuck? Ask the Chief" and the eyebrow to "By the end, you'll be able to:".
- **Evidence:**
```
Confused? Ask the Chief  /* and */  By the end you'll be able to
```

#### [lesson-22] Two drifting markdown/KaTeX renderers (18px guided vs 16px reader)
*LOW · consistency · canvas: both · confidence: high*

- **Where:** src/modules/learning/components/lesson-runner.tsx:71-102 (md, text-body-lg/18px) vs src/modules/learning/components/lesson-reader.tsx:97-150 (MarkdownBody, text-body/16px)
- **Problem:** The guided runner and the reader each reimplement the same react-markdown component map, and they disagree on reading size (18px vs 16px), so the same lesson body reads differently between Learn and Read modes.
- **Expected:** Spec 7.2 impl note: "Consolidate to one markdown/KaTeX renderer across the public view, the reader, and the guided beats (two drifting reimplementations exist today)."
- **Fix:** Extract a single shared LessonMarkdown component (text-body-lg) and use it in the runner, the reader, and the public lesson route.
- **Evidence:**
```
runner: <div className="flex flex-col gap-3 text-body-lg leading-relaxed text-text">  vs reader: <div className="flex flex-col gap-3 text-body leading-relaxed text-text">
```

## 3.6 Motivation & dopamine system

*6 HIGH · 9 MEDIUM · 6 LOW (CRITICALs for this area are in §2).*

**Area assessment:** The copy engine (motivator.ts) and most copy strings are close to spec, but the wiring and presentation layers contain several serious defects. The worst: the WeeklyAnchorCard is fed hardcoded zeros on /learn so it ALWAYS renders "Quiet week" even for a learner who mastered objectives this week (an honesty-moat violation); a retired-vocab "streak" instrument ("DAY STREAK") is rendered live on /dashboard, directly contradicting the spec's deliberate, non-negotiable no-streak decision (4.0/4.4); ReturnGreeting is not reduced-motion gated (breaks the REDUCED-MOTION LAW) and is double-mounted on both /dashboard and /learn, double-stamping last_seen_at and suppressing the greeting on its intended surface; the MotivatorCard is bottom-anchored center on BOTH canvases (covers the mobile bottom nav, and is in the wrong place on desktop per spec); and the non-mastered lesson_complete MotivatorCard both violates the "DONE screen owns it" rule and contradicts the DONE screen's "Not yet" message. Numerous medium copy/ARIA/tap-target issues follow.

### HIGH

#### [motivation-2] Retired "streak" instrument ("DAY STREAK") rendered live on /dashboard
*HIGH · consistency · canvas: both · confidence: high*

- **Where:** /dashboard — src/app/(app)/dashboard/page.tsx:113 + src/components/ui/streak-indicator.tsx:43-45
- **Problem:** The dashboard renders <StreakIndicator count={data.streak.current} active={data.streak.studiedToday} /> which displays a flame, a mono day count, and a "DAY STREAK" caption. Spec Part 4.0/4.4 deliberately RETIRED streaks ("There is no streak to break"; "Never shown: any 'streak'") in favor of the StudyLog momentum model — explicitly called "the deliberate, ethical choice" and "non-negotiable on every screen." Showing a day-streak counter directly violates this, and the dashboard already renders the sanctioned StudyLog (line 190), so both the retired and the canonical mechanic appear together.
- **Expected:** No streak counter anywhere in user-facing UI. Momentum is conveyed only by StudyLog ("You've studied N of the last 30 days...").
- **Fix:** Remove the <StreakIndicator> usage from dashboard/page.tsx (and delete/retire the streak-indicator component). Keep StudyLog as the sole momentum surface. If the data.streak field is now unused, remove it from the dashboard data layer.
- **Evidence:**
```
dashboard/page.tsx:113 `<StreakIndicator count={data.streak.current} active={data.streak.studiedToday} />`  |  streak-indicator.tsx:45 `Day streak`
```

#### [motivation-3] ReturnGreeting is not reduced-motion gated (REDUCED-MOTION LAW violation)
*HIGH · interaction · canvas: both · confidence: high*

- **Where:** src/components/dashboard/ReturnGreeting.tsx:99-110
- **Problem:** The greeting banner animates initial={{opacity:0,y:-8}} → animate={{opacity:1,y:0}} with a spring, and exit y:-8, with NO useReducedMotionSafe gate (the component never imports it). The LEDGER reduced-motion law requires every animated element to gate on useReducedMotionSafe() and render the final state instantly, opacity-only, zero layout shift. Spec 4.3 explicitly states "reduced-motion = appears, still auto-hides." This element moves on the y-axis for users who requested no motion.
- **Expected:** Under prefers-reduced-motion the banner should appear with opacity only (no y translation) and still auto-hide.
- **Fix:** Import useReducedMotionSafe; const reduced = useReducedMotionSafe(); set initial={reduced ? {opacity:0} : {opacity:0,y:-8}}, animate={reduced ? {opacity:1} : {opacity:1,y:0}}, exit={reduced ? {opacity:0} : {opacity:0,y:-8}}, and transition={reduced ? {duration:0} : spring}.
- **Evidence:**
```
ReturnGreeting.tsx:106 `initial={{ opacity: 0, y: -8 }}` animate `{ opacity: 1, y: 0 }` with `transition={{ type: 'spring', stiffness: 260, damping: 24 }}` — no reduced-motion branch; import list (line 6-7) lacks useReducedMotionSafe.
```

#### [motivation-4] ReturnGreeting double-mounted (/dashboard + /learn) — double-stamps last_seen_at and shows on the wrong surface
*HIGH · functional · canvas: both · confidence: high*

- **Where:** src/app/(app)/dashboard/page.tsx:79 and src/app/(app)/learn/page.tsx:92 (component: ReturnGreeting.tsx:74-76)
- **Problem:** ReturnGreeting is rendered on BOTH /dashboard and /learn, and on mount it calls updateLastSeen() (stamps profiles.last_seen_at = now). Whichever page the user lands on first resets the clock; navigating to the other then computes ~0h away → 'same_day' → no greeting. So the greeting becomes unreliable and frequently never shows on /learn (its intended home per spec 4.3: "It appears at the top of /learn"). Worse, showing a "Welcome back" greeting on /dashboard contradicts that page's own documented principle (page.tsx:98-100: it "reads as 'Progress', never 'Welcome back'").
- **Expected:** ReturnGreeting lives only at the top of /learn (spec 4.3). The dashboard/Progress view never greets.
- **Fix:** Remove the ReturnGreeting block from dashboard/page.tsx (lines 77-83). Keep it only on /learn. (Separately, last_seen_at should ideally be stamped once per session, not on every component mount.)
- **Evidence:**
```
dashboard/page.tsx:79 `<ReturnGreeting lastSeenAt=... />` while dashboard/page.tsx:100 comment says it "reads as 'Progress', never 'Welcome back'"; learn/page.tsx:92 also renders <ReturnGreeting>; ReturnGreeting.tsx:75 `void updateLastSeen();` runs on every mount.
```

#### [motivation-5] MotivatorCard is bottom-center on BOTH canvases — covers the mobile bottom nav and is mis-placed on desktop
*HIGH · visual · canvas: both · confidence: high*

- **Where:** src/components/learning/MotivatorCard.tsx:40
- **Problem:** The card uses `fixed bottom-6 left-1/2 -translate-x-1/2` on every breakpoint. Spec 4.2 requires: Mobile — "slides up from above the bottom CTA (never covering it)"; Desktop — "slides in top-right of the content column." At 375px the card sits 24px from the bottom, overlapping the fixed bottom nav (mobile breakpoint rule). On desktop it appears bottom-center instead of top-right.
- **Expected:** Mobile: positioned above the bottom nav/CTA, never overlapping. Desktop: anchored top-right of the content column.
- **Fix:** Use responsive positioning: on mobile place it with a bottom offset that clears the fixed bottom nav (e.g. bottom-[calc(env(safe-area-inset-bottom)+76px)] or above the bottom CTA), centered; on sm/desktop switch to top-right (e.g. sm:top-6 sm:right-6 sm:bottom-auto sm:left-auto sm:translate-x-0).
- **Evidence:**
```
MotivatorCard.tsx:40 `className="fixed bottom-6 left-1/2 z-40 w-full max-w-sm -translate-x-1/2 px-4 sm:px-0"`
```

#### [motivation-6] Non-mastered lesson_complete MotivatorCard violates DONE-screen ownership and contradicts the DONE message
*HIGH · consistency · canvas: both · confidence: high*

- **Where:** src/modules/learning/components/lesson-runner.tsx:346-350 + src/lib/motivator.ts:55-59
- **Problem:** On entering the 'done' phase, lesson-runner fires triggerMoment(mastered ? 'lesson_mastery_pass' : 'lesson_complete'). Spec 4.2 explicitly states: "lesson_complete is owned by the DONE screen (3.7), not a MotivatorCard, to avoid doubling the payoff." Worse, when NOT mastered the lesson_complete card reads "Lesson complete. One more objective cleared. Your readiness score just moved." — which directly contradicts the DONE screen rendered behind it, which says "Not yet — and that's fine." Telling a learner who failed the mastery check that an "objective cleared" and "readiness just moved" is both a doubled payoff and dishonest.
- **Expected:** No lesson_complete MotivatorCard at all (DONE screen owns completion). Only lesson_mastery_pass should fire a card, and only on a real pass.
- **Fix:** Change line 349 to only fire on mastery: `if (mastered) triggerMoment('lesson_mastery_pass');` Keep the trackEvent call. Remove the 'lesson_complete' entry from MOMENTS in motivator.ts (and its union type) since the DONE screen owns that payoff.
- **Evidence:**
```
lesson-runner.tsx:349 `triggerMoment(mastered ? 'lesson_mastery_pass' : 'lesson_complete');`  |  motivator.ts:57-59 `headline: 'Lesson complete.', body: 'One more objective cleared. Your readiness score just moved.'`
```

#### [motivation-7] SessionPlanCard empty state uses retired vocabulary word "section"
*HIGH · copy · canvas: both · confidence: high*

- **Where:** src/components/learning/SessionPlanCard.tsx:43
- **Problem:** The empty-state copy reads "Nothing queued — open a section below to start your path." The LEDGER retires "topic", "module", and "section" from all user-facing copy (engine-internal only). The canonical vocabulary is Class > Paper > Unit > Chapter > Objective > Lesson.
- **Expected:** Use a canonical word, e.g. "open a unit below" or "open a chapter below."
- **Fix:** Replace "section" with "unit" (or "chapter"): "Nothing queued — open a unit below to start your path."
- **Evidence:**
```
SessionPlanCard.tsx:43 `Nothing queued — open a section below to start your path.`
```

### MEDIUM

#### [motivation-8] Mastery-pass MotivatorCard ignores {objectiveTitle} and rewrites spec copy
*MEDIUM · copy · canvas: both · confidence: high*

- **Where:** src/lib/motivator.ts:45-49
- **Problem:** Spec 4.2 copy for lesson_mastery_pass is "Mastered. {objectiveTitle} is yours." The implementation renders a static "Mastered. / That objective is yours — locked in your review queue until exam day." The objective title is never interpolated (getMoment takes only a type and cannot receive the title), so the card is generic and off-copy.
- **Expected:** "Mastered. {objectiveTitle} is yours." with the real objective title.
- **Fix:** Allow getMoment to accept interpolation params (e.g. { objectiveTitle }) and produce body "{objectiveTitle} is yours."; pass objectiveTitle from lesson-runner's triggerMoment for the mastery_pass case.
- **Evidence:**
```
motivator.ts:47-48 `headline: 'Mastered.', body: "That objective is yours — locked in your review queue until exam day."`
```

#### [motivation-9] MotivatorCard missing the spec's accent left-edge, glyph, and shadow-card token
*MEDIUM · visual · canvas: both · confidence: high*

- **Where:** src/components/learning/MotivatorCard.tsx:46-52
- **Problem:** Spec 4.2 design: "A compact card (surface-1, shadow-card, accent left-edge), one line of text + a small relevant glyph (a check, a spark)." The implementation uses shadow-xl (not the shadow-card token), has no accent left-edge, and renders no glyph.
- **Expected:** surface-1 + shadow-card, an indigo accent left edge, and a small check/spark glyph beside the line.
- **Fix:** Add an accent left edge (e.g. border-l-4 border-l-accent), switch shadow-xl → shadow-card, and render a small lucide glyph (Check / Sparkles) per moment type to the left of the text.
- **Evidence:**
```
MotivatorCard.tsx:46 `className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface-1 p-4 shadow-xl"` — no border-l accent, no icon import other than X.
```

#### [motivation-10] MotivatorCard dismiss timer ignores reduced-motion (no 5s) and does not pause on hover/focus
*MEDIUM · accessibility · canvas: both · confidence: high*

- **Where:** src/components/learning/MotivatorCard.tsx:9,27-31
- **Problem:** Spec 4.2: reduced-motion should auto-dismiss after a slightly longer 5s (so it is readable without motion cueing), and "hovering/focusing it pauses the dismiss timer" (the stated basis for WCAG 2.2.1 compliance). The implementation hardcodes AUTO_DISMISS_MS = 4000 regardless of reduced-motion and has no hover/focus pause handlers.
- **Expected:** 5000ms when reduced-motion is on; timer pauses while the card is hovered or focused and resumes on leave/blur.
- **Fix:** Use 5000ms when useReducedMotionSafe() is true; add onMouseEnter/onFocus to clear the timeout and onMouseLeave/onBlur to restart it.
- **Evidence:**
```
MotivatorCard.tsx:9 `const AUTO_DISMISS_MS = 4000;`  +  effect (27-31) sets a single timeout with no pause logic; reduced flag is only used for the animation branch.
```

#### [motivation-11] MotivatorCard / WeeklyAnchorCard / ReturnGreeting dismiss buttons are below the 44px tap target
*MEDIUM · accessibility · canvas: mobile · confidence: high*

- **Where:** MotivatorCard.tsx:53-60; WeeklyAnchorCard.tsx:113-120; ReturnGreeting.tsx:115-122
- **Problem:** The X dismiss buttons are p-1 (4px) around a 14-16px icon, yielding a ~22-24px hit area — well under the LEDGER minimum 44px tap target. These are primary dismiss affordances on the mobile primary canvas.
- **Expected:** All interactive controls ≥44px tap target.
- **Fix:** Increase padding to give a ≥44px target (e.g. p-2.5 with min-h-11 min-w-11, or add -m-2 to expand the hit area without changing layout).
- **Evidence:**
```
MotivatorCard.tsx:57 `className="mt-0.5 shrink-0 rounded-md p-1 ..."` with `<X size={16} />`; WeeklyAnchorCard.tsx:117 same with size={14}; ReturnGreeting.tsx:119 same with size={16}.
```

#### [motivation-12] FirstBeginMoment Begin button is left-aligned (self-start), not bottom-anchored full-width on mobile
*MEDIUM · visual · canvas: mobile · confidence: high*

- **Where:** src/components/learning/FirstBeginMoment.tsx:65-67
- **Problem:** Spec 4.1: "Mobile: button bottom-anchored, 52px. Desktop: centered." The implementation renders <Button size="lg" className="self-start"> — a left-aligned button inside a centered card. On the mobile primary canvas this is neither bottom-anchored, full-width, nor centered, and is a Fitts's-law miss for the single threshold CTA.
- **Expected:** Mobile: full-width, bottom-anchored, ≥52px tall Begin button; desktop: centered.
- **Fix:** Make the button full-width and bottom-anchored on mobile (e.g. className="w-full sm:self-center" with a min-h of 52px), centered on desktop.
- **Evidence:**
```
FirstBeginMoment.tsx:65 `<Button size="lg" onClick={begin} className="self-start">`
```

#### [motivation-14] WeeklyAnchorCard copy omits the "{reviewsDone} reviews kept sharp" segment and the readiness count-up
*MEDIUM · copy · canvas: both · confidence: high*

- **Where:** src/components/learning/WeeklyAnchorCard.tsx:9-22,76-91
- **Problem:** Spec 4.8 body is "{objectivesMastered} objectives mastered · readiness {oldR}% → {newR}% · {reviewsDone} reviews kept sharp." The component has no reviewsDone prop and never renders the reviews segment. Spec also says "The readiness delta animates a small count-up" — the delta is plain static text.
- **Expected:** Include the reviews-kept-sharp clause and animate the readiness delta count-up (reduced-motion: final value instantly).
- **Fix:** Add a reviewsDone prop and append "{reviewsDone} reviews kept sharp" to bodyLines; animate the readiness number with the shared count-up (useCountUp), gated on reduced motion.
- **Evidence:**
```
WeeklyAnchorProps (9-22) has no reviewsDone field; body build (76-91) only pushes objectives + readiness; delta is rendered as the static string deltaStr (71-74).
```

#### [motivation-15] WeeklyAnchorCard once-per-week gate uses localStorage, not the profile stamp (not cross-device)
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** src/components/learning/WeeklyAnchorCard.tsx:24,54-64
- **Problem:** Spec 4.8 implementation note: "show once per week via a last_weekly_anchor_at profile stamp." The component instead gates on localStorage ('weekly_anchor_last_iso_week'), so the card re-appears on each new device/browser and is lost in private mode, and the gate is set on mount before the learner has actually seen/read it.
- **Expected:** Gate via a server-side profiles.last_weekly_anchor_at stamp so the once-per-week rule holds across devices.
- **Fix:** Move the once-per-week gate server-side using profiles.last_weekly_anchor_at (compute the card visibility in the /learn loader and stamp via a server action when shown).
- **Evidence:**
```
WeeklyAnchorCard.tsx:24 `const STORAGE_KEY = 'weekly_anchor_last_iso_week';` and 56-60 read/write localStorage.
```

#### [motivation-16] StudyLog uses conflicting ARIA roles (role="img" parent with role="gridcell" children)
*MEDIUM · accessibility · canvas: both · confidence: high*

- **Where:** src/components/dashboard/StudyLog.tsx:69-91
- **Problem:** The grid wrapper has role="img" with aria-label "30-day study activity", but each cell has role="gridcell" and tabIndex={0} with its own aria-label. role="img" is an atomic graphic — its descendants are not exposed as an interactive grid, so 30 focusable gridcells inside an image is contradictory ARIA. Screen readers will either ignore the cell labels or expose a malformed structure.
- **Expected:** Either a single role="img" with one descriptive label and no focusable children, OR a proper role="grid" → role="row" → role="gridcell" structure with focusable cells.
- **Fix:** Drop role="img" from the wrapper and use role="grid" with role="row" wrappers and role="gridcell" cells (or keep cells as plain focusable buttons within a labelled group). Do not nest gridcells inside an img.
- **Evidence:**
```
StudyLog.tsx:72-74 `role="img" aria-label="30-day study activity"` wrapping cells at 88-90 `role="gridcell" tabIndex={0} aria-label={cellLabel(...)}`.
```

#### [motivation-17] Near-mastery nudge button drops the {minutes} estimate and reads "Finish off" not "Finish it off"
*MEDIUM · copy · canvas: both · confidence: medium*

- **Where:** src/modules/dashboard/resolver.ts:57-65
- **Problem:** Spec 4.5 button copy is "Finish it off ({minutes} min)" — the minute estimate is a key part of making the action concrete/low-friction. The resolver produces label "Finish off {title}" with no minutes and slightly altered wording. The multi-objective variant ("Three objectives are one session each from the pass line… Clear the near-misses") is also not implemented.
- **Expected:** Button "Finish it off ({minutes} min)" with the objective's estimated practice minutes; optional multi-near variant.
- **Fix:** Add the objective's est practice minutes to the near-mastery action and render "Finish it off ({minutes} min)" as the CTA label; optionally add the multi-near-mastery aggregate variant.
- **Evidence:**
```
resolver.ts:61 `label: \`Finish off ${t.title}\`,` — no minutes interpolated; reason matches spec.
```

### LOW

#### [motivation-13] FirstBeginMoment missing wordmark and the centered serif line per spec layout
*LOW · visual · canvas: both · confidence: medium*

- **Where:** src/components/learning/FirstBeginMoment.tsx:52-64
- **Problem:** Spec 4.1 design calls for a full-bleed overlay with "the wordmark small at top, the line centered (Display-2 serif)." The implementation renders a left-aligned card (max-w-md) with no wordmark and a left-aligned headline (no text-center).
- **Expected:** Small wordmark at top; centered Display-2 serif headline.
- **Fix:** Add a small wordmark at the top of the overlay and center the headline/sub (text-center) per the spec's threshold-moment layout.
- **Evidence:**
```
FirstBeginMoment.tsx:60 `<h2 className="font-serif text-display-2 font-semibold text-text">` (no text-center); no wordmark element present.
```

#### [motivation-18] MotivatorCard uses a y-slide spring instead of the spec's milestonePop; headline is 15px
*LOW · interaction · canvas: both · confidence: medium*

- **Where:** src/components/learning/MotivatorCard.tsx:41-48
- **Problem:** Spec 4.2 motion is "milestonePop in, fade out." The card instead slides from y:20 with a spring. Minor, but off the shared motion language (motion.ts exports milestonePop for exactly this). Also the headline is text-[15px], just below the ledger's 16px body minimum (acceptable since it is not an input, but worth tightening).
- **Expected:** Use the milestonePop variant for entrance; headline ≥16px.
- **Fix:** Drive the entrance with the exported milestonePop variant (gated on reduced motion); bump the headline to text-base (16px).
- **Evidence:**
```
MotivatorCard.tsx:41 `initial={... { opacity: 0, y: 20 }}`; line 48 `text-[15px]`.
```

#### [motivation-19] StudyLog cell popover omits the objective count from the spec copy
*LOW · copy · canvas: both · confidence: medium*

- **Where:** src/components/dashboard/StudyLog.tsx:24-29,93-95
- **Problem:** Spec 4.4: tapping a cell shows "12 questions · 1 objective". The tooltip only renders "{date} — {q} questions" with no objective count.
- **Expected:** Tooltip/popover includes the objectives touched that day, e.g. "12 questions · 1 objective".
- **Fix:** Add an objectives-touched count to the study_days data and append "· N objective(s)" to the cell label/tooltip.
- **Evidence:**
```
StudyLog.tsx:28 `return \`${dateStr} — ${q} question${q === 1 ? '' : 's'}\`;` — no objective count; StudyDayEntry type has no objectives field.
```

#### [motivation-20] StreakIndicator comment claims amber styling and ships an off-system serif caption
*LOW · consistency · canvas: both · confidence: high*

- **Where:** src/components/ui/streak-indicator.tsx:8-10,43-45
- **Problem:** Secondary to its retirement: the component's doc comment says "an active streak reads amber" but the code uses text-accent (indigo) for the lit state — a stale/misleading comment that could mislead future edits, and amber would itself be a color-state violation (amber = needs-work, never earned). The "Day streak" caption uses font-saira, which (per tailwind.config.ts:61 / globals.css:99) aliases to the serif family — serif on a tiny uppercase UI caption is off the type ledger (Inter for UI, Space Mono for instrument numbers).
- **Expected:** If the component survives at all, no amber for an 'earned' state and no serif on UI captions. (Preferred: remove the component entirely per finding above.)
- **Fix:** Remove the component with the streak (preferred). If kept anywhere, delete the stale amber comment and switch the caption off font-saira to font-sans (Inter).
- **Evidence:**
```
streak-indicator.tsx:9 comment "an active streak reads amber" vs line 44 `lit ? 'text-accent' : 'text-text'`; line 43 `font-saira` → globals.css:99 `--font-saira: var(--font-serif)`.
```

#### [motivation-21] ReturnGreeting does not hide on scroll and has mislabeled bucket comments
*LOW · state · canvas: both · confidence: medium*

- **Where:** src/components/dashboard/ReturnGreeting.tsx:9-14,94
- **Problem:** Spec 4.3 says the banner "Auto-hides after 8s (or on scroll)." Only the 8s timer is implemented; there is no scroll-to-hide. Separately, the ReturnState union comments mislabel buckets ('few_days // 2–3 days', 'week // 4–7 days') even though the thresholds (returnState) match spec (1–3 / 3–7 days) — cosmetic but can mislead maintenance.
- **Expected:** Hide on first scroll in addition to the 8s timer; comments matching the actual thresholds.
- **Fix:** Add a one-shot scroll listener that hides the banner; correct the bucket comments to '1–3 days' and '3–7 days'.
- **Evidence:**
```
ReturnGreeting.tsx:94 `const t = setTimeout(() => setVisible(false), AUTO_HIDE_MS);` (no scroll listener); lines 11-12 comments '2–3 days' / '4–7 days'.
```

#### [motivation-22] WeeklyAnchorCard exit animation is not reduced-motion gated
*LOW · interaction · canvas: both · confidence: high*

- **Where:** src/components/learning/WeeklyAnchorCard.tsx:105-108
- **Problem:** The card gates initial (reduced ? false : {y:-6}) but the exit and animate y values are not gated, so on dismiss it still translates on the y-axis for reduced-motion users (animate is {opacity:1,y:0}; exit {opacity:0,y:-6}).
- **Expected:** Under reduced motion, enter/exit should be opacity-only with zero layout shift.
- **Fix:** Gate animate/exit on the reduced flag too: exit={reduced ? {opacity:0} : {opacity:0,y:-6}} and transition duration 0 when reduced.
- **Evidence:**
```
WeeklyAnchorCard.tsx:107 `exit={{ opacity: 0, y: -6 }}` (unconditional) and line 106 `animate={{ opacity: 1, y: 0 }}`.
```

## 3.7 Progress visualization & dashboard

*5 HIGH · 10 MEDIUM · 3 LOW (CRITICALs for this area are in §2).*

**Area assessment:** The Progress surface is feature-rich but violates the spec's single most important cross-cutting rule for this area: it shows TWO divergent readiness numbers on the same page (StudyPlanCard's averageMastery/80 "% to exam-ready" vs the ExamMap/Trajectory's computeReadiness "% ready"), which the spec (line 837) explicitly forbids. The headline ExamMap green-mark count is computed by a different algorithm than the grid it sits above, so the "X of 100 marks" number can disagree with the green cells the learner counts — corroding the exact honesty instrument 5.1 is built on. The signature Readiness Ring (5.2: "Readiness" label, 65 summit tick, pass-line captions) is effectively not built — only a plain ProgressRing with no summit. On mobile (the primary canvas), the ExamMap makes each 31px mark its own button with no block tap target, no BottomSheet, and no region state-copy — and wraps 100 interactive buttons inside role="img", which hides them from assistive tech. The 'confirm' band is rendered as grey "Not yet tested" on the ExamMap but emerald "Solid" on the MasteryGrid. Retired vocab "topic/topics" leaks into the user-facing study-plan message. Plus several color-state misuses (indigo where amber belongs), a spinner instead of a content skeleton, and missing desktop "Marks at risk" panel.

### HIGH

#### [progress-2] ExamMap headline green-mark count doesn't match the grid's actual emerald cells
*HIGH · honesty · canvas: both · confidence: high*

- **Where:** /dashboard — src/app/(app)/dashboard/page.tsx:55-64 (greenMarks) vs src/modules/learning/components/exam-map.tsx:145-199 (allocateCells)
- **Problem:** page.tsx computes greenMarks as Σ(sectionWeight / objectivesInSection) over solid objectives, rounded once. The ExamMap independently allocates per-objective integer cells via two-step largest-remainder scaled to exactly 100. The header number and the count of emerald cells in the grid are produced by different math and will disagree by rounding, so "{green} of 100 marks" can contradict the green a learner counts on the grid.
- **Expected:** Spec 5.1/IMPLEMENTATION NOTES: greenMarks = sum of marks over solid objectives, i.e. the same allocation the grid renders. The green number is the honesty instrument — it must equal the emerald cells.
- **Fix:** Compute greenMarks inside ExamMap from the same allocateCells() result (sum of `marks` for objectives whose band==='solid'), and surface it via a callback or render it internally. Stop computing a separate approximation in page.tsx.
- **Evidence:**
```
page.tsx:56 `const greenMarks = Math.round(examObjectives.filter((o) => o.band === 'solid').reduce((sum, o) => { const sectionMark = sectionWeights[o.sectionKey] ?? 0; const inSection = examObjectives.filter((x) => x.sectionKey === o.sectionKey).length; return sum + (inSection > 0 ? sectionMark / inSection : 0); }, 0))`
```

#### [progress-3] Signature Readiness Ring (5.2) not implemented — no summit tick, no "Readiness" label/captions
*HIGH · functional · canvas: both · confidence: high*

- **Where:** /dashboard — src/modules/dashboard/components/study-plan-card.tsx:20-24; no GaugeDial/ProgressRing with summitValue on the page
- **Problem:** Spec 5.2 mandates a Readiness Ring as the headline gauge on the Progress surface: center number, label "Readiness", a summit tick at 65, and a state caption ("{65-r} points to the pass line." / "Above the pass line — now prove it with two timed mocks." / "Exam-ready..."). The dashboard only has StudyPlanCard's plain ProgressRing (no summitValue support exists on ProgressRing at all), labeled "% to exam-ready", with none of the captions. GaugeDial supports summitValue but is never used with summitValue=65 on this page (ClimbSummary uses it with no summit).
- **Expected:** A 180px (mobile)/220px (desktop) ring using GaugeDial summitValue=65, label "Readiness", value = overview.readiness.score, with the three pass-line captions.
- **Fix:** Add a Readiness Ring to the Progress header using GaugeDial with summitValue={65}, value={overview.readiness.score}, label="Readiness", plus the spec's pass-line caption logic. Either extend ProgressRing with a summit tick or use GaugeDial.
- **Evidence:**
```
study-plan-card.tsx:20 `<ProgressRing value={plan.readinessPercent} size={88} label={`${plan.readinessPercent}% to exam-ready`} />` ; progress-ring.tsx has no summit/tick prop; climb-summary.tsx:45 `<GaugeDial value={averageMastery} ... size={120} />` (no summitValue)
```

#### [progress-4] ExamMap mobile: per-mark 31px buttons, no block tap target, no BottomSheet, no region copy
*HIGH · interaction · canvas: mobile · confidence: high*

- **Where:** src/modules/learning/components/exam-map.tsx:288-298, 324-344 (GridCell) + exam-map-drillable.tsx:19
- **Problem:** Each mark renders as its own 31px button (below the 44px tap minimum), and tapping calls onDrill directly (router.push to /practice) — there is no objective-level block tap target and no BottomSheet. The spec's region state copy ("Solid. These marks are yours." / "Shaky at {m}% — one session crosses the line." / etc.) and the "Open {objective} →" button never appear; instead the user is navigated away instantly. The Radix Tooltip carrying the only descriptive text does not open on touch.
- **Expected:** Spec 5.1 MOBILE: "the block (objective) is the tap target (always ≥44px even if a 1-mark objective is one 31px cell — pad the hit area), opening a BottomSheet" with the region copy + drill button.
- **Fix:** Make the objective block (not each cell) a single tap target with a ≥44px padded hit area, and on tap open a BottomSheet showing the spec's region state line + an "Open {objectiveTitle} →" drill button. Reserve direct navigation for the sheet's button.
- **Evidence:**
```
exam-map.tsx:290 `'w-[31px] h-[31px] sm:w-[44px] ...'` ; exam-map.tsx:282 `const handleClick = () => { if (cell.objective && onDrill) { onDrill(cell.objective.objectiveId); } }` ; exam-map.tsx:328-333 `<button ... onClick={handleClick} ...>`
```

#### [progress-5] ExamMap grid wraps interactive buttons inside role="img" (hidden from assistive tech)
*HIGH · accessibility · canvas: both · confidence: medium*

- **Where:** src/modules/learning/components/exam-map.tsx:592-602
- **Problem:** The grid container has role="img" but contains 100 interactive <button> cells plus sr-only labels. Per ARIA, a role="img" element is exposed as a single graphic and its descendants are treated as presentational, so the cell buttons (and their aria-labels) are not reachable/announced by screen readers. The interactive map becomes inaccessible to AT users.
- **Expected:** Interactive cells must remain in the accessibility tree (WCAG 2.1 AA, Part 0.9). Don't nest focusable controls inside role="img".
- **Fix:** Remove role="img" from the interactive grid (use role="group"/list with an aria-label, or move the summary aria-label to a separate visually-hidden text node). Keep the buttons in the tree. If a static image summary is also wanted, render it as a separate aria-hidden visual plus an accessible interactive grouping.
- **Evidence:**
```
exam-map.tsx:593 `role="img" aria-label={`10 by 10 exam mark grid. ${greenMarks} marks solid, ${readinessPct}% readiness predicted.`}` wrapping `{flatCellElements}` which are <button> elements (exam-map.tsx:328).
```

#### [progress-7] Retired vocab "topic/topics" in user-facing study-plan message
*HIGH · copy · canvas: both · confidence: high*

- **Where:** src/modules/dashboard/study-plan.ts:78-86 (rendered by study-plan-card.tsx:38 Callout {plan.message})
- **Problem:** The study-plan message shown in StudyPlanCard uses the retired word "topic(s)": "Master about N topics per day..." and "N topics left to reach exam-ready...". The adjacent Stat label correctly uses "Objectives / day", making the inconsistency obvious.
- **Expected:** Ledger VOCABULARY: "topic", "module", "section" are retired from user-facing copy. Use "objective(s)".
- **Fix:** Replace 'topic'/'topics' with 'objective'/'objectives' in both message branches in study-plan.ts.
- **Evidence:**
```
study-plan.ts:78 `message = `Master about ${topicsPerDay} ${topicsPerDay === 1 ? 'topic' : 'topics'} per day to be exam-ready in time.`` ; :84 `message = `${topicsRemaining} ${topicsRemaining === 1 ? 'topic' : 'topics'} left to reach exam-ready...``
```

### MEDIUM

#### [progress-6] 'confirm' band rendered inconsistently: grey "Not yet tested" on ExamMap, emerald "Solid" on MasteryGrid
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** src/modules/learning/components/exam-map.tsx:67-68,77 vs src/modules/learning/components/mastery-grid.tsx:28,40-42; greenMarks filter page.tsx:58
- **Problem:** An objective in the 'confirm' band (≥80 mastery, awaiting attempt-count confirmation) shows as grey "Not yet tested" on the ExamMap and is excluded from greenMarks, but shows as emerald "Solid" and is counted as solid on the MasteryGrid. The same objective appears in opposite states across the two instruments on the same page, and the green-mark count understates confirmed-high objectives.
- **Expected:** One meaning everywhere (ledger color-state). 'confirm' is near-solid (high mastery, needs ≥5 attempts), not untested — both instruments must treat it identically.
- **Fix:** Decide one rendering for 'confirm' (recommended: its own indigo/labelled "confirm" state, or consistently near-solid) and apply it in BAND_COLOR/BAND_LABEL of both components and in the greenMarks/solid counts. Do not show it grey in one place and emerald in another.
- **Evidence:**
```
exam-map.tsx:67 `confirm: '#eef1f6', // treated as untouched visually` and :77 `confirm: 'Not yet tested'` ; mastery-grid.tsx:28 `confirm: '#059669'` and :40-42 returns 'Solid'; page.tsx:58 `.filter((o) => o.band === 'solid')` excludes confirm.
```

#### [progress-8] AnalyticsStrip "Overall mastery" hardcoded to indigo regardless of value
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** src/modules/dashboard/components/analytics-strip.tsx:16-20 + src/components/ui/stat.tsx:16
- **Problem:** The Overall mastery Stat is hardcoded tone="amber", and Stat maps amber → text-accent, i.e. indigo #4f46e5. So overall mastery always renders indigo whether it's 90% or 10%. Indigo is reserved for the single next-action/now/live focus, not a static status metric, and the value never reflects its mastery zone.
- **Expected:** Color-state: one meaning everywhere. A mastery readout should be emerald (good ≥80), indigo-bright (mid 45-79), or amber (low <45) per masteryTone — never permanently indigo-accent.
- **Fix:** Drive the Overall mastery tone from masteryTone(averageMastery) (or add a value-toned variant to Stat). Also rename/realign Stat's tone keys so 'amber' doesn't render indigo — the current mapping (amber→indigo, live→emerald) is misleading.
- **Evidence:**
```
analytics-strip.tsx:16-20 `<Stat value={`${Math.round(learnerState.averageMastery)}%`} label="Overall mastery" tone="amber" />` ; stat.tsx:16 `amber: 'text-accent',`
```

#### [progress-9] WeakAreas progress bars render indigo where amber (needs-work) belongs
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** src/modules/dashboard/components/weak-areas.tsx:45 + src/components/ui/progress-bar.tsx:30
- **Problem:** WeakAreas lists the lowest-mastery objectives but renders each ProgressBar with the default solid bg-accent (indigo). For below-pass/weak topics the fill should read amber per the color-state system. The row even pairs an amber badge with an indigo bar, contradicting itself.
- **Expected:** Amber #d97706 = needs-work/below pass line. Weak-area bars should be amber (or value-toned), not the indigo accent.
- **Fix:** Give ProgressBar a toned mode driven by masteryTone, or pass an amber fill for weak-area bars so the bar color matches the amber badge and the needs-work meaning.
- **Evidence:**
```
weak-areas.tsx:45 `<ProgressBar value={t.score} label={`${t.title} mastery`} />` ; progress-bar.tsx:30 `... gradient ? 'bg-progress' : 'bg-accent'` (default indigo)
```

#### [progress-10] Dashboard route loading is a centered spinner, not a content-shaped skeleton
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** src/app/(app)/loading.tsx:4-10 + src/components/ui/state.tsx:42-45
- **Problem:** The (app) route loading fallback (covers /dashboard) renders LoadingState, which is a Loader2 animate-spin spinner with the label "Loading your workspace…", centered in a 60vh box. The ledger requires skeletons shaped like the real content for every route loading state, not a spinner.
- **Expected:** Ledger MOTION: "Skeletons (not spinners) for every route loading state, shaped like the real content."
- **Fix:** Add a dashboard-specific loading.tsx (or skeleton in the (app) group) that renders skeleton placeholders matching the page composition: analytics strip tiles, study-plan/weak-areas cards, the 10×10 grid, the trajectory, and the mastery grid.
- **Evidence:**
```
loading.tsx:5-8 `<div className="grid min-h-[60vh] place-items-center"><LoadingState label="Loading your workspace…" /></div>` ; state.tsx:45 `<Loader2 className="h-7 w-7 animate-spin text-accent" aria-hidden="true" />`
```

#### [progress-11] ExamMap missing spec subtitle and uses abbreviated legend; honest caption wording off
*MEDIUM · copy · canvas: both · confidence: high*

- **Where:** src/app/(app)/dashboard/page.tsx:148-160 (no subtitle) + src/modules/learning/components/exam-map.tsx:440-445,426-429
- **Problem:** The required subtitle "This is the {paperLabel} exam, weighted the way SOPEEC weights it. Green is marks you can count on today." is absent (page renders only the h2 title). The legend uses bare labels ("Solid ✓", "Shaky", "Needs work", "Not yet tested") instead of the spec's descriptive chips ("Solid — you've got these", etc.). The honest caption drops the leading "This is".
- **Expected:** Spec 5.1 EXACT COPY: title + subtitle + the descriptive legend phrases + "This is our best prediction from your practice — not a guarantee. Two timed mocks confirm it."
- **Fix:** Add the subtitle line under the ExamMap title using paperLabel; update LEGEND_ITEMS to the spec phrasing; prefix the honest caption with "This is".
- **Evidence:**
```
exam-map.tsx:440-445 LEGEND_ITEMS labels are short; exam-map.tsx:427 `Our best prediction from your practice — not a guarantee.` (missing "This is"); page.tsx:150-152 renders only the h2 title with no subtitle.
```

#### [progress-12] ExamMap rings the weakest block, not the flow-engine recommended-next objective
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** src/modules/learning/components/exam-map.tsx:507,522-534,295
- **Problem:** The indigo ring (ring-accent) is applied to the highest-marks weak/shaky objective (findWeakestObjective), but the spec says the ring marks the objective the FLOW ENGINE recommends ("you are here / next"). No resume/recommended-next data is passed to ExamMap, so the "now/next" affordance is wrong.
- **Expected:** Spec 5.1 MOBILE: "A 1px 'you are here / next' indigo ring marks the objective the flow engine recommends."
- **Fix:** Pass the flow-engine's recommended/resume objectiveId into ExamMap and ring that block with the indigo accent. Use the amber/weakest ranking only for the "Drill your weakest marks" CTA and the desktop Marks-at-risk list, not for the "you are here" ring.
- **Evidence:**
```
exam-map.tsx:507 `const weakest = React.useMemo(() => findWeakestObjective(allocated), [allocated]);` ; :534 `const isHighlighted = alloc.objective.objectiveId === weakestId;` ; :295 `isHighlighted && 'ring-2 ring-accent ring-inset'`
```

#### [progress-13] ExamMap desktop "Marks at risk" triage panel is missing
*MEDIUM · functional · canvas: desktop · confidence: high*

- **Where:** src/modules/learning/components/exam-map.tsx:579-620
- **Problem:** The desktop layout (spec 5.1 DESKTOP) calls for the grid on the left ~60% and a ranked "Marks at risk" panel on the right ~40% (amber/grey objectives sorted by marks-at-stake, each a row with marks/state/Drill, with linked highlighting). The component renders only the grid + legend + a single ghost "Drill your weakest marks" button; there is no panel and no linked highlighting.
- **Expected:** Spec 5.1 DESKTOP: side panel of marks-at-risk rows with Drill buttons; 768px breakpoint drops it below the grid.
- **Fix:** Add a responsive layout: on lg+, place the grid in a ~60% column and a "Marks at risk" panel (sorted weak/grey by marks) in a ~40% column with Drill rows and linked hover highlighting; collapse to below-grid at 768px.
- **Evidence:**
```
exam-map.tsx:579-620 returns a single-column <section> (header, grid, legend, one Button); no marks-at-risk list, no md:grid-cols layout.
```

#### [progress-14] ExamMap "Drill your weakest marks" CTA is a small ghost button, not the bottom-anchored full-width primary
*MEDIUM · interaction · canvas: mobile · confidence: high*

- **Where:** src/modules/learning/components/exam-map.tsx:607-619
- **Problem:** The weakest-marks action is rendered as variant="ghost" size="sm" in normal flow. The mobile spec requires a bottom-anchored, full-width primary CTA. As a small ghost button it is low-affordance and not thumb-zone anchored.
- **Expected:** Spec 5.1 MOBILE: "a 'Drill your weakest marks' button (bottom-anchored) that routes to the highest-weight amber objective." Ledger: mobile bottom-anchored full-width primary CTA.
- **Fix:** Render the CTA as a full-width primary button, bottom-anchored on mobile (w-full, primary variant, ≥44px). Target the highest-weight amber (weak) objective specifically rather than weak-or-shaky.
- **Evidence:**
```
exam-map.tsx:610-617 `<Button variant="ghost" size="sm" onClick={() => onDrill(weakest.objective.objectiveId)} ...>Drill your weakest marks</Button>`
```

#### [progress-15] MasteryGrid cells are 36px (<44px) tap targets with tooltip-only region copy on touch
*MEDIUM · interaction · canvas: mobile · confidence: high*

- **Where:** src/modules/learning/components/mastery-grid.tsx:63-95
- **Problem:** Objective cells are h-9 w-9 (36px) — below the 44px tap minimum (spec 5.3 says ~40px; ledger floor is 44px). The only region copy lives in a Radix Tooltip, which doesn't open on touch, so mobile users tapping a cell are navigated straight to /learn/[id] with no region state line/sheet. hover:opacity-75 is also a sticky-hover artifact on touch.
- **Expected:** Spec 5.3 MOBILE: "~40px rounded cells ... tap → sheet" reusing the exam-map region sheet; ledger tap targets ≥44px.
- **Fix:** Increase cell hit area to ≥44px (pad the tap target if keeping a 40px visual), and open a BottomSheet with the region state copy + drill button on tap (share the exam-map sheet). Remove hover-only affordances as the sole interaction on touch.
- **Evidence:**
```
mastery-grid.tsx:66 `'h-9 w-9 cursor-pointer rounded-md transition-opacity hover:opacity-75 ...'` ; :85-95 region info is in `<TooltipContent>` only; :79-81 onClick routes via onDrill with no sheet.
```

#### [progress-16] Fresh-learner callout references a diagnostic "above" that isn't on this page
*MEDIUM · copy · canvas: both · confidence: high*

- **Where:** src/app/(app)/dashboard/page.tsx:122-127
- **Problem:** The new-learner Callout says "Take the placement diagnostic above and the academy personalizes everything to you," but the page comment (lines 116-118) explicitly states there is no next-action/diagnostic CTA on this Progress view — the diagnostic lives on /learn. "above" points at nothing, leaving a fresh user with no way to act (dead-end guidance).
- **Expected:** Copy must reference an actual on-screen action or link to /learn where the diagnostic lives.
- **Fix:** Rewrite the callout to link to the diagnostic on /learn (e.g. "Start with your placement on your Learn home →") instead of saying "above". Remove the dangling locational reference.
- **Evidence:**
```
page.tsx:124-126 `New here? Your gauges read zero until you've practiced — that's expected. Take the placement diagnostic above and the academy personalizes everything to you.` with no diagnostic element above it.
```

### LOW

#### [progress-17] ReadinessTrajectory has no point interaction and no Y-axis 0/100 labels; mobile lacks X-axis dates
*LOW · interaction · canvas: both · confidence: high*

- **Where:** src/modules/learning/components/readiness-trajectory.tsx:350-480,522-545
- **Problem:** Spec 5.4 calls for tap-a-point → week summary (mobile) and hover tooltips per point (desktop); the chart renders only a today dot with no per-point hit/hover targets. The Y-axis 0–100 is not labeled (only the 65 PASS line is drawn). Week/date X-axis labels render on desktop only; the mobile chart shows no date axis. (Note: with real readiness_snapshots being a known gap, the chart currently always shows the empty state — these are rendering-path bugs to fix once data exists.)
- **Expected:** Spec 5.4: Y-axis 0–100 drawn; per-point tap (mobile)/hover (desktop); mobile shows the exam marker + dates.
- **Fix:** Add 0 and 100 (and 65) Y-axis labels; render interactive point markers with tap/hover handlers and a small tooltip/sheet; show compact date labels on the mobile chart (at least the exam marker, which is already conditional).
- **Evidence:**
```
readiness-trajectory.tsx:469-477 renders a single `<circle>` today marker, no interactive points; no Y-axis tick text; :532-545 WeekLabels only inside `hidden lg:block`.
```

#### [progress-18] ExamMap and MasteryGrid drill to different destinations for the same objective
*LOW · consistency · canvas: both · confidence: high*

- **Where:** src/modules/learning/components/exam-map-drillable.tsx:15-19 vs src/modules/learning/components/mastery-grid-drillable.tsx:16
- **Problem:** Tapping an objective on the ExamMap routes to /practice?topic={id}, but tapping the same objective on the MasteryGrid routes to /learn/{id}. Two instruments on the same Progress page send the user to different surfaces for the same objective.
- **Expected:** Consistent, predictable drill destination per spec (region → /learn/[objectiveId] or review/practice) across both grids.
- **Fix:** Choose one canonical drill destination (or one per intent) and apply it consistently; if the ExamMap should drill to practice and the MasteryGrid to learn, document the intent and surface it in the region sheet copy ("Drill" vs "Open").
- **Evidence:**
```
exam-map-drillable.tsx:19 `onDrill={(objectiveId) => router.push(`${drillPath}?topic=${objectiveId}`)}` (drillPath defaults '/practice') vs mastery-grid-drillable.tsx:16 `router.push(`/learn/${objectiveId}`)`
```

#### [progress-19] Untested grey hex inconsistent between gauges (#e5e8ef) and maps (#eef1f6)
*LOW · visual · canvas: both · confidence: medium*

- **Where:** src/contracts/mastery.ts:31 vs src/modules/learning/components/exam-map.tsx:65-68 / mastery-grid.tsx:30
- **Problem:** MASTERY_TONE_COLOR.empty is #e5e8ef (used by GaugeDial/ProgressRing for the empty zone), while the ExamMap and MasteryGrid use #eef1f6 for untouched/untested cells. The ledger specifies grey surface-2 = #eef1f6 for not-started/empty. The two greys differ slightly across instruments on the same page.
- **Expected:** One not-started grey everywhere: surface-2 #eef1f6 (ledger color-state).
- **Fix:** Align the empty/not-started grey to the ledger value #eef1f6 (surface-2) across MASTERY_TONE_COLOR and the grid palettes.
- **Evidence:**
```
mastery.ts:31 `empty: '#e5e8ef',` vs exam-map.tsx:66 `untouched: '#eef1f6'` and mastery-grid.tsx:30 `untouched: '#eef1f6'`
```

## 3.8 Review / SRS & Practice

*2 HIGH · 2 MEDIUM · 0 LOW (CRITICALs for this area are in §2).*

**Area assessment:** Engine math correct (PASS_MARK 0.65, blanks count, SM-2/ZPD/mastery, safe stripping). Output size-capped; descriptions terse.

### HIGH

#### [review-1] Review shows a missed answer in red (color-state + no-red-flash)
*HIGH · consistency · canvas: both · confidence: high*

- **Where:** review-runner.tsx:249; option-button.tsx:29,42
- **Problem:** Wrong recall Callout uses tone fault (red) and the wrong option uses bg-danger-soft (red). Ledger: missed answer is amber, red is destructive only, no red flash.
- **Expected:** Missed answer and wrong option read amber; never red.
- **Fix:** Set review-runner.tsx:249 wrong tone to amber; change optionButtonVariants wrong to amber and keyToneClass wrong to text-warning.
- **Evidence:**
```
Callout tone isCorrect live else fault; wrong: border-danger bg-danger-soft
```

#### [review-2] Review silently loses SM-2 persistence on session expiry
*HIGH · functional · canvas: both · confidence: high*

- **Where:** review-runner.tsx:140-150; persistence.ts:47-60
- **Problem:** ReviewRunner discards recordReview result; recordReview has no sessionExpired flag when the user is null after a lapse, so SM-2 updates drop silently. Practice surfaces expiry via a role alert banner.
- **Expected:** Review surfaces a lapsed session like Practice.
- **Fix:** Make recordReview return sessionExpired and render the sessionExpired Callout practice-runner.tsx:149-160 uses.
- **Evidence:**
```
void recordReview(...) result discarded
```

### MEDIUM

#### [review-3] No loading skeletons and dead-end empty/completion states
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** missing review/loading.tsx, practice/loading.tsx; review-runner.tsx:103-124; practice-runner.tsx:91-97
- **Problem:** Both routes force-dynamic and await I/O with no loading.tsx (ledger requires skeletons). EmptyState supports an action prop but All caught up, Review complete, and No practice questions yet omit it (dead-ends).
- **Expected:** Skeletons during the await and a forward CTA on every terminal state.
- **Fix:** Add loading.tsx for both routes; pass an action to each EmptyState linking to /practice or the course path.
- **Evidence:**
```
dynamic force-dynamic, no loading.tsx; EmptyState has no action prop
```

#### [review-4] Mobile sizing and copy nits
*MEDIUM · visual · canvas: mobile · confidence: medium*

- **Where:** option-button.tsx:22; practice-runner.tsx:244-253; review-runner.tsx:236-241,183,207-208; answer-feedback.tsx:45
- **Problem:** OptionButton ~51px (under 54px) with 15.5px text (under 16px); primary CTAs inline not bottom-anchored full-width. LOW: SM-2 jargon and color misuse (lapses red, Card Stat amber); practice wrong feedback grey not amber; masteryScore discarded; next-due hidden; adaptive 6.1/6.2 absent (known gap).
- **Expected:** Options 54px/16px; full-width bottom-anchored mobile CTA; amber wrong feedback; plain copy.
- **Fix:** Add min-h 54px and 16px text; fullWidth Button on mobile; set answer-feedback.tsx:45 amber; relabel badges; track 6.1/6.2.
- **Evidence:**
```
base px-4 py-3.5 text 15.5px no min-h; mt-6 flex justify-between
```

## 3.9 Exam simulation

*4 HIGH · 11 MEDIUM · 5 LOW (CRITICALs for this area are in §2).*

**Area assessment:** Two divergent exam runners exist where the spec mandates ONE unified timed runner, and they violate the spec in opposite ways. The standalone /exam ExamRunner is close to spec (pre-start, navigator, flag, CodeLookup, blank-confirm, calm→amber timer) but has real defects: it uses an MM:SS clock that reads "180:00" for a 3-hour exam, the 2-minute chip renders INDIGO not amber, the "Finish & submit" button bypasses the blank-warning safety net, the page isn't 100Q/SOPEEC-weighted, and the button hardcodes "Start the 3-hour clock" even for short sample runs. The LearningExamRunner — which powers the actual mock (THE exam sim per spec 8.1) — is the OLD pre-spec design: it has NO question navigator, NO flag-and-return, NO CodeLookup (the open-book tool is unreachable in the real mock), NO blank-confirmation dialog, renders all 100 questions in one giant scroll, and its timer turns RED at ≤60s — the exact shipped bug spec 8.2 ordered removed. Both runners use a minutes:seconds clock instead of the required H:MM:SS, and both mark missed answers with red "fault" badges where the ledger requires amber. Worst problems: the mock's red timer + missing open-book tool + missing navigator/flag/blank-guard are direct, multiple spec-8 violations on the primary canvas.

### HIGH

#### [exam-5] "Finish & submit" on the last question bypasses the blank-warning safety net
*HIGH · functional · canvas: both · confidence: high*

- **Where:** /exam · src/app/(app)/exam/exam-runner.tsx:419-423 · ExamRunner question card footer
- **Problem:** The top-bar 'Submit exam' button checks for blanks and opens the confirm dialog (lines 283-296), but the 'Finish & submit' button shown on the last question calls submit() directly with no blank check. A learner who reaches Q100 and taps Finish submits silently with blanks — defeating the spec 8.6 safety net.
- **Expected:** Spec 8.6: submitting with blanks must always raise the confirm dialog ('blanks count as wrong').
- **Fix:** Extract the blank-check into a single handleSubmitClick() that opens blankConfirmOpen when blanks exist, and wire BOTH the top 'Submit exam' and the bottom 'Finish & submit' buttons to it.
- **Evidence:**
```
<Button onClick={() => void submit()} loading={grading}>Finish & submit</Button>  (no blankCount guard, unlike the top button's `if (blankCount > 0) setBlankConfirmOpen(true)`).
```

#### [exam-6] The "2 minutes" timer chip renders indigo, not amber (Badge tone="amber" maps to the accent/indigo token)
*HIGH · consistency · canvas: both · confidence: high*

- **Where:** /exam · src/app/(app)/exam/exam-runner.tsx:265-267 · ExamRunner timer; token in src/components/ui/badge.tsx:16-19
- **Problem:** Badge tone='amber' actually renders indigo (border-accent-line bg-accent-soft text-accent) — the real amber tone is 'partial' (border-warning-border bg-warning-soft text-warning). So the ≤2-min chip is indigo while the digits beside it are amber (text-warning), splitting the color-state meaning of the timer.
- **Expected:** Spec 8.2: '≤2 min: digits stay amber, a quiet "2 minutes" chip' — the chip must be amber (warning), matching the digits. Amber #d97706 = needs-work/pacing, not the indigo accent.
- **Fix:** Change the 2-minute chip to <Badge tone="partial">2 minutes</Badge> (the warning/amber tone). Audit other tone="amber" badges in this file for the same indigo-vs-amber confusion.
- **Evidence:**
```
badge.tsx: `amber: 'border-accent-line bg-accent-soft text-accent'` and `partial: '...text-warning'`. exam-runner.tsx:266 `<Badge tone="amber">2 minutes</Badge>`.
```

#### [exam-7] "Start the 3-hour clock" button hardcodes 3 hours even when the run is not 3 hours
*HIGH · honesty · canvas: both · confidence: high*

- **Where:** /exam · src/app/(app)/exam/exam-runner.tsx:201 (button) vs 176 (durationLabel) · ExamRunner pre-start; page src/app/(app)/exam/page.tsx:24,50
- **Problem:** The /exam page sizes the exam to the whole loaded bank (durationSeconds = max(60, count×90)). For a sample/short set the pre-start line correctly reads e.g. '30 min', but the primary button still says 'Start the 3-hour clock →' — a false time promise. Only a true 100Q run is 3h.
- **Expected:** Honesty moat: stated time must match actual time. Button label should reflect the real duration.
- **Fix:** Make the button label dynamic: `Start the {durationLabel} clock →` (reuse the durationLabel already computed at line 176), or guarantee a true 100Q/3h assembly (see weighting finding).
- **Evidence:**
```
page.tsx:50 `durationSeconds: Math.max(60, publicQuestions.length * SECONDS_PER_QUESTION)`; exam-runner.tsx:201 literal `Start the 3-hour clock →` while line 176 computes durationLabel dynamically.
```

#### [exam-8] /exam is not a 100-question SOPEEC-weighted 3-hour paper — it uses the entire bank at 90s/question
*HIGH · functional · canvas: both · confidence: high*

- **Where:** /exam · src/app/(app)/exam/page.tsx:43-52 · ExamPage
- **Problem:** The standalone exam loads every question in the course bank (questionCount = publicQuestions.length) and times it at 90s each, with no EXAM_WEIGHTINGS sampling and no 100-question cap. The mock route does this correctly (assembleMockExam + 108s/q), so the two surfaces disagree on what 'the exam' is.
- **Expected:** Spec 8.1: 'Server assembles 100 PublicQuestions at real EXAM_WEIGHTINGS'; 8.2: 'mock = 100 × 108s'.
- **Fix:** Assemble /exam via the same weighted 100-question path as the mock (assembleMockExam at EXAM_WEIGHTINGS), cap at 100, and use 108s/question so the durations and weighting match the mock. Or retire /exam in favour of the unified mock runner.
- **Evidence:**
```
page.tsx: `questionCount: publicQuestions.length`, `durationSeconds: Math.max(60, publicQuestions.length * SECONDS_PER_QUESTION)`, SECONDS_PER_QUESTION = 90; no call to assembleMockExam/EXAM_WEIGHTINGS.
```

### MEDIUM

#### [exam-9] Missed/blank answers are flagged with RED "fault" badges instead of instructive amber
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** /learn/mock exam-runner.tsx:256,298-300 · /exam exam-runner.tsx:517,570 · result + answer review
- **Problem:** The result Badge ('Below pass') and per-question review badges ('Incorrect'/'Left blank') use tone='fault' = red/danger. The LEDGER reserves red for destructive/failed-only and says a missed answer / below-pass is AMBER ('instructive, NEVER an alarm'). A below-pass mock and a wrong answer are learning signals, not failures.
- **Expected:** LEDGER color-state: amber (#d97706 / Badge tone='partial') for below-pass + missed answers; red only for destructive/failed actions.
- **Fix:** Change the not-passed / incorrect / blank badges from tone='fault' to tone='partial' (amber). Keep tone='live' (emerald) for pass/correct. (Note: the standalone result text 'Not yet' already correctly uses text-warning at line 517 — apply the same to the badges.)
- **Evidence:**
```
exam-runner.tsx (learning):256 `Badge tone={r.passed ? 'live' : 'fault'}` → 'Below pass'; :298 `Badge tone={right ? 'live' : 'fault'}` for 'Incorrect'/'Left blank'. exam-runner.tsx (/exam):570 `Badge tone={gotIt ? 'live' : 'fault'}`.
```

#### [exam-10] Answer options are ~48px tall (< the 54px option minimum) and 15.5px text
*MEDIUM · visual · canvas: both · confidence: medium*

- **Where:** OptionButton used by both runners · src/components/ui/option-button.tsx:22
- **Problem:** The canonical OptionButton uses px-4 py-3.5 (14px top+bottom) with text-[15.5px] leading-snug, yielding roughly 48px tall single-line options — below the spec's ≥54px answer-option requirement, and harder to thumb between shifts on a phone.
- **Expected:** Spec/LEDGER TYPE & targets: 'answer options >=54px tall'; body >=16px.
- **Fix:** Increase OptionButton vertical padding (e.g. py-4 + min-h-[54px]) so single-line options are ≥54px, and bump option text to 16px. This is the shared component, so verify other consumers but the exam is a primary user.
- **Evidence:**
```
optionButtonVariants base: 'flex w-full items-start gap-3 rounded-md border px-4 py-3.5 ... text-[15.5px] leading-snug'.
```

#### [exam-11] CodeLookup search input is 14px — triggers iOS input zoom
*MEDIUM · visual · canvas: mobile · confidence: high*

- **Where:** /exam (and any runner using CodeLookup) · src/modules/learning/components/code-lookup.tsx:242 · PanelContent search field
- **Problem:** The open-book search <input> uses text-sm (14px). iOS Safari auto-zooms any focused input under 16px, jolting the layout mid-exam when the learner opens Code lookup and taps search.
- **Expected:** LEDGER: 'Body >=16px (no iOS input-zoom).' All inputs ≥16px.
- **Fix:** Change the search input font size from text-sm to text-base (16px) (or text-[16px]). Re-check the placeholder fits at the larger size on 375px.
- **Evidence:**
```
<input type="search" ... className="w-full rounded-md border border-border bg-surface-1 px-3 py-2.5 text-sm ..." />
```

#### [exam-12] CodeLookup tables have a sticky first column but no sticky header row
*MEDIUM · visual · canvas: both · confidence: high*

- **Where:** /exam · src/modules/learning/components/code-lookup.tsx:62-101 · TableResult
- **Problem:** Property tables scroll horizontally with a sticky first column, but the <thead> has no sticky positioning, so when a long table scrolls vertically the column headers (e.g. pressure/temperature/enthalpy) disappear and the learner loses which column they're reading.
- **Expected:** Spec 8.4: tables render with 'sticky header row + sticky first column so the learner can read across without losing the row label.'
- **Fix:** Add `sticky top-0 z-20` to the <thead> th cells (and bump the first-cell corner to z-30 so it stays above both). Ensure the scroll container has a bounded max-height so vertical sticky engages.
- **Evidence:**
```
thead <th> classes are 'whitespace-nowrap px-3 py-2 ...' with `ci === 0 && 'sticky left-0 ...'` (column only); no `sticky top-0` on the header cells.
```

#### [exam-13] CodeLookup dialog does not trap focus despite the doc comment claiming it does
*MEDIUM · accessibility · canvas: both · confidence: high*

- **Where:** /exam · src/modules/learning/components/code-lookup.tsx:296-319 · CodeLookup
- **Problem:** The component is role='dialog' aria-modal='true' but only auto-focuses the search input once; Tab can move focus out of the panel into the exam behind it, and there is no focus return on close. The JSDoc says 'Traps focus via autoFocus' — it does not.
- **Expected:** A11y Part 0.9 / WCAG 2.1 AA: modal dialogs must trap focus and restore it to the trigger on close.
- **Fix:** Wrap the panel in a focus trap (e.g. Radix Dialog or a focus-trap util), cycle Tab/Shift+Tab within the panel, and restore focus to the 'Code lookup' button on close. Update the misleading comment.
- **Evidence:**
```
Comment line ~295 'Traps focus via `autoFocus` on the search input.'; effect at 313-319 only calls searchRef.current?.focus(); no focus-trap or restore logic.
```

#### [exam-14] Exam loading state is a spinner, not a content-shaped skeleton
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** /learn/mock · src/modules/learning/components/exam-runner.tsx:195-197 (LoadingState) · also no loading.tsx for /exam or /learn/mock
- **Problem:** The mock runner's loading phase renders <LoadingState> (a centered Loader2 spinner), and there is no route-level loading.tsx skeleton for /exam or /learn/mock. Spec mandates skeletons shaped like the real content for every route loading state, not bare spinners.
- **Expected:** LEDGER MOTION: 'Skeletons (not spinners) for every route loading state, shaped like the real content.'
- **Fix:** Replace the assembling spinner with a skeleton resembling the exam shell (timer bar + question card + option rows), and add loading.tsx skeletons for the /exam and /learn/mock routes.
- **Evidence:**
```
exam-runner.tsx:196 `return <LoadingState label="Assembling your exam…" />;`; state.tsx:42-49 LoadingState renders <Loader2 className='animate-spin'>. Glob for exam/mock loading.tsx → none.
```

#### [exam-15] Submit buttons show a spinner but keep their static label (no present-continuous loading text)
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** /exam exam-runner.tsx:283-296,420-422 · /learn/mock exam-runner.tsx:406-413 · submit buttons
- **Problem:** While grading, the Submit / Finish & submit buttons set loading (spinner appears) but the label stays 'Submit exam' / 'Finish & submit'. Spec requires a spinner PLUS a present-continuous label.
- **Expected:** LEDGER MOTION: 'Buttons in loading state MUST show a spinner + present-continuous label ("Starting...").'
- **Fix:** When grading, swap the label to a present-continuous form, e.g. {grading ? 'Grading…' : 'Submit exam'}. Apply to all submit buttons in both runners.
- **Evidence:**
```
exam-runner.tsx:294 `<Button ... loading={grading}>Submit exam</Button>` (label unchanged); :420 'Finish & submit'; learning :413 'Submit exam'.
```

#### [exam-16] Standalone navigator is an always-visible flex-wrap strip, not a mobile sheet / desktop rail
*MEDIUM · cross-canvas · canvas: both · confidence: high*

- **Where:** /exam · src/app/(app)/exam/exam-runner.tsx:327-361 · ExamRunner navigator
- **Problem:** The navigator is a single `flex flex-wrap gap-2` of 44px cells rendered inline above the question. At 375px, 100 cells wrap into ~10 rows of buttons (~500px tall) that shove the question far down the page; spec explicitly rejects an 'always-visible strip' in favour of a bottom-sheet on mobile and a persistent right rail on desktop.
- **Expected:** Spec 8.3: bottom-sheet 10×10 grid opened by a grid icon on <1024px; persistent right rail ≥1024px; sheet at 768.
- **Fix:** Move the navigator into a bottom-sheet (triggered by a grid icon in the exam bar) below 1024px and a persistent right rail at ≥1024px, with a 10×10 grid. Keep the answered=indigo / blank=grey / flagged=amber-ring legend.
- **Evidence:**
```
<nav aria-label="Question navigator" className="flex flex-wrap gap-2">{questions.map(... h-11 w-11 ...)}</nav>
```

#### [exam-17] Exam clock resets on reload — start time is not persisted, so a refresh hands back a fresh full timer
*MEDIUM · functional · canvas: both · confidence: medium*

- **Where:** /exam exam-runner.tsx:77,96,152-160 · /learn/mock exam-runner.tsx:91,129-130,181-193
- **Problem:** Both runners hold start time and remaining only in memory (startRef = Date.now(), remaining in state). A page refresh re-mounts with the full duration (and /exam mints a brand-new attempt id server-side), so the clock and answers are lost / reset — a learner can dodge the timer by reloading.
- **Expected:** Spec 8.2 impl: 'Persist the start time so a refresh resumes the real remaining time (don't reset the clock on reload).' 8.5: 'Persist ... so a refresh keeps flags.'
- **Fix:** Persist attempt start timestamp, answers and flags (localStorage keyed by examAttemptId, or server), and on mount compute remaining = duration − (now − persistedStart). Note this is partly a known-gap (in-progress attempt persistence) but the clock reset is user-visible.
- **Evidence:**
```
exam-runner.tsx (/exam):96 `const startRef = React.useRef(Date.now());`, :77 `useState(config.durationSeconds)` — no localStorage/server persistence.
```

#### [exam-18] Result screen never distinguishes a 65% pass from a 70% qualifying mock, nor names progress toward exam-ready
*MEDIUM · copy · canvas: both · confidence: medium*

- **Where:** /learn/mock exam-runner.tsx:249-279 (result) · /exam exam-runner.tsx:507-531 (ExamResults)
- **Problem:** A mock scoring 65-69% shows green 'Passed' / 'Pass', but only ≥70% mocks count toward exam-ready (and you need two). Neither result names the 70% qualifying threshold or 'that's 1 of 2 qualifying mocks', so a learner can think a 66% mock advanced their readiness when it did not.
- **Expected:** Spec 8.6: 'the result screen names progress toward it ("that's 1 of 2 qualifying mocks")'; 8.1: 'Passing two of these at 70%+ is half of being exam-ready.'
- **Fix:** On the result, compute qualifying = score ≥ 0.70 and surface 'that's N of 2 qualifying mocks (70%+)'; for a 65-69% pass, show it cleared the 65% bar but is not yet a qualifying mock. Wire to actual qualifying-mock count.
- **Evidence:**
```
learning result Badge tone={r.passed ? 'live' : 'fault'} 'Passed' at 65%; standalone 'That's a pass. Do it twice and you're exam-ready.' — neither mentions the 70% qualifying bar or counts qualifying mocks.
```

#### [exam-19] Mock result dead-ends to a single "Back to your path" with no per-weakness forward sessions
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** /learn/mock · src/modules/learning/components/exam-runner.tsx:264-279 · LearningExamRunner result
- **Problem:** The mock result lists 'By objective' as plain text and offers only one CTA, 'Back to your path' — no 'turn this into your next session' links to the weak objectives. The standalone ExamResults has the proper 'Where to go next' / Fix-it links; the mock (the primary readiness instrument) does not, so the mock-as-study-plan handoff (spec 5.5/8.6) is missing here.
- **Expected:** Spec 8.6: 'The report's forward CTAs (turn into a session / back to exam map) satisfy the no-dead-end rule.'
- **Fix:** Reuse the standalone ExamResults 'Where to go next' block: sort weak objectives (score < 0.65), render Fix-it links to /practice?topic=… plus a primary 'Turn this into your next session →'. Ideally route both runners through one shared result component.
- **Evidence:**
```
Result card ends with `<Button asChild><Link href="/learn">Back to your path</Link></Button>`; the breakdown <li> items are static text with no links.
```

### LOW

#### [exam-20] "Question N of M" badge uses the indigo accent tone for a neutral counter
*LOW · consistency · canvas: both · confidence: high*

- **Where:** /exam · src/app/(app)/exam/exam-runner.tsx:368-370 · ExamRunner question header
- **Problem:** The question-position badge is Badge tone='amber', which renders as the indigo accent. Indigo is reserved for the single next action / now / selected focus; spending it on a static 'Question 3 of 100' counter dilutes the one-accent rule.
- **Expected:** LEDGER color-state: indigo = the single next action/selected; neutral metadata should be tone='neutral'.
- **Fix:** Change the question-counter badge to tone='neutral'.
- **Evidence:**
```
<Badge tone="amber">Question {index + 1} of {questions.length}</Badge>
```

#### [exam-21] Mock runner fires no exam_started / exam_submitted analytics and uses off-spec pre-start button copy
*LOW · consistency · canvas: both · confidence: high*

- **Where:** /learn/mock · src/modules/learning/components/exam-runner.tsx:218 (button) and submit path (146-178)
- **Problem:** Spec 8.1 says to fire exam_started / exam_submitted; the LearningExamRunner calls trackEvent nowhere (the standalone fires both). Its pre-start button also reads 'Start the clock →' rather than the spec's 'Start the 3-hour clock →' for a 3-hour mock.
- **Expected:** Spec 8.1: 'Fire exam_started / exam_submitted'; pre-start button 'Start the 3-hour clock →'.
- **Fix:** Fire trackEvent('exam_started') when the learner starts and trackEvent('exam_submitted') in submit(); make the start button label reflect the duration ('Start the 3-hour clock →' for a 3h mock).
- **Evidence:**
```
exam-runner.tsx:218 `<Button size="lg" onClick={() => setPhase('active')}>Start the clock →</Button>`; no trackEvent import/usage in the file.
```

#### [exam-22] 15-minute pacing note persists for the whole final stretch instead of appearing once
*LOW · interaction · canvas: both · confidence: medium*

- **Where:** /exam · src/app/(app)/exam/exam-runner.tsx:269-273 · ExamRunner
- **Problem:** The blank-clearing note renders continuously whenever nearEnd && !twoMin (i.e. for the full 15→2 min window), so it is a persistent banner rather than the spec's one-time prompt. Minor, and arguably acceptable as a steady reminder, but it deviates from 'appears once'.
- **Expected:** Spec 8.2: 'a one-line, non-alarming note appears once.'
- **Fix:** Show the note only briefly (e.g. an auto-dismissing toast/inline notice once warnedFifteenRef flips), rather than gating it on the whole nearEnd window.
- **Evidence:**
```
{warnedFifteenRef.current && nearEnd && !twoMin && (<span ...>15 minutes left — make sure every question has an answer ...</span>)}
```

#### [exam-23] Blank-confirmation dialog lacks Escape-to-close, focus trap, and backdrop dismissal
*LOW · accessibility · canvas: both · confidence: high*

- **Where:** /exam · src/app/(app)/exam/exam-runner.tsx:432-472 · ExamRunner blank-confirm dialog
- **Problem:** The hand-rolled role='dialog' aria-modal overlay does not trap focus, does not close on Escape, and its backdrop has no onClick to dismiss — inconsistent with the CodeLookup dialog and below the modal a11y bar.
- **Expected:** WCAG 2.1 AA modal behavior: focus trap, Escape closes, focus restored to trigger.
- **Fix:** Render this confirm via the shared Dialog primitive (src/components/ui/dialog.tsx) or add Escape handling + focus trap + focus restore, matching CodeLookup.
- **Evidence:**
```
<div role="dialog" aria-modal="true" ... className="fixed inset-0 ..."> with no onKeyDown/Escape handler and no onClick on the backdrop div.
```

#### [exam-24] Question stems/options are rendered as plain text — no math (KaTeX) rendering or overflow handling
*LOW · visual · canvas: both · confidence: low*

- **Where:** /exam exam-runner.tsx:390-392,599 · /learn/mock exam-runner.tsx:384-388,328 · question + option rendering
- **Problem:** Both runners interpolate q.stem and options directly into text nodes with no math renderer. If any question contains LaTeX/display math, it will show raw source, and there is no overflow-x:auto/right-edge-fade container — so a wide equation would either render raw or overflow horizontally. Cannot confirm without seeing question content; flagging for runtime check.
- **Expected:** A11y Part 0.9: 'KaTeX display math containers overflow-x:auto with a right-edge fade, never horizontal page overflow'; area focus: 'KaTeX in questions doesn't overflow.'
- **Fix:** If the bank contains math, render stems/options through the shared math/KaTeX component used elsewhere, wrapping display math in an overflow-x:auto container with a right-edge fade. Verify at runtime with a math-bearing question on a 375px viewport.
- **Evidence:**
```
exam-runner.tsx (/exam):390 `<h2 ...>{current.stem}</h2>`; options `{current.options[origIdx]}` — no KaTeX/Math component imported in either runner.
```

## 3.10 Account / Billing / Checkout / Pricing

*2 HIGH · 4 MEDIUM · 2 LOW (CRITICALs for this area are in §2).*

**Area assessment:** The pricing/checkout surfaces are largely well-built: prices flow from PRICES_CAD/pricing.ts (Paper Pass $399/$449, Class Pass $699/$1,499, Practice $149/mo), exactly one highlighted plan (Hick's law), no Career Pass card, no fake pass rate, no fake countdowns/seat-scarcity, Stripe portal + post-checkout acknowledgement are wired, and /billing correctly redirects to /account. The design system also remaps the legacy `amber` button/badge token to indigo, so the "Recommended" badge and primary CTAs actually render in the correct accent — not a defect. The worst problems are HONESTY-MOAT violations: the upgrade wall and the post-payment confirmation use the banned word "unlock", and the pricing page makes a banned "best … in the trade" superlative. There is also a real mobile defect (the promo-code input is 14px, which triggers iOS input-zoom and is unlabeled), a visible "$$600+" double-dollar typo, and value-anchor figures ($600/paper, $2,400) that don't match the spec's sanctioned incumbent anchors ($675/$875 PE101, $1,400-1,500 books).

### HIGH

#### [account-2] Pricing page makes a banned "best … in the trade" superlative
*HIGH · honesty · canvas: both · confidence: high*

- **Where:** /pricing — src/app/(marketing)/pricing/page.tsx:186 (Practice subscription section)
- **Problem:** The Practice section copy claims "the best question bank in the trade" — an uncited superlative. Part 0.10 bans superlatives without cited proof; "best" is exactly this class of claim.
- **Expected:** Replace with a provable, non-superlative statement. The verified, citable facts are "2,927 original questions, independently audited, zero wrong answer keys." Use those instead of "best".
- **Fix:** In pricing/page.tsx line 186 replace "just want the best question bank in the trade?" with a sourced claim, e.g. "just want a fully audited question bank?" or "want 2,927 audited questions with zero wrong answer keys?".
- **Evidence:**
```
Already have your materials and just want the best question bank in the trade? Get the full audited bank, unlimited practice exams, and the 100-question simulator for ${PRICES_CAD.PRACTICE_MONTHLY}/month
```

#### [account-3] Promo-code input is 14px (triggers iOS input-zoom) and is unlabeled
*HIGH · accessibility · canvas: mobile · confidence: high*

- **Where:** Practice plan CTA — src/modules/payments/components/checkout-with-promo.tsx:97-115 (CheckoutWithPromo)
- **Problem:** This is a raw <input> (not the design-system Input) with className text-sm (= Tailwind default 14px). Inputs below 16px force iOS Safari to zoom on focus — a jarring layout jump on the primary mobile canvas. The <label> above it has no htmlFor and the input has no id, so it is NOT programmatically associated (clicking the label does nothing, screen readers announce an unlabeled field). The valid/invalid status lines also have no aria-live/role, so promo feedback is never announced, and the input uses focus:ring-1 (1px, no offset) instead of the required 2px ring + 2px offset.
- **Expected:** Body/input text ≥16px (no iOS zoom); every input labeled (Part 0.9); errors via role=alert; focus ring 2px indigo + 2px offset. Ideally reuse the shared <Input> component which already satisfies all of these (text-body 16px, htmlFor association, focus-visible ring-2 ring-offset-2).
- **Fix:** Replace the raw input with the shared <Input> from @/components/ui (gives 16px text, associated label, focus-visible ring-2/offset-2). If keeping the raw input: bump text-sm→text-base (16px), add id + htmlFor linking the label, switch focus:ring-1→focus-visible:ring-2 focus-visible:ring-offset-2, and wrap the valid line in role=status and the invalid line in role=alert (or a single aria-live=polite container).
- **Evidence:**
```
<label className="text-micro …">Have a promo code?</label>
        <input type="text" … className="… font-mono text-sm uppercase … focus:outline-none focus:ring-1 focus:ring-accent" maxLength={20} … />
        {promoState?.status === 'invalid' && (<p className="text-label text-error">That code isn't valid or has expired.</p>)}
```

### MEDIUM

#### [account-4] "$$600+" double-dollar typo on the value-anchor card
*MEDIUM · visual · canvas: both · confidence: high*

- **Where:** /pricing — src/app/(marketing)/pricing/page.tsx:88 (value-anchor list item)
- **Problem:** In JSX text, `$$` before the `{INCUMBENT_PRICE_PER_PAPER_CAD}` expression is two literal dollar characters, so this line renders "Competing prep is $$600+ per paper". Every other price on the page uses a single `$` (e.g. line 81-82).
- **Expected:** A single dollar sign: "Competing prep is $600+ per paper…". Garbled prices undermine the page whose whole job is price credibility.
- **Fix:** In pricing/page.tsx line 88 delete one of the two leading dollar signs so it reads `Competing prep is ${INCUMBENT_PRICE_PER_PAPER_CAD}+ per paper…` (single literal `$` followed by the `{…}` expression).
- **Evidence:**
```
Competing prep is $${INCUMBENT_PRICE_PER_PAPER_CAD}+ per paper for a textbook and a
                  practice exam
```

#### [account-5] Post-payment confirmation uses the banned word "unlocked"
*MEDIUM · honesty · canvas: both · confidence: high*

- **Where:** /account?checkout=success — src/app/(app)/account/page.tsx:66 (success Callout)
- **Problem:** The honesty moat bans "unlock". The success callout says "your access is unlocked." While factual, it uses the banned term in shipped copy.
- **Expected:** Reword without "unlock", e.g. "Payment received — your access is active." or "…you now have full access."
- **Fix:** In account/page.tsx line 66 change "your access is unlocked" to "your access is active" (or "you now have full access").
- **Evidence:**
```
Payment received — your access is unlocked. If anything below looks off, refresh in a moment; it can take a few seconds to sync.
```

#### [account-6] Incumbent value anchors ($600/paper, $2,400) don't match the spec's sanctioned figures
*MEDIUM · honesty · canvas: both · confidence: medium*

- **Where:** /pricing — src/app/(marketing)/pricing/page.tsx:81-98 + src/modules/payments/pricing.ts:23,30 (INCUMBENT_PRICE_PER_PAPER_CAD / INCUMBENT_THIRD_CLASS_CAD)
- **Problem:** The page anchors against $600+/paper and ~$2,400 for a full 3rd class, but the LEDGER's verified incumbent anchors are PE101 $675 (4th)/$875 (3rd) per paper and $1,400-1,500 in PanGlobal books for a full 4th class. The page mixes the unsanctioned $600 with the sanctioned $1,400-1,500 books figure (line 103) in the same card, which is internally muddy (is a paper's book $600 or is the class's books $1,400-1,500?). The $2,400 3rd-class total is a derived number (4×$600), not a sourced figure. pricing.ts's own header comment is stale too (refers to a "$1,200 class pass" and "$2,400+", whereas the real 3rd Class Pass is $1,499).
- **Expected:** Use the spec's sanctioned, sourced anchors consistently: PE101 $675 (4th)/$875 (3rd) per paper; $1,400-1,500 PanGlobal books per full 4th class; $113.10 ABSA re-exam. Do not introduce a separate unsourced $600/$2,400 anchor; never imply "$850/paper".
- **Fix:** Align the anchor constants and copy with the LEDGER: set the per-paper anchor to the sourced PE101 figures ($675/$875) or drop the standalone $600 line and lead with the already-correct "$1,400-1,500 in PanGlobal books" anchor; replace the derived $2,400 with a sourced/clearly-labeled estimate or remove it. Also update the stale pricing.ts header comment (line 7-15) and the constants.ts comments that still describe a Career Pass / $1,188 annual / $1,200 class pass.
- **Evidence:**
```
export const INCUMBENT_PRICE_PER_PAPER_CAD = 600;  …  export const INCUMBENT_THIRD_CLASS_CAD = 2400;  →  "The textbook alone is ${INCUMBENT_PRICE_PER_PAPER_CAD}+" and "A full 3rd Class can run roughly ${INCUMBENT_THIRD_CLASS_CAD.toLocaleString()}"
```

#### [account-7] Checkout buttons show a spinner in loading but keep the static CTA label (no present-continuous label)
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** src/components/ui/button.tsx:97-109 (loading branch), used by checkout-button.tsx:71-79 & checkout-with-promo.tsx:88-95
- **Problem:** Part 0.5 requires loading buttons to show a spinner AND a present-continuous label ("Starting…"). The Button shows the spinner but renders {children} unchanged, so a clicked "Choose your paper" / "Start practising" button keeps its original label while the Stripe round-trip happens — the user gets no textual 'in progress' signal.
- **Expected:** While loading, swap the label to a present-continuous form (e.g. "Starting checkout…") alongside the spinner.
- **Fix:** Add an optional `loadingLabel` prop to Button (default e.g. "Starting…") and render it in place of children when loading; or have CheckoutButton/CheckoutWithPromo pass loadingLabel="Starting checkout…" / "Starting…" so the spinner is paired with present-continuous text.
- **Evidence:**
```
{loading && (<svg className="h-4 w-4 animate-spin" …/>)}
      {children}   // label never changes to a present-continuous form
```

### LOW

#### [account-8] Dead BillingToggle component promotes the retired annual all-access plan with a "← Popular" nudge
*LOW · consistency · canvas: both · confidence: high*

- **Where:** src/modules/payments/components/billing-toggle.tsx:43-56 (BillingToggle)
- **Problem:** BillingToggle is a monthly-vs-annual switcher whose annual side is the removed Career Pass / all_access_annual product (example annualLabel "$99/mo"), and it tags annual with "← Popular". It is not imported by any page (only referenced in docs), so it is dead code — but if resurrected it would surface a non-existent plan plus a dark-pattern-style "Popular" nudge toward it.
- **Expected:** There is no Career Pass / annual all-access (LEDGER). Dead checkout UI for a removed product should be deleted, not left importable.
- **Fix:** Delete src/modules/payments/components/billing-toggle.tsx (and any doc references) since the annual all-access product was removed; if a billing toggle is needed later, rebuild it against current PRICES_CAD products only.
- **Evidence:**
```
annualLabel{' '}<span className="ml-1.5 font-mono text-micro font-bold text-accent">← Popular</span>
```

#### [account-9] Cancelled-checkout notice uses amber (needs-work) tone for a neutral informational message
*LOW · consistency · canvas: both · confidence: medium*

- **Where:** /account?checkout=cancelled — src/app/(app)/account/page.tsx:70-79 (cancelled Callout)
- **Problem:** A cancelled checkout with no charge is neutral/informational, but it is rendered with Callout tone="amber", whose mapped meaning is needs-work / below-pass (instructive attention). This nudges a calm 'nothing happened' message into a warning color.
- **Expected:** Use a neutral/info tone for 'no charge was made — you can resume any time'. Reserve amber for genuine needs-work states.
- **Fix:** In account/page.tsx change the cancelled Callout to tone="neutral" (or an info tone) so it reads as calm/informational rather than a warning.
- **Evidence:**
```
<Callout tone="amber" role="status">No charge was made — your checkout was cancelled. You can pick up where you left off any time from … pricing.</Callout>
```

## 3.11 Tutor, Curriculum, Academy, 404

*1 HIGH · 5 MEDIUM · 4 LOW (CRITICALs for this area are in §2).*

**Area assessment:** This area is largely on-voice and honest: the tutor is branded "The Chief / Ask the Chief" with no banned terms ("AI tutor"/"chatbot"/"AI-powered" all absent), the offline-coach degrade path is robust (no white screens), inputs are 16px (no iOS zoom), and the 404 is a real recovery screen rather than a dead end. The Badge "amber" tone is a misnamed alias that correctly renders indigo, so ACTIVE pills are color-correct. The worst problems are: (1) the catalog SyllabusTree's lesson links are far below the 44px tap target on mobile — the primary canvas — making navigation hard between shifts; (2) the /curriculum route reimplements the tree and never links lessons at all, so a learner cannot open a lesson from curriculum; (3) the tutor Send button violates the ledger button-loading law (dimmed, no spinner); (4) a daily-cap quota is shown as a red role=alert alarm, contradicting the calm/anti-dark-pattern tone; and (5) route loading is a generic spinner, not the content-shaped skeleton the ledger requires. The rest are smaller consistency/a11y/readability nits.

### HIGH

#### [tutor-misc-1] Syllabus-tree lesson links are well below the 44px tap target on mobile
*HIGH · accessibility · canvas: mobile · confidence: high*

- **Where:** /courses/[slug] (catalog) · src/modules/catalog/components/syllabus-tree.tsx:127-133 · SyllabusTree TopicRow
- **Problem:** Each published lesson is rendered as an inline-flex text link at text-sm (14px) with a 13px icon and no min-height/vertical padding, so the actual touch target is roughly the line height (~20px tall). These are the principal navigation affordances of the syllabus tree.
- **Expected:** Ledger: tap targets >=44px. Navigable lesson links on the mobile-first canvas must present a >=44px hit area.
- **Fix:** Make each lesson link a block-level row with `min-h-[44px] flex items-center py-2` (and bump the label to text-body/16px). Apply to the <li> wrapper or the <Link> so the tappable area is at least 44px tall on mobile.
- **Evidence:**
```
<Link href={`/courses/${courseSlug}/lessons/${lesson.slug}`} className="inline-flex items-center gap-1.5 text-sm text-text-secondary transition-colors duration-fast hover:text-accent ...">
```

### MEDIUM

#### [tutor-misc-2] Curriculum page never links its lessons — no way to open a lesson from /curriculum
*MEDIUM · functional · canvas: both · confidence: high*

- **Where:** /curriculum · src/app/(app)/curriculum/page.tsx:94-112 · TopicRow
- **Problem:** The /curriculum route reimplements the syllabus tree with a bespoke TopicRow that only prints a lesson COUNT ('3 lessons' / 'soon') as static text. It does not link to any lesson and shows no node states, so a learner viewing their curriculum cannot navigate to a lesson and gets no Locked/In progress/Mastered signal. The canonical SyllabusTree component (which links lessons) is not used.
- **Expected:** Curriculum should let the learner reach the lesson content and reflect node states/colors (area spec: 'node states + colors'). Reuse the canonical SyllabusTree or add real lesson links.
- **Fix:** Render the canonical SyllabusTree (src/modules/catalog/components/syllabus-tree.tsx) here, or add `<Link href={`/courses/${courseSlug}/lessons/${lesson.slug}`}>` rows per lesson with >=44px targets, and surface node state badges (Not started/In progress/Mastered) per the ledger vocabulary.
- **Evidence:**
```
<span className="shrink-0 font-mono text-micro uppercase tracking-wide text-text-muted">{lessons > 0 ? `${lessons} lesson${lessons === 1 ? '' : 's'}` : 'soon'}</span>
```

#### [tutor-misc-3] Tutor Send button shows no spinner in loading state (ledger button-loading law)
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** /tutor · src/modules/tutor/components/tutor-chat.tsx:502-504 (and retry buttons 380-387, 418-425)
- **Problem:** While a turn is streaming, the primary Send button is `disabled` (opacity-50) and merely swaps its text to 'Sending…' with NO spinner. The Button primitive supports a `loading` prop that renders a spinner, but it isn't used here; the 'Retry'/'Retry live' buttons have the same gap (disabled, no spinner).
- **Expected:** Ledger: 'Buttons in loading state MUST show a spinner + present-continuous label — a dimmed button with no spinner is a DEFECT.'
- **Fix:** Use the Button's loading prop: `<Button type="submit" loading={streaming} disabled={capHit || draft.trim().length === 0}>{streaming ? 'Sending…' : 'Send'}</Button>`. Do the same for the Retry/Retry-live buttons (loading={streaming}).
- **Evidence:**
```
<Button type="submit" disabled={streaming || capHit || draft.trim().length === 0}>{streaming ? 'Sending…' : 'Send'}</Button>
```

#### [tutor-misc-4] Daily message cap is shown as a red role=alert alarm
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** /tutor · src/modules/tutor/components/tutor-chat.tsx:393-405 (capHit banner)
- **Problem:** Hitting the fair-use daily message limit renders a Callout with tone='fault' (red/danger) and role='alert'. A quota limit is informational, not a destructive failure, so red + assertive alert reads as an alarm — contrary to the calm/anti-dark-pattern tone for this audience.
- **Expected:** Ledger color-state: Red = destructive/failed only, calm; amber = instructive, never an alarm. A daily cap should be a calm neutral/instructive notice with role='status', not a red alert.
- **Fix:** Render the cap notice with tone='neutral' (or 'partial' for amber/instructive) and role='status'. Reserve tone='fault' role='alert' for the genuine 'could not reach the instructor and offline coach is unavailable' failure.
- **Evidence:**
```
<Callout tone="fault" role="alert"><span>{errorMsg}</span></Callout>
```

#### [tutor-misc-5] Route loading is a generic spinner, not a content-shaped skeleton
*MEDIUM · state · canvas: both · confidence: high*

- **Where:** /tutor, /curriculum, /academy · src/app/(app)/loading.tsx:4-9 (shared fallback; no route-specific loading.tsx for these routes)
- **Problem:** None of /tutor, /curriculum, or /academy have a route-level loading.tsx, so they fall back to the shared (app)/loading.tsx which renders LoadingState — a centered spinner. The learn routes ship proper skeletons; these force-dynamic pages do not.
- **Expected:** Ledger: 'Skeletons (not spinners) for every route loading state, shaped like the real content.'
- **Fix:** Add loading.tsx skeletons shaped like each route: curriculum = header + a few card/row placeholders; academy = the class-card grid; tutor = topic selector + chat-log + composer placeholders. Use the skeleton primitives, not LoadingState.
- **Evidence:**
```
export default function AppLoading() { return (<div className="grid min-h-[60vh] place-items-center"><LoadingState label="Loading your workspace…" /></div>); }
```

#### [tutor-misc-6] Syllabus-tree body content is below the 16px minimum on mobile
*MEDIUM · visual · canvas: mobile · confidence: high*

- **Where:** /courses/[slug] (catalog) · src/modules/catalog/components/syllabus-tree.tsx:107,113-114,132
- **Problem:** Objective titles render at text-sm (14px), objective descriptions at text-xs (12px), and lesson labels at text-sm (14px). These are primary reading content of the tree, all under the 16px body minimum — small for an audience reading on phones. (By contrast the /curriculum route uses text-body/16px for the same titles.)
- **Expected:** Ledger: 'Body >=16px.' Reading content (titles/descriptions/links) should be >=16px, especially on the mobile canvas.
- **Fix:** Raise objective titles to text-body (16px), descriptions to at least text-body-sm/14px→ prefer 16px, and lesson links to text-body. Keep mono metadata (weights/counts) small but not the prose.
- **Evidence:**
```
<span className="font-saira text-sm font-medium text-text">{node.topic.title}</span> ... <p className="mb-1 text-xs text-text-secondary" ...>{node.topic.description}</p>
```

### LOW

#### [tutor-misc-7] 404 'Back to safety' sends authed learners to the marketing home, not the learning hub
*LOW · functional · canvas: both · confidence: medium*

- **Where:** /not-found · src/app/not-found.tsx:6-7,17-19
- **Problem:** The component comment claims it 'always offers the way back to the learning hub', but the only action links to '/', which is the marketing landing page. A logged-in learner who hits a 404 inside the app is dropped onto the public funnel rather than /learn or /dashboard. There is also no Report-a-problem affordance.
- **Expected:** A 404 should route a learner back toward the learning hub (/learn or /dashboard) and ideally offer a report affordance, per the area's 'forward action (no dead end)' requirement.
- **Fix:** Point the primary CTA to /learn (or /dashboard) for the in-app 404, or offer two actions (Back to your learning + Home). Optionally add a quiet ReportProblem link. Align the comment with the actual destination.
- **Evidence:**
```
<Button asChild className="min-h-[44px]"><Link href="/">Back to safety</Link></Button>
```

#### [tutor-misc-8] Two divergent EmptyState components with incompatible prop APIs
*LOW · consistency · canvas: n/a · confidence: high*

- **Where:** src/modules/catalog/components/empty-state.tsx:9-29 vs src/components/ui/state.tsx:51-78
- **Problem:** There are two EmptyState components. The canonical UI one takes (icon: LucideIcon, title, description, action); the catalog one takes (icon: ReactNode, title, message, children) and uses font-saira instead of font-serif. Catalog/courses pages use the catalog variant while my-courses/404 use the UI variant — a maintenance/consistency hazard (same name, different contract).
- **Expected:** One canonical EmptyState used everywhere (ledger: a non-canonical component used where the canonical one belongs).
- **Fix:** Consolidate onto src/components/ui/state.tsx EmptyState (icon component, description, action). Migrate the catalog/courses call sites and delete src/modules/catalog/components/empty-state.tsx.
- **Evidence:**
```
export function EmptyState({ title, message, icon, children }: EmptyStateProps)  // catalog variant — 'message'/'children' instead of 'description'/'action'
```

#### [tutor-misc-9] Curriculum exam-weight badge uses indigo while syllabus-tree uses neutral
*LOW · consistency · canvas: both · confidence: high*

- **Where:** /curriculum · src/app/(app)/curriculum/page.tsx:52-54 (vs syllabus-tree.tsx:60-63)
- **Problem:** The curriculum page tags every paper's 'X% of exam' weight with Badge tone='amber', which is the misnamed alias that renders the single indigo accent. The canonical SyllabusTree renders the same weight metadata with tone='neutral'. Result: multiple indigo metadata pills per screen (diluting the one-accent rule) and an inconsistency between the two tree implementations.
- **Expected:** Indigo is the single next-action/now accent; passive metadata should be neutral. Match the canonical SyllabusTree's neutral weight badge.
- **Fix:** Change tone='amber' to tone='neutral' for the weight badge on the curriculum page to match SyllabusTree and avoid spreading the indigo accent across metadata.
- **Evidence:**
```
{formatWeight(group.weight) && (<Badge tone="amber">{formatWeight(group.weight)} of exam</Badge>)}
```

#### [tutor-misc-10] Streaming tokens append into an aria-live=polite log, risking screen-reader flooding
*LOW · accessibility · canvas: both · confidence: low*

- **Where:** /tutor · src/modules/tutor/components/tutor-chat.tsx:432-481
- **Problem:** The chat log is role='log' aria-live='polite' aria-atomic='false', and assistant text is appended token-by-token via setMessages. Each token mutation can trigger incremental, garbled announcements; additionally the TypingIndicator inside the bubble is itself role='status' (a nested live region).
- **Expected:** Announce the completed assistant turn rather than every token; avoid nested live regions (Part 0.9 live-region usage).
- **Fix:** Stream tokens into a non-live container and announce only on completion (e.g. set aria-live on a separate status node updated once 'done' fires, or mark the log aria-busy during streaming). Remove the role='status' from TypingIndicator while it lives inside the log, or move it outside the live region.
- **Evidence:**
```
<motion.div ref={logRef} role="log" aria-live="polite" aria-atomic="false" ...>  // assistant content grows via m.content + event.value per token
```

## 3.12 Global design system / tokens / motion / a11y

*1 HIGH · 8 MEDIUM · 7 LOW (CRITICALs for this area are in §2).*

**Area assessment:** The token layer is largely faithful: every color in globals.css matches the LEDGER hex exactly (bg, surfaces, borders, ink, indigo accent set, emerald/amber/red, gauge zones), the shadows match, the fonts (Crimson Pro serif / Inter / Space Mono) load correctly, the KaTeX overflow fade and the prefers-reduced-motion CSS kill-switch are present, and motion.ts matches Part 0.5 almost line-for-line (EASE, durations, springs 260/24 and 380/32, named variants, navIndicator layoutId). The defects are concentrated in the component primitives and cluster around mobile (the primary canvas) and the color-state vocabulary. Worst problems: SuggestionChip is only ~32px tall (fails the 44px tap-target law on phones); the Callout default/success tones use `bg-warning/5` / `bg-success/5` opacity modifiers on raw `var()` colors which Tailwind v3 cannot alpha-blend (renders solid amber/green boxes instead of soft washes); the Badge/Stat `live` tone renders emerald while the LEDGER reserves "live/now" for indigo (names are scrambled — the `amber` tone is actually indigo); the primary CTA only gets its signature `shadow-accent` indigo glow on hover, so on mobile it never appears; Input errors are not `role="alert"`; the mobile BottomSheet has no grab handle / swipe-down / slide-up; and the shared LoadingState is a centered spinner, contradicting the skeletons-everywhere law.

### HIGH

#### [designsystem-1] SuggestionChip tap target is ~32px tall — fails the 44px minimum on mobile
*HIGH · accessibility · canvas: mobile · confidence: high*

- **Where:** src/components/ui/chip.tsx:19-24 (SuggestionChip)
- **Problem:** SuggestionChip is a real, tappable <button> ("Teach next", "Quiz me", "I'm lost") but is sized with `px-3.5 py-1.5 text-[12.5px]`. py-1.5 = 12px total vertical padding over a ~20px line box yields a control roughly 32px tall — well under the spec's 44x44 minimum for ANY control. On a phone in a break room these are hard to hit accurately.
- **Expected:** Spec 0.1: every control minimum 44x44px. The chip is interactive, so it must reach 44px tall.
- **Fix:** Add a min height to SuggestionChip: include `min-h-[44px]` (and bump vertical padding, e.g. `py-2.5`) in the cn() class list so the chip meets 44px. Keep gap-2 spacing in ChipRow (>=8px) which already complies.
- **Evidence:**
```
'flex-none rounded-pill border border-border bg-surface-2 px-3.5 py-1.5 font-saira text-[12.5px] ...'
```

### MEDIUM

#### [designsystem-2] Callout default/success backgrounds use opacity modifiers on raw var() colors — render as solid fills, not soft washes
*MEDIUM · visual · canvas: both · confidence: medium*

- **Where:** src/components/ui/callout.tsx:13 (amber tone), :19 (success tone)
- **Problem:** The colors in tailwind.config.ts are registered as plain `'var(--color-warning)'` / `'var(--color-success)'` (no `<alpha-value>` channel form). In Tailwind v3.4 the `/opacity` modifier cannot inject alpha into such values, so `bg-warning/5` and `bg-success/5` emit `background-color: var(--color-warning)` at FULL opacity. The default Callout tone (amber) therefore renders as a solid #d97706 orange box and the success tone as a solid #059669 green box, instead of the intended ~5% tint. This also contradicts the LEDGER's 'amber is instructive, never an alarm' — a solid orange callout reads as an alarm.
- **Expected:** Soft tinted wash backgrounds, consistent with the dedicated soft tokens. Badge already uses `bg-warning-soft`/`bg-success-soft` (the rgba(...,0.1) tokens).
- **Fix:** Replace `bg-warning/5` with `bg-warning-soft` and `bg-success/5` with `bg-success-soft` in calloutVariants (these soft tokens already exist in globals.css/tailwind.config.ts). Verify at runtime that the rendered background is a faint tint, not a solid fill.
- **Evidence:**
```
amber: 'border-l-warning text-text bg-warning/5' ... success: 'border-l-success bg-success/5 text-text'
```

#### [designsystem-3] Badge and Stat `live` tone render emerald, not indigo — color-state names are scrambled vs the LEDGER
*MEDIUM · consistency · canvas: both · confidence: high*

- **Where:** src/components/ui/badge.tsx:15 (live), :17 (amber); src/components/ui/stat.tsx:16-18
- **Problem:** Per the LEDGER and spec 0.6, indigo = live/now and a Stat/Badge `live` indicator must be INDIGO. Here Badge `live` = `text-success` (emerald) and Stat `live` = `text-success` (emerald), while the `amber` tone is actually indigo (`text-accent`). So the names are inverted relative to the color-state law: there is no indigo 'live/now' tone exposed under that name, and a developer marking something 'live' gets green. Founder page uses `<Badge tone="live">` expecting a live indicator and would render emerald.
- **Expected:** Spec 0.6: 'Stat ... optionally live (indigo)'; Badge tones neutral/accent/success/amber/live, with live/now = indigo (#4f46e5). Emerald is reserved for earned/mastered/correct.
- **Fix:** Rename/remap tones so the API matches the law: a `live` tone = indigo (text-accent + accent-soft + accent-line), a `success` tone = emerald, an `accent` tone = indigo. Audit the ~18 existing `tone="live"` call sites (Stat 'Correct'/'Reviewed' counts should become `success`/emerald; any true 'live now' badge should be indigo) and update them to the corrected names.
- **Evidence:**
```
badge live: 'border-success-border bg-success-soft text-success'; stat toneClass live: 'text-success'
```

#### [designsystem-4] Primary CTA only gets shadow-accent on hover — its signature indigo glow never appears on mobile
*MEDIUM · visual · canvas: mobile · confidence: high*

- **Where:** src/components/ui/button.tsx:27-28 (variant `amber` = the indigo primary)
- **Problem:** The primary button variant uses `shadow-card hover:shadow-accent`. The indigo glow (shadow-accent) only renders on hover, which does not exist on touch devices. On the primary canvas (mobile) the single most important action never shows the glow the LEDGER says marks 'the one action that matters'. Additionally there is no `primary` or `danger` variant name (variants are `amber`/`ghost`/`destructive`), and the `amber` variant is indigo-filled — so the spec's amber-fill marketing-decision CTA cannot be expressed by this primitive.
- **Expected:** Spec 0.2/0.6: shadow-accent is the resting state of the primary CTA (the indigo glow marks it); a distinct `amber` (amber fill) variant exists for the marketing decision CTA.
- **Fix:** Give the primary variant `shadow-accent` at rest (e.g. `bg-accent text-text-on-accent shadow-accent hover:bg-accent-hover`). Add a genuine `amber` variant (bg-warning fill) for the marketing CTA and rename the current `amber` variant to `primary`; alias `destructive`->`danger` to match the spec/LEDGER vocabulary.
- **Evidence:**
```
amber: 'bg-accent text-text-on-accent shadow-card hover:bg-accent-hover hover:shadow-accent'
```

#### [designsystem-5] Input validation error is not announced (no role="alert")
*MEDIUM · accessibility · canvas: both · confidence: high*

- **Where:** src/components/ui/input.tsx:54-58
- **Problem:** The error message is associated via aria-describedby and aria-invalid, but the error <p> has no `role="alert"` (or aria-live). Spec 0.9 explicitly requires errors to be announced via role=alert. As written, a screen-reader user who submits and an error appears dynamically will not hear it unless they navigate back to the field.
- **Expected:** Spec 0.9: 'every input labeled; errors announced via role="alert".'
- **Fix:** Add `role="alert"` to the error <p> element: `<p id={errorId} role="alert" className="text-label text-danger">{error}</p>`.
- **Evidence:**
```
{error && (\n  <p id={errorId} className="text-label text-danger">\n    {error}\n  </p>\n)}
```

#### [designsystem-6] Shared LoadingState is a centered spinner — violates the skeletons-everywhere route-loading law
*MEDIUM · state · canvas: both · confidence: medium*

- **Where:** src/components/ui/state.tsx:42-49 (LoadingState)
- **Problem:** LoadingState renders a centered Loader2 spinner, and its module docstring states it is the 'shared ... LOADING / EMPTY / ERROR states every route reuses.' Spec 0.6/0.9 mandate that every route's loading state uses skeletons shaped like the real content — 'never a centered spinner.' Offering (and documenting) a centered-spinner primitive as the route loading vocabulary invites the exact pattern the spec forbids and causes layout shift on hydration.
- **Expected:** Spec 0.6: 'Every route's loading state uses skeletons shaped like the real content ... never a centered spinner.'
- **Fix:** Demote LoadingState to inline/button use only and stop recommending it for route loading; ensure each route's loading.tsx composes Skeleton blocks matching its content. If a generic loader must exist, document it as for small inline regions, not full-route loading.
- **Evidence:**
```
<Loader2 className="h-7 w-7 animate-spin text-accent" aria-hidden="true" /> ... 'Centered loading indicator'
```

#### [designsystem-7] Mobile BottomSheet has no grab handle, no swipe-down dismiss, and fades instead of sliding up
*MEDIUM · interaction · canvas: mobile · confidence: high*

- **Where:** src/components/ui/dialog.tsx:47-48 (bottom side), :132-137 (SheetContent)
- **Problem:** The Sheet/bottom variant reuses DialogContent with `data-[state=open]:animate-fade` (a 6px rise + fade) and renders no grab handle and no swipe-to-dismiss. Spec 0.6 requires the mobile BottomSheet to 'slide up from the bottom (spring), have a grab handle, dismiss on swipe-down or backdrop tap.' Currently it pops with a fade and can only be dismissed by backdrop/Esc — the expected mobile gesture and affordance are missing on the primary canvas.
- **Expected:** Spec 0.6 BottomSheet: spring slide-up, visible grab handle, swipe-down dismiss + backdrop tap, focus trap/restore.
- **Fix:** For side="bottom", render a centered grab-handle bar at the top of the content, replace the fade with a Framer slide-up using SPRING (gated by useReducedMotionSafe -> opacity-only when reduced), and wire a swipe-down drag gesture that closes the Dialog. Keep backdrop tap + Esc (Radix already provides these).
- **Evidence:**
```
bottom: 'inset-x-0 bottom-0 w-full rounded-t-2xl border-t data-[state=open]:animate-fade'
```

#### [designsystem-8] Muted ink at 11px in Stat labels and Input hints fails the AA-at->=14px rule
*MEDIUM · accessibility · canvas: both · confidence: medium*

- **Where:** src/components/ui/stat.tsx:25 (label); src/components/ui/input.tsx:49-53 (hint)
- **Problem:** Stat's label uses `text-micro` (11px) with `text-text-muted` (#6b7280), and Input's hint uses `text-label` (11px) with text-text-muted. The LEDGER/spec 0.9 explicitly states muted ink-3 #6b7280 'is AA on white at >=14px — never put it smaller.' At 11px on white #6b7280 is ~4.0:1, below the 4.5:1 AA floor for small text, and worse on any tinted surface.
- **Expected:** Spec 0.9: never render the muted ink below 14px. Captions/labels are 12px in the type scale but should use a higher-contrast ink at small sizes.
- **Fix:** Either raise these labels/hints to >=14px, or switch the small (11-12px) muted text to `text-text-secondary` (#44495a, ~9:1) so it stays AA at that size. Apply consistently to Stat label and Input hint.
- **Evidence:**
```
Stat: 'mt-1.5 font-sans text-micro uppercase tracking-wide text-text-muted'; Input hint: 'text-label text-text-muted'
```

#### [designsystem-9] Display type tokens overshoot the Part 0.3 exact scale (40-64px floor/cap vs 28/40px hero)
*MEDIUM · visual · canvas: mobile · confidence: medium*

- **Where:** tailwind.config.ts:69-71 (display-1 / display-2 / course-h1)
- **Problem:** Part 0.3's exact scale puts the page-hero Display-1 at 28px mobile / 40px desktop. The `display-1` token is `clamp(40px,6vw,64px)` — at 375px (6vw=22.5px) it floors at 40px (43% over the 28px spec) and tops at 64px on desktop (60% over the 40px spec). The named tokens are offset by one tier from the spec table (display-2 = clamp(28,...,40) is what spec calls Display-1). Oversized mobile heroes risk awkward wrapping on 375px and break the documented 'exact' scale.
- **Expected:** Spec 0.3 type table: Display-1 28px/1.15 mobile, 40px/1.1 desktop; Display-2 22px mobile / 30px desktop; Card-h3 18px mobile / 20px desktop.
- **Fix:** Re-align the display fontSize tokens to the Part 0.3 table (e.g. display-1 -> clamp(28px,5vw,40px); display-2 -> clamp(22px,3.5vw,30px); card-h3 -> responsive 18->20px). Audit hero usages after the change to confirm no overflow at 375px.
- **Evidence:**
```
'display-1': ['clamp(40px,6vw,64px)', ...], 'display-2': ['clamp(28px,3.8vw,40px)', ...]
```

### LOW

#### [designsystem-10] Buttons and inputs use 12px radius (rounded-md) — spec calls for 10px; no 10px token exists
*LOW · consistency · canvas: both · confidence: high*

- **Where:** src/components/ui/button.tsx:23 (rounded-md); src/components/ui/input.tsx:42 (rounded-md); tailwind.config.ts:99-108 (borderRadius)
- **Problem:** Spec 0.4 specifies inputs/buttons at 10px radius. The borderRadius scale defines xs6/sm8/md12/lg16/... but no 10px step, and Button/Input use `rounded-md` = 12px. Cards correctly use rounded-lg = 16px and pills 9999px.
- **Expected:** Spec 0.4: 'inputs/buttons 10px'.
- **Fix:** Add a 10px radius token (e.g. `md: '10px'` or a new `btn: '10px'`) and apply it to Button and Input, or accept 12px and update the spec note. Pick one and make it consistent across both primitives.
- **Evidence:**
```
buttonVariants base: '... rounded-md ...'; Input: 'h-12 rounded-md border ...'
```

#### [designsystem-11] Card padding is fixed at 24px — no 20px mobile padding
*LOW · visual · canvas: mobile · confidence: medium*

- **Where:** src/components/ui/card.tsx:22-26 (padding md = p-6)
- **Problem:** Default card padding is `md` = p-6 = 24px on all breakpoints. Spec 0.4 sets card padding to 20px mobile / 24px desktop. On a 375px screen the extra 8px (4px each side) narrows already-tight content.
- **Expected:** Spec 0.4: 'Card padding: mobile 20px / desktop 24px.'
- **Fix:** Make the default padding responsive, e.g. `md: 'p-5 sm:p-6'` (20px mobile, 24px desktop), or add a responsive default variant.
- **Evidence:**
```
padding: { ... md: 'p-6', ... } defaultVariants: { ... padding: 'md' }
```

#### [designsystem-12] Dialog/Sheet use shadow-panel (= shadow-card) instead of shadow-raised
*LOW · visual · canvas: both · confidence: high*

- **Where:** src/components/ui/dialog.tsx:63 (DialogContent shadow-panel)
- **Problem:** DialogContent applies `shadow-panel`, which is aliased to `var(--shadow-card)` in tailwind.config.ts. Spec 0.2 says sheets/popovers use shadow-raised (the heavier elevation). Modals/sheets therefore float on the lighter card shadow.
- **Expected:** Spec 0.2: 'shadow-raised for sheets/popovers'.
- **Fix:** Change DialogContent's `shadow-panel` to `shadow-raised`.
- **Evidence:**
```
'fixed z-50 border-border bg-panel-metal p-6 shadow-panel focus-visible:outline-none'
```

#### [designsystem-13] UI labels (Tabs, Chip, Toast title) render in serif instead of Inter; stale 'Saira/amber' comments
*LOW · consistency · canvas: both · confidence: medium*

- **Where:** src/components/ui/tabs.tsx:36 (font-saira); src/components/ui/chip.tsx:20 (font-saira); src/components/ui/toast.tsx:18,21 (font-saira)
- **Problem:** Part 0.3 reserves the serif (Crimson Pro) for headlines ONLY; all UI/body uses Inter. Tab labels, suggestion chips, and toast titles use `font-saira` (the serif alias). These are UI controls/labels, not headlines. Comments also still reference 'amber underline'/'Saira pill'/V1 prototype, which is misleading after the V2 indigo retheme.
- **Expected:** Spec 0.3: serif for headlines only; UI in Inter.
- **Fix:** Switch Tabs trigger, SuggestionChip, and Toast title to `font-sans`. Update the stale 'amber'/'Saira' comments to reflect the indigo V2 system.
- **Evidence:**
```
Tabs: '... font-saira text-[13px] font-semibold uppercase ...'; Chip: '... font-saira text-[12.5px] ...'
```

#### [designsystem-14] Button hover lift is y:-1, inconsistent with motion.ts liftHover (y:-2) and spec
*LOW · interaction · canvas: desktop · confidence: high*

- **Where:** src/components/ui/button.tsx:86 (whileHover: { y: -1 })
- **Problem:** The Button hover uses `whileHover: { y: -1 }`, but motion.ts exports `liftHover = { y: -2 }` and spec 0.6 specifies hover lift y:-2. Minor inconsistency in the shared motion language.
- **Expected:** Spec 0.6: hover 'lift y:-2'; motion.ts liftHover = y:-2.
- **Fix:** Change the Button whileHover to `{ y: -2 }` (or import and use `liftHover` from motion.ts) for consistency.
- **Evidence:**
```
{ whileTap: { scale: 0.97 }, whileHover: { y: -1 } }
```

#### [designsystem-15] Root metadata description leans into 'instructor that adapts to you' framing
*LOW · honesty · canvas: n/a · confidence: medium*

- **Where:** src/app/layout.tsx:38-39 (metadata.description)
- **Problem:** The site description is 'Earn your power-engineering ticket with a master instructor that adapts to you...'. The honesty moat (0.10) says the tutor is 'the Chief' and bans 'AI tutor'/'personal/human instructor' framing; 'a master instructor that adapts to you' edges toward the personalized-instructor framing the moat steers away from. It also mentions 'your first 5th-class certificate' while the shipped product centers on 4th/3rd.
- **Expected:** Spec 0.10: describe the tutor as 'the Chief' by behavior; avoid generic 'instructor' personalization claims.
- **Fix:** Reword to the Chief framing, e.g. 'Earn your Canadian power-engineering ticket with the Chief — guided lessons, 2,927 audited practice questions, and a 100-question SOPEEC-weighted simulator.' Drop or qualify the 5th-class reference to match the 4th/3rd focus.
- **Evidence:**
```
description: 'Earn your power-engineering ticket with a master instructor that adapts to you — from your first 5th-class certificate to chief engineer...'
```

#### [designsystem-16] Toaster forces theme="dark" on a light-only app and anchors bottom-center over the mobile CTA zone
*LOW · visual · canvas: mobile · confidence: medium*

- **Where:** src/components/ui/toast.tsx:13-15
- **Problem:** The app is light (color-scheme: light, light surfaces) but Toaster passes `theme="dark"`. classNames override the background to bg-surface-2 (a light grey #eef1f6) with dark ink, so sonner's dark-theme defaults (e.g. close button, default action colors) can clash with the light surface. Position `bottom-center` on mobile can also overlap the fixed bottom nav + bottom-anchored primary CTA (the pb-24 reserve), covering the one action that matters.
- **Expected:** Consistent light theming; toasts must not occlude the mobile primary CTA / bottom nav.
- **Fix:** Set `theme="light"` (the overrides already target light surfaces), and offset the toast position above the bottom nav on mobile (e.g. add bottom offset/margin so it clears the pb-24 reserve).
- **Evidence:**
```
<SonnerToaster theme="dark" position="bottom-center" ...>
```

---

# 4. THE LANDING PAGE REWRITE (Priority 2 — conversion)

> A complete, implementation-ready rewrite. Apply the exact copy in blockquotes directly; add the sourced-anchor constants in its CONSTANTS sub-section. Where this rewrite's hero note calls the raw indigo CTA fine, defer to bug `landing-7` (repoint `indigo-500` to the `accent` token).

**Files in scope:** `src/app/(marketing)/page.tsx`, `src/components/marketing/hero-entrance.tsx`, `src/components/marketing/hero-gauge.tsx`, plus copy-feeding constants in `src/modules/payments/pricing.ts` and `src/contracts/constants.ts`.

**Authoritative source for every number below = the DECISIONS LEDGER honesty moat** (`COMPLETE_EXPERIENCE_SPEC.md` lines 169–174). Where the older `MARKETING_FUNNEL_BLUEPRINT.md` and `pricing.ts` disagree with the LEDGER (e.g. "$600/paper," "$2,400 for a 3rd," "$165 Alberta rewrite," "All-Access $149," "Career Pass"), **the LEDGER wins.** Several of those stale figures are currently live on this page and are flagged below.

---

### 0. THREE THINGS THAT MUST CHANGE BEFORE ANYTHING ELSE (moat + factual defects)

These are not style notes. They are honesty-moat / factual breaks shipping right now.

1. **`page.tsx` line 220 — `'3,500+'` "Unique questions" is a fabricated figure.** The audited, true count is **2,927** (LEDGER 169). "3,500+" is both wrong and an un-citable inflation on the one audience that will count. **Replace with `2,927`.** This is the single most damaging line on the page — it undermines the exact "every number is checkable" trust the moat is built on.

2. **`hero-entrance.tsx` line 60 — "built by a 1st-class chief power engineer" misattributes the builder.** Per the moat (169, and blueprint line 1244) the platform is **built by a 4th-class engineer writing his own 3rd**, and **reviewed/audited by a 1st-class chief power engineer**. Claiming a 1st-class chief *built* it is a false credential and throws away the strongest trust wedge this audience has ("one of us, writing the same paper"). **Fix the attribution** (copy below).

3. **The price anchors are the wrong, weaker numbers.** The page anchors on `$600/paper` and `$2,400` for a 3rd (`pricing.ts` `INCUMBENT_PRICE_PER_PAPER_CAD` / `INCUMBENT_THIRD_CLASS_CAD`) and computes a limp **"$901 Saved vs competitors"** stat (line 145: `2400 - 1499`). The LEDGER's sanctioned, far stronger anchors are: **a full 4th class is $1,400–1,500 in PanGlobal books before a single hour of teaching**, **ABSA re-exam $113.10**, **raise $8,000–15,000+/yr per class**, incumbent PE101 **$675 (4th) / $875 (3rd) per paper** (never "$850"). Swap the constants (see §6) and lead with the **book** and the **raise**, not a $901 subtraction.

---

### 1. THE NARRATIVE ARC — where it sags and the correct order

**The page should walk:** recognition → problem → contrast → product (how it teaches) → proof → price (value dwarfs it) → action.

**What it actually does today:**

| # | Current section | Beat it serves | Verdict |
|---|---|---|---|
| 1 | Hero | recognition | **Sags.** Generic "Learn power engineering. Pass the SOPEEC exam." — no paper, no wedge, no recognition. |
| 2 | Contrast (them vs us) | contrast | OK bones, weak lines, wrong anchor. |
| 3 | 3 stat cards | proof? | **Sags.** "$901 saved / 65% pass mark / ∞" — none of these is proof of *us*. |
| 4 | Method (4 cards) | product/method | Generic headers; reads academic, not like a superpower. |
| 5 | Honest math | price anchor | **Wrong numbers**, and it fires *before* proof. |
| 6 | Platform proof (3 stats) | proof | Comes too late, and contains the "3,500+" lie. |
| 7 | Ladder (2 cards) | price | **Incomplete** — no Class Pass (the 3rd-class buyer's actual product). |
| 8 | Email + CTA | action | Bland; final CTA is an email form, not a decision. |

**Two structural failures:**

- **The PROBLEM beat is missing entirely.** Nothing names the pain — studying alone, a $1,400 book that *sits there and can't tell you what you got wrong*. This audience must feel *understood* before they'll believe the pitch. (Blueprint §2 "The Problem" and the founder story both lead with this; the landing skips it.)
- **PROOF fires after PRICE.** The honest-math anchor (5) lands before the proof stats (6). You're asking for the sale before you've shown the goods. Proof must precede price.
- **The PRODUCT beat is thin.** Four abstract "method" cards gesture at pedagogy but never *show* the thing: the Chief teaching on your exact miss, the 100Q/3hr simulator, the readiness gauge, the paper drawn as a finite climb. The blueprint has these showcases; the landing has adjectives.

**Correct order to ship:**

1. **Hero** — recognition + the "writing the same paper" wedge + free first lesson.
2. **The Problem** *(NEW)* — the $1,400 book that can't teach; studying alone.
3. **Contrast** — old way / Power Eng Academy (re-anchored).
4. **How it teaches** *(rebuilt from the method cards)* — 3–4 concrete capabilities, framed as the superpower.
5. **Proof** — 2,927 audited / 0 wrong keys · 227 lessons · 1st-class chief reviewed · pass rate "—".
6. **The honest math** — $1,400 book + $113.10 re-exam → the $8,000–15,000+/yr raise dwarfs the price.
7. **Free → paid ladder** — Free · Paper Pass · **Class Pass** (3 cards).
8. **Final CTA** — one decision (start free), email capture demoted to a secondary line.

---

### 2. SECTION-BY-SECTION REWRITE

#### 2.1 Hero (`hero-entrance.tsx` + `hero-gauge.tsx`)

**(a) What's there now & why it sells poorly.**
- Eyebrow `"Canada's power-engineering academy"` — fine to keep (academy framing is intentional), but it's a category label, not a hook.
- Headline `Learn power engineering. Pass the SOPEEC exam.` — **the weakest line on the page.** It's the literal job description of every competitor. No paper code, no recognition, no reason to believe. A marketer wrote this; a power engineer wouldn't read past it.
- Subhead — **misattributes the builder** ("built by a 1st-class chief power engineer," see §0.2) and is a run-on of three half-claims ("Rigorous, SOPEEC-aligned… adapts to what you get wrong… toward chief engineer. Access until you pass.").
- Primary CTA `Begin your training` — vague, slightly LARP-y; doesn't say *free* or *first lesson*.
- Secondary CTA `See pricing` — pushes price before desire.
- Microcopy `Free to begin · no card required.` — good, keep the substance.

**(b) Replacement copy.**

Eyebrow (keep):
> Canada's power-engineering academy

Headline (default to 3A1; swap the paper token to the visitor's selected/last paper where known):
> Pass your 3A1. Built by an engineer writing the same exam.

Subhead (fixes attribution; specificity over adjectives):
> 227 guided lessons. 2,927 original questions. The Chief knows which lesson you're on, knows your weak spots, and explains the exact concept you're missing — for your paper, not a generic course.

Supporting credentials line (small mono):
> Built in Canada for the SOPEEC papers — 4A · 4B · 3A1 · 3A2 · 3B1 · 3B2. Question keys independently audited and reviewed by a 1st-class chief power engineer. First lesson free, no credit card.

Primary CTA:
> Start your first lesson free

Secondary CTA (replaces "See pricing"):
> See how it teaches

Microcopy (keep):
> Free to begin · no card required.

**(c) Structural / visual.**
- **Add the paper-chip entry cue** below the CTAs (blueprint §1, line 47–53) — `Which paper are you writing?` then chips `4A · 4B · 3A1 · 3A2 · 3B1 · 3B2` deep-linking into `ExamSelectStep` preselected. This is the paper-first wedge and it converts.
- **375px:** stack `HeroGauge` *above* the text block (it's `hidden lg:block` today — show a smaller dial on mobile or move it above the headline per blueprint line 57); primary CTA full-width, bottom-anchored within the hero block (Fitts); chips wrap two-up.
- **1280px:** keep the `1.1fr / 0.9fr` split, gauge right. Relabel the dial face `READINESS — predicted pass` (spec line 261) instead of "Exam-ready (illustrative)"; keep the **Illustrative sample** chip exactly as-is (this is what makes the gauge honest).
- One indigo focus only: the primary CTA is the single accent. Note the hero uses `bg-indigo-500` CTAs — consistent with the indigo "single next action" rule. Keep.

---

#### 2.2 The Problem *(NEW SECTION — insert between hero and contrast)*

**(a) Why add it.** There is no place on the page where the reader feels *seen*. Recognition precedes trust (blueprint line 349). This is the cheapest conversion lift available.

**(b) Copy.**

Eyebrow:
> Studying for this alone

Headline:
> The book costs $1,400. It still can't tell you what you got wrong.

Body:
> A full 4th class runs $1,400–1,500 in PanGlobal textbooks — before a single hour of teaching. The book is good. But it can't tell you which concept you just missed, can't hand you the next question off your weakest topic, and can't explain thermodynamics a second way when the first way didn't land. It sits there. You study alone and hope it sticks until exam day.

**(c) Structural / visual.** A single quiet `Reveal standalone` band on the light surface, `max-w-2xl`, serif `text-display-2` headline with the `$1,400` in `text-accent`. No card chrome — this is the page's emotional low point; let it breathe. 375px: full-width, generous vertical padding. Sets up the contrast section as the turn.

---

#### 2.3 Contrast — "them vs us" (`page.tsx` 103–139)

**(a) What's there & why it sells poorly.**
- Eyebrow `Why this academy is different` — filler ("different" is the most over-claimed word in edtech).
- H2 `Not a question bank. An instructor.` — the *idea* is right, but "An instructor" collides with the moat: the tutor persona is **the Chief**, never a generic "instructor" (169). Reframe.
- Old-way bullets: `$600+ per paper — with no teaching included` understates the real anchor (incumbent is $675/$875; the book is $1,400–1,500). The other three bullets are fine and true.
- Power Eng Academy bullets are decent but abstract ("Adaptive instruction — one focused question at a time").

**(b) Copy.**

Eyebrow:
> The old way vs. taught

Headline:
> Not a question bank. You get taught.

Old-way card (header keeps mono uppercase muted):
> THE OLD WAY
> - $1,400+ in textbooks for a full 4th class — no teaching, no help when you're stuck
> - A six-month access clock; miss the exam, pay $113.10 to rewrite and start the clock again
> - A PDF and a static bank that emails you a score
> - No idea *why* you got it wrong — just "incorrect"

Power Eng Academy card (header keeps mono uppercase accent):
> POWER ENG ACADEMY
> - The Chief teaches on your exact miss — one focused question at a time, the way a chief teaches on the floor
> - Access until you pass — one payment, no clock, no second bill
> - Every wrong answer explains the misconception that led you there
> - Real SOPEEC paper weightings — 54% of your 3A1 is thermo, and you'll know it cold

**(c) Structural / visual.** Keep the two-card grid (`sm:grid-cols-2`), accent ring on the right card. 375px: cards stack, Power Eng Academy card second (the "after"). Keep the `ring-1 ring-accent` on ours — but note that's currently `ring-accent` which should resolve to indigo; confirm only **one** indigo focus per screen rule isn't broken by also ringing other cards (it isn't — this is the one emphasized element here).

---

#### 2.4 How it teaches *(rebuild of the "method" section, `page.tsx` 160–178)*

**(a) What's there & why it sells poorly.**
- `SectionHeading` title `A genuinely better way to earn the trade` — **vague + soft-superlative.** "Genuinely better way" is exactly the unproven adjective the moat bans in spirit. Sub `Not another question bank — an academy with a point of view` is inside-baseball positioning, not a benefit.
- The four `PRINCIPLES` cards:
  - `Instruction, not a quiz` — good idea, but "the way a master chief engineer teaches" should be "the Chief."
  - `Built on learning science` — names retrieval/spacing/interleaving (good, true, a real superpower) but the header reads like a syllabus. Make the *benefit* the header.
  - `Anchored to the plant floor` — strong, keep the spirit.
  - `SOPEEC-aligned, honestly independent` — this is a disclaimer wearing a card. It belongs in the footer line, not as 1 of 4 "method" pillars. **Cut from the grid.**

**(b) Copy.** Retitle the section, make it the **product** beat (concrete, showable), and convert the four soft principles into three sharp capabilities:

SectionHeading:
> eyebrow: How it teaches
> title: It teaches the way a chief teaches on the floor
> sub: Not a quiz that grades you — a method that gets the concept to stick until exam day.

Card 1 — the Chief:
> Ask the Chief
> The Chief knows which lesson you're on and which objectives are shaky, asks one focused question at a time, and re-explains the concept a second way when the first didn't land. When you miss, every wrong option tells you the misconception behind it — not just "incorrect."

Card 2 — learning science as superpower:
> What you study, you keep
> Retrieval practice, spaced repetition, and interleaving are built into the path, so the thermo you learn in week one is still there on exam day — not gone by the weekend. The same science a $200/hr tutor uses, running on every question you answer.

Card 3 — plant-floor anchoring:
> Tied to the gauge you'll actually watch
> Every concept connects to the gauge you'll read, the alarm you'll chase, and the consequence if it's ignored. You're not memorizing for a test — you're learning the plant. Knowledge you can stand on.

Card 4 — readiness (the signature instrument):
> A readiness number you can trust
> Your mastery of every objective is read like an instrument on the panel and rolled into one decay-adjusted readiness score — so "am I ready to write?" stops being a guess. It reads "—" until you've earned it; we don't fake a number.

**(c) Structural / visual.** Keep the `sm:grid-cols-2` card grid (now 4 benefit cards, even grid). Move the `notAffiliatedDisclaimer` to the email/footer band only. 375px: single column, accent rule + serif h3 per existing pattern. **Optional but recommended (blueprint Features 1–5):** promote Card 1 and Card 4 into small *illustrative* frames — a single `OptionButton` mid-answer showing the wrong-state misconception panel, and the `GaugeDial` reading "READINESS — predicted pass," each carrying the `hero-gauge.tsx` "Illustrative sample" chip. This is the missing "show, don't tell" product proof.

---

#### 2.5 Proof *(move ABOVE the honest-math section; rebuild `page.tsx` 209–231)*

**(a) What's there & why it sells poorly.** Title `Rigorous preparation, honest results` is fine-ish but the stats are broken: `3,500+` is **false** (§0.1), `Live` readiness is a feature not a proof number, and the section omits the two strongest, checkable trust facts: **zero wrong answer keys** and **1st-class chief reviewed**.

**(b) Copy.**

SectionHeading:
> eyebrow: Built to be checked
> title: Every number on this page is verifiable
> sub: This audience price-checks and fact-checks. Good. Start here.

Four-stat row (replace the three):
> 2,927 — Original questions, independently audited
> 0 — Wrong answer keys
> 227 — Guided lessons
> — — Verified pass rate (shown when earned)

Caption line under the stats:
> Question keys independently audited (zero wrong) and reviewed by a 1st-class chief power engineer. The pass-rate slot stays blank until we've earned a number worth publishing — refusing to fake it is the most honest thing on this page.

**(c) Structural / visual.** `sm:grid-cols-2 lg:grid-cols-4` (four stats). The `0` and `2,927` run `useCountUp()`; the pass-rate `—` is static, in `text-text-muted`, with a `role="status"`/tooltip explaining it. 375px: 2×2 grid. Tone: keep `default` for counts, the pass-rate `—` muted (not amber — it's not "needs work," it's "not yet earned").

---

#### 2.6 The honest math (`page.tsx` 182–205)

**(a) What's there & why it sells poorly.** Real bones, wrong numbers. It anchors on `$600/paper` and `$2,400 for a 3rd` (the stale `pricing.ts` constants), which **understate** the true pain and don't match the LEDGER. It also never names the **raise** — the upside that makes every price irrelevant. The closing line ("Transparent, published pricing… No dark patterns — just a fair price") is meta-commentary about *how honest we are* rather than a benefit; show, don't announce.

**(b) Copy.**

Eyebrow:
> The honest math

Anchor headline (lead with the book and the raise):
> The textbook alone is $1,400. The raise is $8,000–15,000 a year.

Body:
> A full 4th class costs $1,400–1,500 in PanGlobal books before anyone teaches you a thing. Incumbent online prep runs $675 a paper (4th) and $875 (3rd) — a practice bank, still no teaching. Miss the exam and ABSA charges $113.10 to rewrite, plus months stuck a class while colleagues move up. Here, a Paper Pass is a one-time $399 (4th) / $449 (3rd) of guided teaching — and you keep it until you pass.

Upside callout (amber, its own line — the LEDGER's "instructive amber," not alarm):
> Each class you clear is worth $8,000–15,000+ a year — every year after. The 3rd class is the ticket that gets you hired and earns the raise. Getting there should be the cheapest part.

CTA:
> See transparent pricing

**(c) Structural / visual.** Keep the `Card variant="feature"` centered band. Render `$1,400`, `$8,000–15,000` in `text-accent`. Add the amber upside callout as a `Callout tone="amber"` line beneath the body (blueprint line 442). **Every figure from constants, not hardcoded** — see §6 for the constants to add. 375px: single column, CTA full-width bottom-anchored.

---

#### 2.7 Free → paid ladder (`page.tsx` 63–83, 235–271)

**(a) What's there & why it sells poorly.**
- **Only two tiers (Free, Paper Pass).** The 3rd-class climber — your highest-value buyer, the one chasing the raise — has *no card for the product they want* (the Class Pass, $1,499 3rd / $699 4th). That's leaving the best money on the table and breaking the "clear path… toward chief engineer" promise the heading makes.
- Paper Pass blurb says **"your tutor"** (line 78) — moat violation; it's **the Chief**.
- `POPULAR` badge (line 256) — **unprovable social-proof claim at launch** (you can't show "most chosen" yet). This edges into the dark-pattern zone the moat forbids. Replace with a *factual* chip.
- Free blurb is good; "your real readiness number" is on-brand.
- Section title `A clear path from your first question to chief engineer` is fine; sub eyebrow `Begin free, climb when ready` is fine.

**(b) Copy.** Three cards:

Free:
> tier: Free
> price: $0 · no card
> blurb: Your first full lesson, the placement diagnostic, and your real readiness number — see the standard before you pay a dollar.
> cta: Start free

Paper Pass (the highlighted/recommended card — factual chip, not "POPULAR"):
> tier: Paper Pass
> price: From $399 · one-time, until you pass
> chip: PAY ONCE · UNTIL YOU PASS
> blurb: The one paper you're writing — every guided lesson, the full audited question bank, the 100-question / 3-hour simulator, and the Chief. One payment, no monthly clock.
> cta: Choose your paper

Class Pass *(NEW card)*:
> tier: Class Pass
> price: From $699 · one-time, until you pass
> blurb: The whole class, every paper, end to end — for less than buying each paper alone. The 3rd-class ticket that gets you hired and earns the raise.
> cta: Get a Class Pass

**(c) Structural / visual.** Grid to **3-up** (`sm:grid-cols-3` on tablet/desktop). Paper Pass keeps `variant="feature"` emphasis as the recommended middle card. Replace the `Badge tone="amber" "POPULAR"` with the factual `PAY ONCE · UNTIL YOU PASS` chip (mono). Prices via `paperPassPrice('4th')` and `PRICES_CAD.LEVEL_PASS['4th']` — never hardcoded. 375px: stack three cards, Paper Pass first or visually lifted. Note: the LADDER array and `Stat`/`Badge` imports already exist; add the third object.

---

#### 2.8 Final CTA + email capture (`page.tsx` 275–288)

**(a) What's there & why it sells poorly.** The page *ends on an email form.* The last action you offer a convinced reader is "subscribe to a newsletter," not "start." `Study with intent` / `Exam guidance, in your inbox` is generic content-marketing voice. The decision (start free) should be the closer; email is a fallback for the not-yet-ready.

**(b) Copy.** Make the final band a decision, with email demoted:

SectionHeading:
> eyebrow: Judge it yourself
> title: The first lesson is free. So is finding out you can do this.
> sub: No credit card, no clock. Start the paper you're writing and let it prove itself.

Primary CTA (solid, the closer):
> Start your first lesson free

Reassurance row (mono, beneath):
> First lesson free, no card · Access until you pass · Cancel anytime · Secure checkout via Stripe

Email capture (demoted to a single secondary line below the CTA):
> Not ready to start? Get one practical exam tip a week. Leave anytime.
> [EmailCaptureForm — ctaLabel: "Send me tips"]

Footer disclaimer (keep, unchanged):
> Power Eng Academy is independent and not affiliated with SOPEEC or any provincial authority.

**(c) Structural / visual.** One `Button size="lg"` (the decision) as the hero of the band; `EmailCaptureForm` shrinks to a one-line secondary control beneath. `max-w-2xl` centered, `Reveal standalone`. 375px: CTA full-width; email field full-width below. Keep `notAffiliatedDisclaimer` at the very bottom.

---

### 3. THE CARDS — card-by-card

**Contrast cards (2):** *Old way* needs the **real** pain numbers — $1,400+ in books, $113.10 re-exam, "emails you a score," "just 'incorrect'." *Power Eng Academy* needs to name **the Chief** and a **concrete** differentiator the reader can picture (teaching on the miss; the 54%-thermo specificity). Today both are abstract; the rewrite makes the contrast a *story* (alone-and-guessing vs. taught-on-your-miss). See §2.3.

**Stat cards (3 "proof"):** All three currently fail as proof of *us*: `$901 saved` (a weak subtraction off a stale anchor), `65% pass mark` (the regulator's bar, not our achievement), `∞` (a gimmick glyph, and it implies a guarantee the moat won't let you make). Replace with the four checkable trust facts (2,927 / 0 / 227 / pass-rate "—"). The ambitious engineer reads "0 wrong keys" and "1st-class chief reviewed" as *this was built by someone who sweats accuracy like I do.* See §2.5.

**Method cards (4):** Make the *benefit* the header, name the Chief, frame learning science as a superpower ("what you study, you keep"), and **cut the disclaimer card**. The fourth slot becomes the readiness instrument — the thing that makes the credential feel *measurable and achievable*. See §2.4.

**Ladder cards (2 → 3):** Add **Class Pass** — without it the raise-chasing 3rd-class buyer has nowhere to land. Kill **"POPULAR"** (unprovable). Fix **"your tutor" → "the Chief."** Each card should make the reader feel the *fit*: Free = "see it free, risk nothing," Paper = "the exact paper I'm writing, pay once," Class = "the whole ticket that gets me hired." See §2.7.

**What every card needs to make this engineer feel "built for me":** a **paper code or a real number** (3A1, 2,927, $399, 54% thermo), the **Chief** by name, and **zero adjectives**. Specificity is the entire conversion mechanism for this audience.

---

### 4. EVERY WEAK / WRONG PHRASE → EXACT REPLACEMENT

| Location | Current (weak/wrong) | Replace with |
|---|---|---|
| `hero-entrance.tsx` 49–51 | "Learn power engineering. Pass the SOPEEC exam." | "Pass your 3A1. Built by an engineer writing the same exam." |
| `hero-entrance.tsx` 60 | "built by a 1st-class chief power engineer" **(false attribution)** | "Built by a 4th-class engineer writing his own 3rd; reviewed by a 1st-class chief power engineer." |
| `hero-entrance.tsx` 76 | CTA "Begin your training" | "Start your first lesson free" |
| `hero-entrance.tsx` 82 | CTA "See pricing" | "See how it teaches" |
| `page.tsx` 106 | Eyebrow "Why this academy is different" | "The old way vs. taught" |
| `page.tsx` 108 | "Not a question bank. An instructor." | "Not a question bank. You get taught." |
| `page.tsx` 119 | "$600+ per paper — with no teaching included" | "$1,400+ in textbooks for a full 4th class — no teaching" |
| `page.tsx` 145 | Stat "$901 · Saved vs competitors · 3rd Class" | "2,927 · Original questions, independently audited" |
| `page.tsx` 146 | Stat "65% · SOPEEC pass mark" | "0 · Wrong answer keys" |
| `page.tsx` 147 | Stat "∞ · Access until you pass" | "227 · Guided lessons" (move "access until you pass" into ladder/contrast copy) |
| `page.tsx` 164 | "A genuinely better way to earn the trade" **(soft superlative)** | "It teaches the way a chief teaches on the floor" |
| `page.tsx` 165 | "an academy with a point of view about how engineers are made" | "a method that gets the concept to stick until exam day" |
| `page.tsx` 50 | Method "Built on learning science" | "What you study, you keep" |
| `page.tsx` 47 | "the way a master chief engineer teaches on the floor" | "the way the Chief teaches on the floor" |
| `page.tsx` 58–60 | Method card "SOPEEC-aligned, honestly independent" | **Cut** (move disclaimer to footer); replace with "A readiness number you can trust" |
| `page.tsx` 189–195 | "$600 a paper… about $2,400 for a full 3rd Class" | "$1,400–1,500 in books for a full 4th class… $675/paper (4th), $875 (3rd) incumbent prep" |
| `page.tsx` 196–199 | "Transparent, published pricing… No dark patterns — just a fair price for serious instruction." | "Each class you clear is worth $8,000–15,000+ a year. Getting there should be the cheapest part." |
| `page.tsx` 214 | "Rigorous preparation, honest results" | "Every number on this page is verifiable" |
| `page.tsx` 220 | **"3,500+ · Unique questions" (FALSE)** | "2,927 · Original questions, independently audited" |
| `page.tsx` 221 | "Live · Readiness tracking" | "0 · Wrong answer keys" |
| `page.tsx` 78 | Ladder "…and your tutor." | "…and the Chief." |
| `page.tsx` 254–256 | Badge "POPULAR" **(unprovable)** | "PAY ONCE · UNTIL YOU PASS" |
| `page.tsx` 281 | "Exam guidance, in your inbox" | "The first lesson is free. So is finding out you can do this." |
| `page.tsx` 280 | Eyebrow "Study with intent" | "Judge it yourself" |
| `page.tsx` 32 (metadata) | "from your first 5th-class certificate toward chief engineer" | "for the SOPEEC papers you're actually writing — 4A, 4B, 3A1, 3A2, 3B1, 3B2" |
| `page.tsx` 37 (OG) | "for less than competing prep charges per paper" | "guided teaching for a one-time price, yours until you pass" |

---

### 5. SELLING WITHOUT LYING — make the value dwarf the price

**Make the value dwarf the price (all figures LEDGER-sanctioned):**
- **Lead with the book, not the competitor's course.** "$1,400–1,500 in PanGlobal books for a full 4th class, before a single hour of teaching" is the most *visceral, personally-verified* number this buyer owns — many already paid it. Against that, a one-time **$399 Paper Pass** that *teaches* reads as obviously cheaper and better.
- **Close the math with the raise.** "$8,000–15,000+/yr per class, every year after" makes any price a rounding error. Frame the 3rd class explicitly as **the ticket that gets you hired and earns the raise** (4th = the first/entry ticket, often before a PE job; never claim a generic raise for the 4th — that's a moat rule, line 172).
- **Use the re-exam fee as the cost of *not* being ready:** "$113.10 to rewrite, plus months stuck a class while colleagues move up." Loss framed as fact, not fear.

**Make the credential feel achievable:**
- The **readiness gauge** is the whole achievability device — it turns "can I pass?" into a number that climbs. Show it (Illustrative chip on), label it "READINESS — predicted pass."
- **Free first lesson + diagnostic + real readiness number** lets them *feel competent in three seconds*, before paying. "See the standard before you pay a dollar."
- The **paper-as-a-finite-climb** framing (227 lessons become an ordered route, not a pile) — borrow the CourseMap "climb" metaphor into the product section if you add the showcase.

**Make the learning science feel like a superpower (honest):**
- Name the mechanisms (retrieval practice, spaced repetition, interleaving) but sell the *outcome*: "What you study, you keep — the thermo from week one is still there on exam day." That's a benefit, not a syllabus.
- "Every wrong answer explains the misconception that led you there" — this is the single most differentiating, fully-true capability. Make it concrete in copy and, ideally, in an illustrative `OptionButton` frame.

**Honesty-moat compliance checklist for the rewrite (all green):**
- No banned superlatives (removed "genuinely better way," "different"). ✔
- Tutor is **the Chief** everywhere (fixed "your tutor"). ✔
- Only verified facts stated: 227, 2,927, 0 wrong keys, independently audited, 1st-class chief **reviewed** (not "built by"). ✔
- Pass rate shows **"—"** until earned, with an explicit honest caption. ✔
- Anchors are LEDGER figures: $1,400–1,500 books, $113.10 re-exam, $8,000–15,000+ raise, $675/$875 incumbent. ✔
- Prices from `PRICES_CAD` ($399/$449 paper, $699/$1,499 class) — none hardcoded. ✔
- No dark patterns: killed "POPULAR" and the "∞" implied-guarantee glyph; no countdowns, no fake scarcity, no invented strikethroughs. ✔
- 4th = entry/first ticket, 3rd = hired + the raise. ✔

**Current moat violations being removed:** the `3,500+` question count (false), the "built by a 1st-class chief" attribution (false), "your tutor" (persona breach), "POPULAR" (unprovable social proof), "∞ access" (implied guarantee), and "a genuinely better way" (soft superlative).

---

### 6. CONSTANTS THE ENGINEER MUST ADD/CHANGE (so copy stays sourced, never hardcoded)

In `src/modules/payments/pricing.ts` (or `constants.ts`), the live anchors don't match the LEDGER. Add/replace:

- `PANGLOBAL_FOURTH_CLASS_BOOKS_CAD = { min: 1400, max: 1500 }` — full-4th textbook anchor (LEDGER 170). **This becomes the headline anchor**, replacing the lead role of `INCUMBENT_PRICE_PER_PAPER_CAD = 600`.
- `ABSA_REEXAM_CAD = 113.10` — re-exam fee (LEDGER 170). Replaces the blueprint's stale "$165 Alberta."
- `RAISE_PER_CLASS_CAD = { min: 8000, max: 15000 }` — the upside (LEDGER 170).
- `INCUMBENT_PE101_PER_PAPER_CAD = { '4th': 675, '3rd': 875 }` — correct incumbent figures (LEDGER 170). The existing `INCUMBENT_PRICE_PER_PAPER_CAD = 600` understates; either retire it or keep only as a conservative floor — **do not show "$600/paper" as the lead anchor**, and never show "$2,400 for a 3rd" (`INCUMBENT_THIRD_CLASS_CAD`) as a savings subtraction.
- **Remove the `$901 saved` stat entirely** (`page.tsx` 145) — it depends on `INCUMBENT_THIRD_CLASS_CAD - PRICES_CAD.LEVEL_PASS['3rd']`, an arithmetic the LEDGER doesn't sanction and that reads as an invented comparison.

Prices already correct and to be used as-is from constants: `paperPassPrice('4th')` = $399, `paperPassPrice('3rd')` = $449, `PRICES_CAD.LEVEL_PASS['4th']` = $699, `PRICES_CAD.LEVEL_PASS['3rd']` = $1,499, `PRICES_CAD.PRACTICE_MONTHLY` = $149, `PRICES_CAD.PRACTICE_PAPER_SWITCH` = $49.

**Known gaps (note only, not blockers):** the hero gauge value (95) is illustrative-by-design and correctly chipped; the paper-chip deep-link into `ExamSelectStep` is new wiring the blueprint already specs (line 76); the readiness-prediction shown in the product section uses derived/placeholder data (real `readiness_snapshots` not yet built) — fine for an *illustrative* frame. Leftover `career_pass`/`all_access` keys in `constants.ts` (line 99, `TUTOR_FAIR_USE.all_access`) are internal only and don't surface in this page's copy — LOW cleanup, out of scope here.

---

---

# 5. Prioritized fix order for Sonnet

Work top-down. Phase 0 is the highest leverage-per-minute in the document; later phases are deeper. "Quick" = minutes to ~1h; "Deep" = a focused session each.

## Phase 0 — Quick, high-leverage, do first (each fixes a cluster or protects the brand)

1. **Fix the colour-token scramble (root cause of ~12 findings).** *Quick to change the maps; needs a call-site sweep.* In `stat.tsx`, `badge.tsx`, `button.tsx`: make `live` = indigo (`text-accent`/accent-soft), `success` = emerald, `amber`/`partial` = real amber (`text-warning`); change `Stat`'s default tone off `amber`. Then grep every `tone="amber"` / `tone="live"` call site (≈18) and re-pick the semantically correct tone. Refs: `designsystem-3`, `landing-4/5`, `progress-8/9`, `exam-6/9/20`, `account-9`, `tutor-misc-9`.
2. **Fix the `/onboarding/plan` crash** (`funnel-1`): swap `byId('all_access')` → `byId('paper_pass')`, or redirect the legacy route to `/onboarding`. Also fixes `funnel-7`.
3. **Honesty-moat string fixes** (fast edits, high stakes): `3,500+` → `2,927` + add "0 wrong keys" (`landing-1`); remove "unlock"/"unlocked" (`account-1/5`); drop "best in the trade" (`account-2`); fix the founder "1st-class chief built it / passed every paper" attribution → "reviewed by a 1st-class chief" (`landing-2`); fix the `$$600+` double-dollar typo (`account-4`); reword root metadata (`designsystem-15`).
4. **Add `role="alert"` to the shared `Input` error** (`designsystem-5`) — one line, also clears `funnel-3`, `firstlogin-8`.
5. **Uncheck the consent box + actually persist consent** (`funnel-2`).
6. **Remove the live `DAY STREAK` counter** from the dashboard (`motivation-2`); stop the WeeklyAnchorCard "Quiet week" lie — pass real data or don't render it (`motivation-1`).
7. **Replace the false flashcard "cards will come back" claim** until SRS is wired (`lesson-2`).

## Phase 1 — Mobile primary canvas (high impact)

8. **`OptionButton`: `min-h-[54px]` + 16px text** — one component fixes `lesson-5`, `exam-10`, `review-4`, `funnel-5`.
9. **Bottom-anchored primary CTA**: un-hide the first-login CTA from behind the bottom nav (`firstlogin-1`); add the fixed mobile primary in the lesson (`lesson-3`), exam (`exam-16`/navigator), progress drill (`progress-14`); reposition the MotivatorCard above the nav / top-right on desktop (`motivation-5`).
10. **Tap-target & body-text sweep (<44px / <16px):** nav tiles & icons (`nav-17`), More rows (`nav-18`), chips (`designsystem-1`), map/grid cells + BottomSheet (`nav-2`, `progress-4/15`), dismiss buttons (`motivation-11`), syllabus links/text (`tutor-misc-1/6`), code-lookup search (`exam-11`), promo input (`account-3`), funnel feedback 11px (`funnel-4`), lesson intros 11px (`lesson-11`), mode switcher & confidence segments (`lesson-6/7`).

## Phase 2 — Runtime states & motion

11. **Skeletons, not spinners:** add content-shaped `loading.tsx` per route and demote `LoadingState` to inline use (`designsystem-6`, `firstlogin-5`, `lesson-8`, `progress-10`, `exam-14`, `review-3`, `tutor-misc-5`).
12. **Reduced-motion gating:** `ReturnGreeting` (`motivation-3`), `WeeklyAnchorCard` exit (`motivation-22`, `firstlogin-12`), MAP tile hover (`nav-21`), MotivatorCard (`motivation-18`).
13. **Kill dead-ends / missing states:** first-login no-path fallback (`firstlogin-2`), review/practice terminal CTAs + skeletons (`review-3`), dashboard fresh-learner callout pointing at nothing (`progress-16`), 404 sends authed users to marketing home (`tutor-misc-7`).

## Phase 3 — Exam consolidation (deep)

14. **Unify the two exam runners onto the spec'd design** and make `/learn/mock` use it: single-question canvas + navigator + flag-and-return + blank-confirm + CodeLookup + `H:MM:SS` clock + calm→amber timer (no red) + persisted start time + analytics + forward result CTAs (`exam-1/2/3/4/5/7/8/16/17/19/21`, plus `exam-12/13/15/18/22/23/24`). This is the single biggest deep effort and removes a whole class of CRITICALs.

## Phase 4 — Progress & navigation fidelity (deep)

15. **One readiness number everywhere** (`progress-1`); ExamMap green-mark == grid cells (`progress-2`); consistent `confirm` band (`progress-6`); real Readiness Ring with summit tick (`progress-3`); ExamMap mobile BottomSheet + desktop "Marks at risk" panel (`progress-4/13`); consistent drill destinations (`progress-18`).
16. **Navigation to spec:** `lg` breakpoint swap (`nav-1`), contextual mobile top bar + back affordance (`nav-5`), breadcrumb truncation/compact (`nav-3`), tappable locked nodes (`nav-2`), summit lights + progress rail (`nav-9/10`), Map/Climb toggle (`nav-11`), More-sheet items + Course map route + Settings/Sign-out (`nav-4/7/8`), wordmark → /learn (`nav-6`).

## Phase 5 — Motivation, lesson & vocabulary

17. ReturnGreeting single mount on `/learn` only (`motivation-4`); lesson DONE forward pull + readiness delta (`lesson-4`); wrong-answer Chief link → tutor (`lesson-1`); struggle escalation reachable (`lesson-12`); wire flashcard SRS (`lesson-2`); retired-vocab sweep — "section"/"topic" → "unit"/"objective" (`motivation-7`, `progress-7`); consolidate the two markdown renderers (`lesson-22`) and the two `EmptyState` components (`tutor-misc-8`).

## Phase 6 — Landing rewrite (§4, Priority 2)

18. Apply the section-by-section landing rewrite and the sourced-anchor constants in §6 of §4 (lead with the $1,400–1,500 book and the $8,000–15,000/yr raise; add the Class Pass card; kill "POPULAR" and "∞"; show the gauge on mobile).

## Cleanups (LOW, do as you pass through)

- Delete dead code: `BillingToggle` (`account-8`), orphaned funnel steps `welcome/persona/class-date/path-viz` (`funnel-16`), `StreakIndicator` (`motivation-2/20`).
- Token nits: 10px button/input radius (`designsystem-10`), responsive card padding (`designsystem-11`), `shadow-raised` on dialogs (`designsystem-12`), `font-sans` on UI labels (`designsystem-13`), display type scale (`designsystem-9`/`landing-15`), button hover y:-2 (`designsystem-14`), Toaster theme/position (`designsystem-16`).
- Stale comments referencing Career Pass / `$1,188` annual / `$1,200` class pass in `constants.ts` and `pricing.ts` (`account-6`); add Terms/Privacy footer links (`landing-17`); link the orphaned `/founder` route (`landing-10`).

---

## Appendix — review method & coverage

- **Method:** source-exhaustive review of every route, component, and state across all nine experience areas, judged against the governing spec section for each, on both the 375px and 1280px canvases. Runtime browser-walking was **not** performed (no live env in this pass); findings marked `confidence: low` (e.g. `exam-24` KaTeX-in-questions) should be confirmed on a real device. A founder pass on a physical phone is recommended after Phase 1.
- **Baseline:** `tsc --noEmit` clean; `vitest run` = 462 passed / 1 skipped. Re-run both after each phase; they are the regression net.
- **Counts by area:** landing 19 · funnel 20 · first-login/auth 13 · navigation 22 · lesson 22 · motivation 22 · progress 19 · review/SRS 4 · exam 24 · account/checkout 9 · tutor/misc 10 · design-system 16.
