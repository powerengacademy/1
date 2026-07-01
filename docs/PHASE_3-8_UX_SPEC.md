<!-- Auto-generated read-only UX & learning-architecture audit (Power Eng Academy). Generated 2026-06-23. Static-code analysis only; no product/app code was modified to produce this document. -->

# Power Eng Academy — Definitive UX & Learning-Architecture Audit

## Executive Summary

Power Eng Academy is, at its engine level, a genuinely well-built product: the diagnostic actually varies the learner's readiness, strong/weak topics, and pacing; the mastery bands, SRS scheduling, and exam-weighting assembly are researched and correct; the design system has a coherent shared motion language and a serious accessibility baseline (roving-tabindex radiogroups, skip links, reduced-motion gating, labeled inputs). The honesty engine is largely holding — inflated counts and the retired `$850` claim are deliberately absent. The problems are not foundational; they are integrity gaps between strong parts that were built by different hands and never reconciled.

The single most damaging theme is **incoherence across surfaces about the two things that matter most: how ready the learner is, and what the product even is.** Four different surfaces (`/onboarding/plan`, `/academy`, `/dashboard`, `/learn`) express "how ready am I" as four different numbers against three different thresholds (65% SOPEEC pass, 80% mastery, mocks-gated readiness, raw class mastery). The same syllabus tier is labeled six-to-seven ways ("Paper," "Curriculum," "section," "objective," "unit," "topic," "Mastery"). And the instructor is sold as a "personal instructor" / first-person human on marketing and onboarding, but is an AI ("the Chief") in the product. A founder must pick one readiness definition, one vocabulary, and one honest instructor identity, then enforce each in shared code — these are the highest-leverage fixes because they touch trust on every screen.

The second theme is **conversion-funnel breakage on the surfaces that earn money.** Mobile "Start free" sends visitors to a bare signup form, bypassing the entire anonymous-first diagnostic the product is built around. The reveal paywall — the conversion peak — is trapped inside a 384px `max-w-sm` auth shell, so its three-column pricing comparison can never render. And the highest-stakes buttons (Stripe checkout, exam submit, funnel account creation) show no spinner when working — they merely dim — inviting double-clicks and abandonment at the exact moment money or progress is on the line.

The third theme is an **unbounded cost and entitlement hole in the AI tutor.** The per-tier daily message cap is defined in constants but enforced nowhere, the tutor route does no tier check at all, and — revealingly — the codebase *does* gate the far cheaper mock exams behind `UpgradeWall`. So the product paywalls static content while leaving the only per-message-cost surface (live Anthropic calls) wide open and uncapped. This is both a spec violation and a real abuse/spend risk.

A fourth theme is **silent data loss and write-path inconsistency.** Lesson and practice answers are persisted fire-and-forget with results discarded; on an expired session a learner can complete a whole lesson whose progress is dropped with zero feedback. The practice `/exam` simulator, uniquely, never seeds SRS or mastery on a miss, while the mock and chapter routes do. These are one architectural fix (reconcile write results; seed SRS/mastery on every graded path), not three.

Finally, several **pedagogical and polish gaps** recur: wrong-answer feedback never explains why each distractor is wrong (the highest-value remediation move); headed lessons have no word cap, so the "never wall-of-text" bar can break; KaTeX display math has no overflow handling and will push horizontal scroll on phones (on both the in-app and the un-audited public lesson route); and route loading states are spinners that discard layout rather than skeletons that preserve it.

The highest-leverage fixes for a founder, in order: (1) unify readiness into one number from one source across all four surfaces; (2) unify hierarchy vocabulary and instructor identity in shared `labels.ts` / copy; (3) fix the two funnel breaks (mobile CTA destination, `max-w-sm` paywall trap); (4) enforce the tutor cap and gate the tutor like the mock; (5) make `Button loading` render a spinner — one component change that fixes payment, exam-submit, and signup feedback at once. Three of these five are coherence fixes that cost little code and buy disproportionate trust.

## Critical-Issues Triage

| Surface | Location (file) | Issue (one line) | Fix (one line) |
|---|---|---|---|
| Marketing funnel | `src/components/shell/mobile-nav.tsx:65` vs `marketing-header.tsx:48` | Mobile "Start free" → `/signup` bypasses the entire anonymous-first diagnostic funnel | Change `mobile-nav.tsx:65` href to `/onboarding` to match desktop |
| Onboarding paywall | `src/app/(auth)/layout.tsx:14`; `reveal-step.tsx:255`; `onboarding/plan/page.tsx:79` | Reveal/plan inherit `max-w-sm` (384px); `lg:grid-cols-3` pricing grid can never render | Add `(auth)/onboarding/layout.tsx` with a wider container so the paywall escapes `max-w-sm` |
| Auth | `reveal-step.tsx:222` vs `onboarding/actions.ts:289-303` | Only length-8 enforced via disabled button; password errors have nowhere to render | Add persistent password hint + a dedicated `passwordError` field error prop |
| Auth | `auth/actions.ts:94` → `onboarding/page.tsx:24-47` → `onboarding/actions.ts:328-349` | Legacy email-verify users re-walk anonymous funnel and hit a dead-end second account-create | Detect authenticated-not-onboarded users and skip the account gate; or deprecate legacy `/signup` |
| Adaptive Tutor | `src/contracts/constants.ts:80-86` + `src/app/api/tutor/route.ts:25-111` | Per-tier daily message cap defined but never enforced — unlimited free Anthropic spend | Count today's messages per tier in `route.ts`, return a terminal 429 SSE frame when exceeded |
| Adaptive Tutor | `src/modules/tutor/components/tutor-chat.tsx` (no quota UI); `constants.ts:81` | No cap counter/quota UI; limit (once enforced) surfaces only as a dead-end retry loop | Return remaining quota in the `done` event; show counter + non-retryable upgrade prompt at limit |

## What to build first (P0 / P1 / P2)

**P0 — Conversion, cost, and data-integrity blockers (Phase 3).**
- Fix the mobile "Start free" destination (`mobile-nav.tsx:65`) — one-line, restores the funnel.
- Escape the `max-w-sm` trap for the reveal/plan paywall — add `(auth)/onboarding/layout.tsx`.
- Enforce the tutor daily cap and add quota UI; gate the tutor consistently with the mock (`UpgradeWall`/tier check) — closes the unbounded-spend hole.
- Make `Button loading` render a spinner (`button.tsx`) — one change fixes payment/exam-submit/signup acknowledgement.
- Fix silent session-expiry data loss: capture `recordPracticeAnswer` results, surface a re-auth callout, persist in-progress phase to `sessionStorage`.
- Resolve the legacy email-verify ↔ anonymous-funnel collision (deprecate legacy `/signup` or skip the account gate for authenticated users).

**P1 — Cross-surface coherence and trust (Phases 4-5).**
- Unify "readiness/exam-ready" into one number from `computeReadiness` across `/onboarding/plan`, `/academy`, `/dashboard`, `/learn` (C3 / Surface 8 HIGH).
- Unify hierarchy vocabulary in a shared `labels.ts` (marketing + app) — pick "Objective" (C2 / Surface 3 HIGH).
- Fix instructor identity to honest "AI instructor" across marketing hero, pricing, and onboarding voice (C4 / Surface 1 HIGH); drop "definitive" superlative.
- Surface subscription tier + renewal date in-app (Surface 8 HIGH); add the missing `(auth)` skip link (A2).
- Replace `Button`-only feedback with spinner everywhere; replace spinner route fallbacks with skeletons (Surface 11 HIGH).
- Add distractor-level wrong-answer rationale; cap headed-lesson beat length; fix KaTeX overflow on both lesson routes (Surface 4 HIGH, C5).
- Fix `/exam` timer tone (never goes red) and add a question navigator + flag-for-review to mock/chapter exams; make results link to drill weak topics (Surface 6 HIGH).
- Seed SRS + mastery on the `/exam` grade path to match mock/chapter routes (C7).

**P2 — Polish, accessibility, and motion coherence (Phases 6-8).**
- Darken `--ink-3` to lift all muted-caption contrast above 4.5:1; fix Badge colored-text contrast; set Toaster `theme="light"`; add component focus rings to marketing header/footer links; add `role="alert"` to inline Input errors (Surface 9).
- Align gauge/ring spring to `gaugeSpring` (260/24); fix onboarding `[0.2,0.6,0.2,1]` ease; add Dialog/Sheet exit + side-slide; wire the unused `optionSelect` variant (Surface 10).
- Show the mastery gate (threshold ticks at 65/80, band badges, attempt-count) on `/practice`; add ambient "reviews due today" count to nav/practice/dashboard; add a session boundary + completion summary to the endless practice drill (Surface 5).
- Add a true last-position cursor for "continue where you left off"; add the Paper tier + tappable chapter to lesson breadcrumbs; group the practice picker by paper in syllabus order (Surface 3).
- Audit the three uncovered routes (public lesson preview, `/academy`, `/learn/mock` index), the `ReportProblem` flow, and confirm the timezone off-by-one and `setInterval` drift (Addendum A1-A3, B9-B10).
- Build/confirm scope on the five absent brief-mandated surfaces (B2B/team, admin, notes/flashcards, referral, lifecycle email) — decide in or out explicitly (A4).

## Table of Contents

1. Surface 1 — The Marketing Site
2. Surface 2 — Auth Flow
3. Surface 3 — Course / Content Organization
4. Surface 4 — The Lesson Experience
5. Surface 5 — Practice and Mastery
6. Surface 6 — Exam Experience
7. Surface 7 — Adaptive Tutor
8. Surface 8 — Account + Dashboard
9. Surface 9 — Accessibility
10. Surface 10 — Animation and Motion Inventory
11. Surface 11 — Performance Perception
12. Completeness & Cross-Cutting Addendum
13. Appendix — Course Organization Redesign Spec
14. Appendix — Animation Redesign Spec

---

> **Methodology & scope.** This is a rigorous **read-only static-code audit** of the repository at C:/Users/nidal/my-ai-project. No files were modified. A live browser walk was not performed (no browser-automation tool is available in this environment, and the app requires Supabase/Stripe/Anthropic credentials plus authentication to render). Therefore: layout/responsiveness, animation feel, and FOUC findings are derived from Tailwind classes, the Framer Motion config, and component source, and any item that can only be confirmed at runtime is tagged **(runtime-verify)** with the code-level evidence that predicts it. Every other finding is locatable to a file and line. Findings were produced by parallel per-surface audit agents over a shared design-token/motion ground truth, then checked by a completeness critic.

---

# Surface-by-Surface Findings

---

I have all the evidence I need. Producing the audit.

## SURFACE 1: THE MARKETING SITE

### Checklist answers (in order)

**1.1 HERO / FIRST IMPRESSION**
- H1 (`page.tsx:96-99`): "The definitive path to **your ticket.**"
- Sub (`:100-104`): "An academy run the way a master chief engineer would run it — rigorous, SOPEEC-aligned instruction from a personal instructor that adapts to you, from your first 5th-class certificate to chief engineer. Study with intent. Keep your access until you pass."
- CTAs (`:106-111`): primary `Begin your training` → `/onboarding`; ghost `Explore the curriculum` → `/courses`; reassurance "Free to begin · no card required" (`:113`).
- Visual (`:117`): `<HeroGauge value={95} />` — the analog mastery dial, labelled "Illustrative sample" / "Sample figure, not a published stat."
- Verdict: It does NOT communicate the product in <5s to a power engineer. "The definitive path to your ticket" is an abstract slogan — it never says *what the thing is* (you only learn "academy / instruction / SOPEEC" by reading the 40-word sub). It leads with a self-superlative ("definitive") rather than transformation. The hero visual IS connected to their world (an instrument dial = plant-floor literacy), which is the strongest element — but it is a synthetic "95% illustrative" gauge that, per the recon `UX_AUDIT_FINDINGS`, reads as an ungrounded number. The CTA "Begin your training" is generic; it doesn't preview the 2-minute diagnostic. Should change: lead with the concrete mechanism + transformation, e.g. H1 "Learn power engineering the way a chief engineer teaches it — and pass your SOPEEC ticket." Sub: name the product in the first 6 words ("An AI instructor that teaches one question at a time, on real exam weightings, until you pass"). CTA: "Take the 2-minute diagnostic — free." Keep the gauge but anchor it to a real readiness read in the funnel rather than a static 95%.

**1.2 COMPETITOR CONTRAST**
- The "others give textbook + practice exams; we actually teach" message IS present, twice: home "The honest math" (`page.tsx:146-167`, "...for practice exams and a textbook... with no teaching") and pricing §3 (`pricing/page.tsx:113-154`) plus the mechanism section (`:80-89`, "Not a question bank you grind alone").
- The dollar comparison is visible near the pricing CTA: pricing hero (`:57-61`), §3 anchor cards `$X` vs `$Y` (`:122-149`), and the `$149/month buys you` list (`:199-227`) citing "$600+ for a single PanGlobal paper textbook + practice exam", "$165 for a failed re-attempt in Alberta", "$1,200+ for a single accredited classroom course".
- The **`$850` incumbent figure from CLAUDE.md §2 is deliberately absent** — and that is correct. `seo.test.ts:137-141` asserts the FAQ "must not carry the inaccurate $850 exam-paper claim," and the code anchors against `INCUMBENT_PRICE_PER_PAPER_CAD` (~$600) instead. The brand-brief `$850/paper` claim was retired as unsubstantiated; do NOT re-add it. The contrast is well-placed on `/pricing`; the only gap is that the **home hero** has no competitor framing above the fold — it lives 1 section down in "The honest math."

**1.3 SOCIAL PROOF**
- Exists: founder-led prestige block (`page.tsx:197-213`, "Founded and taught by a certified power engineer"); the honesty-engine "Outcomes over hype" stats (`:171-193`) showing `—` verified pass rate / `65%` pass mark / `∞` access; "Built in public" page (`founder/page.tsx`) with two `Coming soon` placeholder log entries (`:24-35`).
- Missing: zero testimonials with name+class+exam (none anywhere); no "uncle endorsement"; no audit numbers ("2,927 questions", "0 wrong answer keys" — and per recon these counts are intentionally NOT claimed, the pricing page explicitly says "coverage shown as objectives, not inflated counts," `pricing/page.tsx:104-106`). There are no employer logos, no student count, no founder name/photo (the founder is anonymous — "a working engineer," never named).
- Where each should appear when earned: a testimonial RevealGroup between "Outcomes over hype" and "Founder-led" on home (`page.tsx:~195`); the founder's real name + credential + photo in the founder hero (`founder/page.tsx:45-57`) and the home founder block (`page.tsx:201-208`) — anonymity is itself a trust gap for a "learn from a master" pitch; the verified pass-rate `—` Stat (`page.tsx:182`) is the honest placeholder and should stay until real data exists.

**1.4 COPY AUDIT** (case-insensitive grep of all marketing pages + modules). Findings per hit:

| file:line | current text | recommendation |
|---|---|---|
| `page.tsx:31` (metadata desc) | "**The definitive path** to your power-engineering ticket… from a **master instructor**" | Drop "definitive" (unprovable superlative). "The guided path to your power-engineering ticket — SOPEEC-aligned instruction that adapts to you." |
| `page.tsx:97` (**H1**) | "**The definitive path** to your ticket." | **FLAG (as instructed).** Replace; "definitive" is exactly the inflated, unverifiable claim CLAUDE.md §13 forbids. e.g. "The guided way to earn your ticket." |
| `page.tsx:102` (hero sub) | "instruction from a **personal instructor** that adapts to you" | "personal instructor" risks implying a human 1:1 tutor. Per recon the product is an AI instructor. Use "an AI instructor" or "a master-built instructor" for honesty. |
| `page.tsx:222` | "A clear path from your **first** question to chief engineer" | "first" = ordinal, fine. No change. |
| `pricing/page.tsx:73` (comment) | "the unique mechanism: a **personal instructor**" | Comment only (not shipped), but mirrors the live ambiguity; align with "AI instructor" once copy is fixed. |
| `pricing/page.tsx:224` | "First lesson free." | ordinal, fine. No change. |
| `courses/page.tsx:44`, `founder/page.tsx:28,64`, `blog/page.tsx:45` | "first 5th-class," "first build-in-public update," "first posts," "first articles" | all ordinal/benign. No change. |
| `seo.ts` LANDING_FAQ / `actions.ts` / `blog.ts` | "only", "first" hits | all are code comments or benign prose ("newest first", "only access their own data"). No change. |
| `$850` | **no hits in any shipped marketing file** | Correct — retired by design (`seo.test.ts:139-141`). Do not re-introduce. |
- Terms with ZERO hits anywhere (good — honesty engine holding): `human instructor`, `AI tutor`, `leading`, `world-class`, `perfect`, `guaranteed`, `unmatched`, `superior`, `best`. The only two violations are **"definitive" (×2)** and the ambiguous **"personal instructor."**

**1.5 FUNNEL FLOW** (anonymous visitor walk)
- Entry: `/onboarding` is PUBLIC and anonymous-first (`onboarding/page.tsx:24-30`; `onboarding-flow.tsx:22-32`) — confirmed anonymous-first, no account required to walk the whole arc. Good.
- **Welcome** (`welcome-step.tsx`): captures first name, client-state only (`onboarding-flow.tsx:70-73`). Friction: none material.
- **Persona** (`persona-step.tsx`): 3 radio cards, client-state only (`:75-78`). The persona only tailors copy; "the engine math stays identical" (`persona-step.tsx:13`) — honest.
- **Class + date** (`class-date-step.tsx`): class radios + optional date with an honest `validateTargetDate` preview (`:52-55`, `:135-153`) that proposes a realistic date if the target is too soon. Strong, honest UX.
- **Calibrate / diagnostic** (`calibrate-step.tsx` + `diagnostic.ts`): **The diagnostic IS REAL and DOES vary the pathway.** 6 fixed questions across 4 topics (`diagnostic.ts:26-100`) → `scoreDiagnostic` → per-topic baseline → `buildRevealFromAnswers` (`reveal-client.ts:71-113`) computes readiness (avg of topic scores, `:79`), strong/weak topics (`:80-88`), and feeds real readiness into `computePacing` (`:91-95`). So readiness %, strong/weak lists, and the pace estimate all genuinely vary by answers. **Caveat (partly cosmetic):** the *milestone path* is always `genericMilestones()` — identical 9 nodes regardless of answers (`reveal-client.ts:38-50, 107`), and the analyzing beat hardcodes a `74` gauge sweep unrelated to the learner's score (`analyzing-step.tsx:35,45,64`). So the PathViz "route" is generic; only the numbers are real.
- **Analyzing** (`analyzing-step.tsx`): 2.2s scripted beat; under reduced-motion it calls `onDone()` immediately (`:27-30`). Honest length.
- **Reveal** (`reveal-step.tsx`): readiness gauge + strong/weak + drawing path + pace choice, THEN the email/password account gate (`:160-234`), THEN paywall (`:236-267`). The account ask is at peak investment, after the value reveal — correct placement, not too early. No email-confirmation wall ("No email to confirm," `:175-177`).
- **"Pick your pace" state**: WORKS and saves. `PaceCard.onSelect` calls both `setPace(p.pace)` (local, drives the live `Callout` estimate, `:148-157`) and `onPickPace(p.pace)` (`:141-145`) → parent `handlePickPace` sets `pace` (`onboarding-flow.tsx:110-112`) → passed into `createAccountFromFunnel` form (`:132`). Traced and confirmed persisted.
- **Funnel inconsistency (real friction):** there are TWO different "Start free" destinations. Desktop `MarketingHeader` "Start free" → `/onboarding` (`marketing-header.tsx:48`); mobile `MobileNav` "Start free" → `/signup` (`mobile-nav.tsx:65`). A mobile visitor is dropped into a bare email/password form (the `(auth)` `max-w-sm` `SignupForm`), skipping the entire diagnostic/reveal funnel — the opposite of the anonymous-first design. This is the single worst funnel break.

**1.6 RESPONSIVENESS** (derived from Tailwind classes at 375/390/768/1024/1280/1440)
- **The funnel renders inside `max-w-sm` (384px) with NO override** — `(auth)/layout.tsx:14` wraps all children in `<div className="w-full max-w-sm">`; there is no `onboarding/layout.tsx`. So the reveal step's `lg:grid-cols-3` plan grid (`reveal-step.tsx:255`) and the legacy `/onboarding/plan` `lg:grid-cols-3` (`plan/page.tsx:79`) can never exceed ~384px wide at any breakpoint — the 3-column `lg:` variants are dead, and three PlanCards stack in a 384px column even at 1440px. **(runtime-verify)** but the constraint is unambiguous in code.
- Home hero grid `lg:grid-cols-[1.1fr_0.9fr]` (`page.tsx:92`): collapses correctly below 1024; fine at all widths.
- Pricing anchor stat: `font-mono text-5xl ... sm:text-big-stat` (`pricing/page.tsx:128,143`) = 48px→64px; `break-words`/`min-w-0` present, low overflow risk. OK.
- Class-pass grid `grid-cols-2 ... sm:grid-cols-5` (`pricing/page.tsx:251`): at 375/390 two columns of `font-mono text-xl` prices — tight but `min-w-0` guards it. **(runtime-verify)** narrow but should hold.
- **Sub-14px text used widely**: `text-micro`/`text-label` = 11px (`page.tsx:113,243,268`; `founder/page.tsx:70`; `blog/page.tsx:59`; `courses/[slug]` micro), and `text-xs` = 12px on `courses/page.tsx:84,117` and `courses/[slug]` muted labels. These are below the 14px body-readability floor for captions/labels. Acceptable for eyebrows by design-system convention, but the course-card class label (`courses/page.tsx:84`, `text-xs`) and disclaimer (`:117`) are borderline.
- **Tap targets**: persona/class option buttons are large (`px-5 py-4`/`py-3.5`) — pass 44px. Footer links (`footer.tsx:9-22`) are inline text links with no padding — under 44px touch height on mobile **(runtime-verify; class evidence: bare `<Link>` in a `flex flex-wrap gap-x-6 gap-y-2` with no min-height)**. Mobile hamburger is `h-11 w-11` = 44px (`mobile-nav.tsx:34`) — pass.
- **Mobile menu overlap risk**: `MobileNav` panel is positioned `top-16` (`mobile-nav.tsx:42`) to match the `h-16` MarketingHeader — consistent. OK.
- **PathViz** SVG is `width=320` (`path-viz.tsx:36`) with absolutely-positioned milestone labels at `x + 18/22` plus a ~13px label that can run past the 320 viewBox; `overflow-visible` is set (`:51,57`) so long milestone titles ("Second timed mock — prove it") may visually clip/overlap the right edge inside the 384px column. **(runtime-verify; evidence: fixed 320 viewBox + `overflow-visible` + right-anchored text at `:111-120`)**.
- No `whitespace-nowrap` or fixed pixel widths causing horizontal overflow found on the marketing pages themselves.

---

### Findings

**[CRITICAL]**
- **Location:** Mobile marketing funnel — `src/components/shell/mobile-nav.tsx:65` vs `src/components/shell/marketing-header.tsx:48`
- **What is wrong:** The two "Start free" CTAs point to different destinations. Desktop: `<Link href="/onboarding">Start free</Link>` (`marketing-header.tsx:48`). Mobile: `<Link href="/signup" onClick={() => setOpen(false)}>Start free</Link>` (`mobile-nav.tsx:65`). Mobile visitors bypass the entire anonymous-first diagnostic/reveal funnel and land on a bare email/password form, destroying the conversion arc the whole onboarding module is built around (`onboarding-flow.tsx:22-32`).
- **Correct fix:** Change `mobile-nav.tsx:65` `href="/signup"` to `href="/onboarding"` to match desktop. (And the "Log in" target is fine.)

**[CRITICAL]**
- **Location:** Onboarding reveal + legacy plan — `src/app/(auth)/layout.tsx:14`, `src/modules/onboarding/components/steps/reveal-step.tsx:255`, `src/app/(auth)/onboarding/plan/page.tsx:79`
- **What is wrong:** The funnel has no `onboarding/layout.tsx`, so it inherits `(auth)`'s `<div className="w-full max-w-sm">` (`layout.tsx:14`, 384px). The reveal's paywall plan grid `className="grid items-stretch gap-4 lg:grid-cols-3"` (`reveal-step.tsx:255`) and the legacy `plan/page.tsx:79` identical grid can NEVER reach their 3-column layout — three PlanCards are crushed into a single 384px column at every breakpoint up to 1440px, making the pricing comparison (the conversion peak) cramped and the `lg:` variants dead code.
- **Correct fix:** Add `src/app/(auth)/onboarding/layout.tsx` that wraps children in a wider container (e.g. `mx-auto w-full max-w-content px-5` for the reveal, or `max-w-2xl` for the funnel steps and full width for the plan grid), OR give the reveal/paywall its own wider wrapper that escapes the `max-w-sm`. Do not let the paywall inherit the 384px auth shell.

**[HIGH]**
- **Location:** Home hero H1 + metadata — `src/app/(marketing)/page.tsx:97` and `:31`
- **What is wrong:** `"The definitive path to your ticket."` (`:97`) and metadata `"The definitive path to your power-engineering ticket…"` (`:31`) use the unverifiable superlative "definitive," which CLAUDE.md §13 ("no inflated claims") and the product's own honesty engine forbid. It is also abstract: a power engineer cannot tell what the product *is* in <5s.
- **Correct fix:** Replace the H1 with a concrete, transformation-led line naming the mechanism, e.g. `"Learn it like a chief engineer teaches it — and pass your ticket."` with the accent span on "pass your ticket." Update `:31` metadata to drop "definitive" (e.g. "The guided, SOPEEC-aligned path to your power-engineering ticket"). Apply consistently to `openGraph` (`:35-36`).

**[HIGH]**
- **Location:** Hero sub copy — `src/app/(marketing)/page.tsx:102` (also `pricing/page.tsx:78,81` mechanism)
- **What is wrong:** "instruction from a **personal instructor** that adapts to you" implies a human 1:1 tutor. The product is an AI instructor (recon §4; `seo.ts:144-148` "available 24/7"). Calling it a "personal instructor" without "AI" is misleading and undercuts the differentiator (24/7 AI vs a human you book).
- **Correct fix:** Change to "from an AI instructor, built on a master engineer's method, that adapts to you" (or "a master-built AI instructor"). Mirror on `pricing/page.tsx:77` H2 "A master instructor that adapts to you" → "A master-built AI instructor that adapts to you."

**[HIGH]**
- **Location:** Social proof — `src/app/(marketing)/page.tsx` (no testimonial section), `src/app/(marketing)/founder/page.tsx:45-57`
- **What is wrong:** There is zero peer/social proof anywhere (no testimonials, no student count, no employer logos) and the founder is fully anonymous — "a working, certified power engineer" with no name, credential, or face (`founder/page.tsx:49-53`; home `page.tsx:201-208`). For a "learn from a master" positioning, anonymity is a credibility hole, and the only "proof" is two `Coming soon` placeholders (`founder/page.tsx:24-35`).
- **Correct fix:** Add the founder's real name + certification number/class + photo to the founder hero (`founder/page.tsx:45-57`) and the home founder block (`page.tsx:201-208`) — this is honest, earnable proof available today. Reserve a testimonial `RevealGroup` slot on home after "Outcomes over hype" (`page.tsx:~195`) to populate when the first verified student quotes (name + class + pass) exist. Keep the `—` verified-pass-rate Stat (`page.tsx:182`) until real data lands.

**[MED]**
- **Location:** Pathway milestone visual — `src/modules/onboarding/reveal-client.ts:38-50,107`; `src/modules/onboarding/components/steps/analyzing-step.tsx:35,45,64`
- **What is wrong:** The diagnostic varies readiness/strong/weak/pace honestly, but the PathViz route is always the same generic 9-node `genericMilestones()` regardless of answers (`reveal-client.ts:107`), and the "analyzing" gauge hardcodes a `74` sweep (`analyzing-step.tsx:35`) unrelated to the learner's actual readiness. The "your path drew itself from your diagnostic" promise (`reveal-step.tsx:18-24`) is therefore partly cosmetic for the visual route.
- **Correct fix:** Either (a) reorder/annotate `genericMilestones()` so weak topics from `data.weak` surface as the first chapters (pass `data.weak` into `genericMilestones`), making the route visibly personalized; and (b) set the analyzing gauge to the computed `data.readiness` instead of the literal `74` (`analyzing-step.tsx:35,45,64`) so the sweep lands on the learner's real number.

**[MED]**
- **Location:** Home above-the-fold competitor framing — `src/app/(marketing)/page.tsx:88-118`
- **What is wrong:** The strongest differentiator ("they sell a textbook + practice exams with no teaching; we teach") and the price anchor live one full section below the hero ("The honest math," `:146-167`). A bouncing visitor never sees the contrast above the fold.
- **Correct fix:** Add a one-line contrast eyebrow/sub into the hero block (`page.tsx:100-104`), e.g. "Not a question bank or a textbook — an instructor that actually teaches, for less than one paper elsewhere." Keep the full anchor section below.

**[MED]**
- **Location:** Footer tap targets — `src/components/shell/footer.tsx:9-22`
- **What is wrong:** Footer links are bare inline `<Link className="hover:text-text">` inside `flex flex-wrap gap-x-6 gap-y-2 text-label` (11px) with no padding/min-height — touch targets fall well under 44px on mobile, and 11px link text is small for a tap zone. **(runtime-verify; evidence: no `py`/`min-h` on the links, `text-label` = 11px.)**
- **Correct fix:** Give footer links `py-2 inline-flex min-h-11 items-center` and bump to `text-body-sm` (14px) for the link row to meet WCAG 2.5.5 / Fitts's Law.

Severity tally: 2 critical / 3 high / 3 med

---

I now have everything needed. The persistence layer confirms the session-expiry behavior: on a dead session, `getCachedUser()` returns null and `recordPracticeAnswer` silently returns `{ ok: false }` with no error surfaced to the learner, and the lesson runner ignores the return value entirely (`void recordPracticeAnswer(...)`). Let me produce the audit.

## SURFACE 2: AUTH FLOW

Note on scope: the onboarding sub-questions (2.3, 2.4) must be answered against the **shipped** flow. The brief's listed files `class-step-form.tsx`, `diagnostic-step-form.tsx`, `onboarding/class`, `onboarding/diagnostic` are **legacy/dead**: `onboarding/class/page.tsx:9` and `onboarding/diagnostic/page.tsx:8` both just `redirect('/onboarding')`, and the live `/onboarding` route renders `OnboardingFlow` (`src/app/(auth)/onboarding/page.tsx:37`), an anonymous-first client funnel. I audit the live path and flag the dead code.

### Checklist answers

**2.1 — Sign-in error specificity + mobile keyboard.**
Errors are **specific but raw**: the password action surfaces Supabase's verbatim string — `if (error) return { ok: false, error: error.message };` (`actions.ts:69`) — so the user sees Supabase copy like "Invalid login credentials," not a brand-voiced message. The magic-link callback failure is generic-but-fine ("We could not complete that sign-in link," `login-form.tsx:39`). Mobile keyboard: **partially handled**. `type="email"` + `autoComplete="email"` (`login-form.tsx:74-77`) gives an email keyboard; `type="password"` + `autoComplete="current-password"` (`login-form.tsx:82-83`) is correct. But there is **no `inputMode` and no `enterKeyHint`** anywhere in the auth forms (grep: `enterKeyHint`/`inputMode` appear only in `tutor-chat.tsx`), so the on-screen Enter key shows a generic "return," not "Go"/"Done."

**2.2 — Sign-up labels + password requirements before submit.**
Labels are **visible and real** (not placeholder-only): the `Input` component renders a `<label htmlFor>` above the field (`input.tsx:28-35`), used as `<Input label="Full name" .../>` etc. (`signup-form.tsx:41-55`). Password requirements **are** shown before submission on the legacy `/signup` form via `hint="At least 8 characters"` (`signup-form.tsx:53`). On the **live onboarding account gate** the requirement appears only as a placeholder, not a label-level hint — `placeholder="At least 8 characters"` (`reveal-step.tsx:203`) — which disappears on focus/typing.

**2.3 — Email verify: close/reopen, resend, callback trace.**
Two contradictory models coexist. (a) Legacy `/signup` → `signUpWithPassword` uses real email confirmation: `emailRedirectTo: .../auth/callback?next=/onboarding` and, when no session is returned, shows "Check your email to confirm your account, then sign in." (`actions.ts:94,100-104`). The callback `GET` exchanges `code` for a session and redirects, falling back to `/login?error=auth_callback` on failure (`auth/callback/route.ts:40-44`). **If the user closes and reopens:** the email link still works (it carries the code); but there is **no resend button anywhere** — to get a new link they must re-submit signup or use the magic-link form. (b) The **live** onboarding funnel **bypasses verification entirely**: `createAccountFromFunnel` mints a pre-confirmed user via the service-role admin client `auth.admin.createUser({ email_confirm: true })` then signs in (`onboarding/actions.ts:336-339,354-358`). So most real users never hit a verify step at all; the verify/resend gap only bites legacy `/signup` users and is otherwise dead path.

**2.4 — First experience after verification; captures exam/date/pace; tour vs empty dashboard.**
This is a **strong, guided interactive funnel — not an empty dashboard.** The live `/onboarding` runs `OnboardingFlow` (`onboarding-flow.tsx:55`) as a 6-phase animated arc: welcome (name) → persona → class+date → calibrate (diagnostic) → analyzing → reveal. It captures **which exam** (`ClassDateStep`, class radio group, `class-date-step.tsx:88-115`), **when** (target date with an honest-feasibility check, `class-date-step.tsx:127-153`), and **study pace** (intense vs sustainable, `reveal-step.tsx:136-147`). However — for a user who already verified via the legacy `/signup` email link, the callback lands them at `/onboarding` (`actions.ts:94`), where `OnboardingFlow` will **re-ask everything anonymously and then try to create a second account** at the reveal gate, since the funnel state is empty for a freshly-confirmed-but-not-onboarded user who arrived via email (see finding below).

**2.5 — Sign-out: animate or snap; trace.**
**Snaps instantly, by design.** The account menu's `signOut` does `fetch('/api/auth/signout', { method: 'POST' }).finally(() => window.location.assign('/login'))` (`account-menu.tsx:30-32`). `window.location.assign` is a **full document navigation** — no Framer transition, no `pageTransition` variant; the app shell is torn down and `/login` loads fresh. The route handler clears cookies and 303-redirects (`signout/route.ts:21`). There is also an unused server-action `signOut()` (`actions.ts:129-136`) that `redirect`s — also a snap.

**2.6 — Session expiry mid-lesson: does in-progress content save?**
**No. In-progress lesson/practice state is lost and the loss is silent.** All lesson state is React `useState` in `LessonRunner` (`lesson-runner.tsx:252-263`) — there is **zero draft persistence** (no localStorage, no autosave; only per-answer server writes). When the access token expires, middleware refreshes only on a real document navigation (`middleware.ts:90`); a lesson answer is a server action, so no refresh happens. `recordPracticeAnswer` calls `getCachedUser()`, gets `null`, and returns `{ ok: false }` (`persistence.ts:31`), but the runner fires it as `void recordPracticeAnswer(...)` (`lesson-runner.tsx:118`, `572`) and **never inspects the result** — so the answer is dropped with no UI signal. On the *next* full navigation, middleware sees the expired cookie and (only if the refresh token is permanently dead) redirects to `/login?next=...` (`middleware.ts:124-127`); the in-progress lesson position is not preserved beyond the route path.

### Findings

---

**[CRITICAL]**
**Location:** `/onboarding` reveal gate — `src/modules/onboarding/components/steps/reveal-step.tsx:222` (button `disabled`) vs. validation in `src/modules/onboarding/actions.ts:289-303` (`createAccountSchema`).
**What is wrong:** The only password rule enforced client-side is length-8, and it is enforced **solely** via the disabled button, with the requirement shown only as vanishing placeholder text:
`disabled={!email.trim() || password.length < 8 || accountPending}` (`reveal-step.tsx:222`) and `placeholder="At least 8 characters"` (`reveal-step.tsx:203`). There is **no inline error rendering for the password field** — the `Input` has no `error` prop wired (only the email field shows `error={accountError}`, `reveal-step.tsx:194`). So any server-side `createAccountSchema` password rejection (or the Supabase admin-create rejection) has **nowhere to render**: the error string is set on `accountError`, which only the email field displays, producing a mismatched/confusing error or none at all on the password.
**Correct fix:** Show the password requirement as a persistent `hint="At least 8 characters"` on the password `Input` (not a placeholder), and pass a dedicated `passwordError` state to that field's `error` prop. Distinguish field-level errors from the form-level `accountError` so a password-policy rejection lands on the password input.

---

**[CRITICAL]**
**Location:** Legacy email-verify path → live funnel collision. `src/modules/auth/actions.ts:94` (`emailRedirectTo: '.../auth/callback?next=/onboarding'`) → `src/app/(auth)/onboarding/page.tsx:24-47` → `src/modules/onboarding/actions.ts:328-349`.
**What is wrong:** A user who signs up at `/signup` (real email confirmation), clicks the email link, and is exchanged into a session at the callback is redirected to `/onboarding`. There, `OnboardingFlow` is seeded from `getProfile()` but the brand-new confirmed user has an empty profile, so `startPhase` returns `'welcome'` (`onboarding-flow.tsx:48-53`) and they walk the **entire anonymous funnel again**. At the reveal gate they submit email+password to `createAccountFromFunnel`; `getCachedUser()` *does* find their session so it takes the "existing" branch (`onboarding/actions.ts:328-330`) — but only if the cookie is read in that action. If the email entered at the gate differs from the signup email, or the session isn't seen, it hits `admin.createUser` and returns "That email may already have an account" (`onboarding/actions.ts:345-348`) — a dead end after a full funnel walk.
**Correct fix:** Make `OnboardingPage` detect an authenticated-but-not-onboarded user and skip the account-gate step in `RevealStep` (pass a flag so the reveal "Save my pathway" calls a profile-only completion, never `admin.createUser`). Better: deprecate the legacy `/signup` email-confirmation path entirely (it now contradicts the anonymous-first model) so there is one auth funnel.

---

**[HIGH]**
**Location:** Session expiry mid-lesson — `src/modules/learning/components/lesson-runner.tsx:118` and `:572`; `src/modules/practice/persistence.ts:31`.
**What is wrong:** Lesson answers are persisted fire-and-forget with the result discarded: `void recordPracticeAnswer({ ... })` (`lesson-runner.tsx:118`). When the session has expired, `recordPracticeAnswer` returns `{ ok: false }` because `const user = await getCachedUser(); if (!user) return { ok: false };` (`persistence.ts:31`), but the runner never reads `ok`. The learner keeps answering a full lesson whose progress is being silently dropped; nothing prompts re-auth until they navigate. Combined with all lesson state living in `useState` (no draft persistence, `lesson-runner.tsx:252-263`), a mid-lesson expiry means the work is gone with zero feedback.
**Correct fix:** Capture the result of `recordPracticeAnswer`/`recordMissedForReview` in the runner; on `ok === false` from an auth failure, surface a non-destructive `Callout tone="fault"` ("Your session expired — sign in to save your progress") with a sign-in link carrying `?next=` to the current lesson, and persist in-progress phase/index to `sessionStorage` so the lesson resumes after re-auth.

---

**[HIGH]**
**Location:** Sign-in error copy — `src/modules/auth/actions.ts:69` (and `:97`, `:124`).
**What is wrong:** `if (error) return { ok: false, error: error.message };` passes Supabase's raw `error.message` straight to the UI `Callout` (`login-form.tsx:43-45`). Users see provider strings such as "Invalid login credentials" or "Email not confirmed," which (a) break the academy/"Chief" brand voice and (b) for "Email not confirmed" give no actionable next step (no resend, no explanation).
**Correct fix:** Map known Supabase error codes/messages to brand-voiced, actionable copy in a small lookup before returning — e.g. invalid credentials → "That email and password don't match. Try again or reset your password."; unconfirmed email → an inline "Resend confirmation" affordance. Keep `error.message` only as a logged fallback.

---

**[HIGH]**
**Location:** No resend-verification affordance — `src/modules/auth/components/signup-form.tsx:34-38`; `src/app/auth/callback/route.ts:44`.
**What is wrong:** After legacy signup, the only feedback is a static `Callout`: "Check your email to confirm your account, then sign in." (`actions.ts:103`, rendered at `signup-form.tsx:34-38`). There is **no resend button and no resend action exported** from the module (`auth/index.ts` exports no resend). If the email never arrives or the link expires, the user is stranded; the callback failure just bounces to `/login?error=auth_callback` (`callback/route.ts:44`) with the same generic message and still no resend.
**Correct fix:** Add a `resendConfirmation` server action (`supabase.auth.resend({ type: 'signup', email })`) and render a "Resend confirmation email" button in the post-signup success `Callout` and on the `?error=auth_callback` login state. (Moot if the legacy path is deprecated per the CRITICAL above — but one of the two must happen.)

---

**[MED]**
**Location:** Mobile keyboard hints — `src/components/ui/input.tsx:36-48` (no `inputMode`/`enterKeyHint` passthrough usage); auth forms `login-form.tsx:73-86`, `signup-form.tsx:41-56`, `reveal-step.tsx:186-204`, `welcome-step.tsx:60-69`.
**What is wrong:** `Input` spreads `{...props}` so it *could* accept these, but no auth field sets `enterKeyHint` or `inputMode`. Email fields rely on `type="email"` alone; single-field forms (welcome name `welcome-step.tsx:60`, magic-link email `login-form.tsx:55`) show a generic "return" key instead of "Go"/"Next," and the reveal email field gets no numeric/email-optimized hint beyond `type`. On mobile this adds a friction tap to advance each step.
**Correct fix:** Add `enterKeyHint="next"` to non-terminal fields (name, email-then-password) and `enterKeyHint="go"`/`"done"` to the submitting field; add `inputMode="email"` to email inputs for redundancy with `type="email"`. Example: `<Input label="First name" enterKeyHint="next" .../>` (`welcome-step.tsx:60`).

---

**[MED]**
**Location:** Sign-out is a hard document reload, not an animated transition — `src/components/shell/account-menu.tsx:30-32`.
**What is wrong:** `window.location.assign('/login')` forces a full-page load, bypassing the app's `pageTransition` motion language entirely; the shell flashes/blanks before `/login` paints. The code comment justifies avoiding a `<Link>` (left session intact) and an in-menu `<form>` (Radix aborts the submit), which is sound — but the result is a jarring snap and a (runtime-verify) brief white flash on slower connections. **Evidence predicting it:** `assign` triggers a navigation that discards the React tree; there is no `router.push` and no exit-animation gate, unlike every in-app route change which uses Framer `pageTransition`.
**Correct fix (runtime-verify):** After the `fetch` resolves, use `router.push('/login'); router.refresh()` instead of `window.location.assign` so the SPA transition (and reduced-motion handling) applies and cookies are re-read; keep `assign` only as a `.catch` fallback. Verify the session is actually cleared on the client after `router.refresh()`.

---

**[MED]**
**Location:** Dead legacy routes still shipped — `src/app/(auth)/onboarding/class/page.tsx:9`, `src/app/(auth)/onboarding/diagnostic/page.tsx:8`, and unused components `class-step-form.tsx`, `diagnostic-step-form.tsx`.
**What is wrong:** Both legacy step routes are pure redirects to `/onboarding` (`class/page.tsx:9` `redirect('/onboarding')`), and the legacy `ClassStepForm`/`DiagnosticStepForm` components (with their own `Step 1/2/3` progress UI, `class-step-form.tsx:33`, `diagnostic-step-form.tsx:31`) are no longer mounted by the live funnel. This is confusing dead surface area: a bookmarked `/onboarding/diagnostic` silently bounces, and the two parallel onboarding implementations (legacy `auth/actions.ts:saveTargetClass/completeDiagnostic` vs. live `onboarding/actions.ts`) invite drift.
**Correct fix:** Delete the unused `class-step-form.tsx`/`diagnostic-step-form.tsx` and the legacy `saveTargetClass`/`completeDiagnostic` actions, or document them as deprecated in `auth/index.ts`. Keep the redirect routes only if external links depend on them; otherwise remove.

---

Severity tally: 2 critical / 3 high / 3 med

---

I have all the evidence. The `resume` is computed purely from mastery banding (the first non-solid, servable objective in sort order) — it is NOT a stored "last position" cursor; if a learner masters everything except a mid-path objective, resume jumps there regardless of where they actually were. Now I have enough to write the full audit.

## SURFACE 3: COURSE / CONTENT ORGANIZATION

### Checklist answers

**3.1 — Can a new user understand the hierarchy Class → Paper → Chapter → Objective → Lesson? Consistently labeled?**
Partially, and labeling is **inconsistent across surfaces**. The data model has five tiers (course → paper → topic-as-section → topic-as-objective → lesson; see `data.ts:120-123` splitting topics into `sections` and `objectives` by `parent_topic_id`). But the *user-facing vocabulary* drifts per surface:
- `/curriculum` calls the top tier **"Paper"** and rows **"topics"** (`curriculum/page.tsx:49`, `:101` `node.topic.title`).
- `/learn` curriculum-map calls the same top tier **"Curriculum"** with no level label at all, the mid tier is an accordion **section**, and children are **"objectives"** (`curriculum-map.tsx:96` `solid`, `:139` `NODE_STATE_LABEL`). The word "Paper" never appears.
- `/practice` calls objectives **"a unit"** (`topic-picker.tsx:62` "Drill a unit", `:69` "Choose a unit to practice").
- Dashboard mastery-wall calls them **"topic"** (`mastery-wall.tsx:14` "Topic mastery").
- The marketing course-detail `syllabus-tree.tsx` calls them **"Paper"** + **"topic"** + **"lesson"** (`:52`, `:65`).
A new user sees "Paper," "Curriculum," "section/chapter," "objective," "unit," and "topic" all referring to the same two database tiers. There is no single page that draws the full ladder.

**3.2 — Course map: does one exist? Can a student see where-they-are / where-they've-been / where-to-go simultaneously?**
A map exists (`CurriculumMap` in `curriculum-map.tsx`) but it does **NOT** show all three simultaneously. It is an `Accordion type="multiple"` that **collapses every section by default** except the one holding the resume objective (`learn/page.tsx:46-56`, `:215`). So "where you've been" (earlier mastered chapters) and "where to go" (later chapters) are hidden inside collapsed accordions. The Paper grouping is also stripped (see 3.1), so a student cannot see the overall shape (4A/4B…) at a glance. There is no zoomed-out, all-at-once view of the journey.

**3.3 — Does each level show progress?**
Mixed. **Section level: yes** — `curriculum-map.tsx:95-97` renders `{s.solidCount}/{s.total} solid` plus `· cleared`. **Objective level: yes** — `:138-142` renders state label + `${o.mastery}%` + `${o.dueReviewCount} due`. **Paper level: MISSING** — `path.ts` computes `paperCode`/`paperId` per section and `data.ts:273-275` passes them through, but `curriculum-map.tsx` never renders a paper grouping or a paper-level "47% complete" rollup. **Class level: yes but split** — readiness % lives in a separate card (`learn/page.tsx:148-157`); academy progress % lives only on the multi-class home (`academy-home.tsx:34-36`). `/curriculum` shows exam weightings but **zero progress** (`curriculum/page.tsx` renders only lesson counts, no mastery), so the dedicated "curriculum" page is progress-blind.

**3.4 — Assessment ladder visibility (lesson → practice → objective mastery → chapter exam → paper exam → readiness)?**
**Fragmented and largely invisible as a ladder.** The pieces exist but are scattered across routes: lesson+practice+mastery_check are sequenced inside `path.ts` `buildSteps` (`:116-150`) but those `steps` are **never rendered** in the curriculum-map (it only shows the node glyph/state, `curriculum-map.tsx:121-145`). Chapter exam appears as a tiny inline link inside an expanded accordion (`:101-108`). Mock/paper exam + readiness live in a separate "Exam room" card (`learn/page.tsx:180-196`) and the Readiness card (`:143-177`). Nothing draws the rungs as a connected ascent; a student cannot see "I finish these objectives → unlock chapter exam → pass two mocks → exam-ready" in one view.

**3.5 — Practice "Drill a unit": exact overflow component, organized by paper?, sources from that unit?**
The control is `TopicPicker` (`practice/topic-picker.tsx`). The overflow risk is the `SelectTrigger` at **`topic-picker.tsx:65-67`** with the fixed class **`className="w-64 bg-surface-1"`** wrapping `<SelectValue>` — a hard 16rem width holding full objective titles (objective titles like "Boiler Operations and Maintenance" are long; the map elsewhere uses `truncate` precisely because of this). It is **NOT organized by paper** — `practice/page.tsx:45-47` builds a single flat `Array.from(new Set(questions.map(q => q.topicId)))` sorted by title alphabetically; papers (3A1/3A2/4A) are not grouped, and the leading-token ordering used in the map (`curriculumOrder`) is not applied, so units appear alphabetically, not in syllabus order. Each drill **does** source from that specific unit: `page.tsx:35-39` filters `questions.filter(q => q.topicId === topic)` with a graceful fallback to the full pool when empty. (runtime-verify the visual overflow — code evidence: a fixed `w-64` + untruncated objective string in `topic-picker.tsx:65,75-77`.)

**3.6 — Returning user after a day away: continue-where-you-left-off?**
There is a "continue" affordance but it is **not a true last-position cursor**. `learn/page.tsx:38-43` derives `primary` from `today.items[0]` else `path.resume`, surfaced as the single "Start today's session" CTA (`:101-104`). But `path.resume` is computed purely from mastery banding — `path.ts:206` `resume === null && servable && needsWork(band)` picks the **first non-solid servable objective in sort order**, not the objective the learner last opened. Nothing stores a real last-viewed position (grep for `last_position`/`lastSeen` returns nothing; only band-derived resume exists). Consequence: a returning learner who was mid-way through chapter 9 but has an un-mastered objective in chapter 3 is sent back to chapter 3, not "where they left off." SRS decay (`path.ts:191`, `effectiveMastery`) can also relocate resume between visits. The label "Pick up where you left off" (`path.ts:170`) overpromises relative to the mechanism.

**3.7 — Breadcrumbs within a lesson: Paper → Chapter → Objective → Lesson, tappable at each level?**
**No.** `learn/[objectiveId]/page.tsx:25-31` renders only a 3-item breadcrumb: `Class home (link)` → `sectionTitle (NOT a link)` → `objective title (current)`. The **Paper tier is entirely missing**, the **chapter/section crumb is not tappable** (no `href`; `loadGuidedLesson` returns only `sectionTitle`, not a sectionId/href — `data.ts:499-507,541`), and there is no Lesson-vs-Objective distinction. The chapter-exam breadcrumb is even thinner — `Class home → "Chapter exam"` with the chapter not even named (`learn/chapter/[sectionId]/page.tsx:12`). So mid-lesson, a student cannot navigate up to their chapter or paper.

---

### Findings

**[HIGH] Inconsistent hierarchy vocabulary across every learning surface**
- **Location:** `/curriculum` `src/app/(app)/curriculum/page.tsx:49,101`; `/learn` `src/app/(app)/learn/curriculum-map.tsx:96,139`; `/practice` `src/app/(app)/practice/topic-picker.tsx:62,69`; `/dashboard` `src/modules/dashboard/components/mastery-wall.tsx:14`.
- **What is wrong:** The same two DB tiers are labeled differently per page. Curriculum: `<h2>{group.paper?.title ?? 'Topics'}</h2>` (`curriculum/page.tsx:49`) and rows are "topics". Map: objectives labeled via `NODE_STATE_LABEL` with no tier word, sections shown as `{s.solidCount}/{s.total} solid` (`curriculum-map.tsx:96`). Practice: `Drill a unit` (`topic-picker.tsx:62`). Dashboard: `Your pressure reading per topic` (`mastery-wall.tsx:14`). A learner cannot build a stable mental model when one object is alternately "objective," "unit," and "topic."
- **Correct fix:** Adopt one canonical term map in a shared `labels.ts` (extend `src/modules/catalog/labels.ts`) — e.g. `PAPER`, `CHAPTER`, `OBJECTIVE`, `LESSON` — and reference it everywhere. Concretely: change `topic-picker.tsx:62` "Drill a unit" → "Drill an objective" (or "chapter"), `mastery-wall.tsx:14` "per topic" → "per objective," and have `curriculum/page.tsx:49` label the tier explicitly ("Paper {code}: {title}"). Pick "Objective" since `path.ts`/`node-state.ts` already standardize on it internally.

**[HIGH] No course map shows where-you've-been and where-to-go at once; Paper tier is invisible**
- **Location:** `src/app/(app)/learn/curriculum-map.tsx:80-119`; defaults set in `src/app/(app)/learn/page.tsx:46-56,215`.
- **What is wrong:** `<Accordion type="multiple" defaultValue={defaultOpen}>` opens only the resume section; all other chapters are collapsed, so prior progress and upcoming chapters are hidden. The map also discards the Paper grouping entirely — `s.paperCode` is loaded (`data.ts:238,273`) and present on `LearningPath['sections']` but the component renders a flat `ordered.map` of sections with no paper header (`curriculum-map.tsx:90-116`). There is no overview of 4A/4B/3A1 structure or a paper-level rollup.
- **Correct fix:** Group `ordered` sections by `paperCode`/`paperId` into paper bands with a header (`Paper {paperCode} · {n}% complete`) before the accordion, computing the rollup from the section `solidCount/total` already available. Add a compact always-visible progress rail (e.g. a horizontal stepper or per-paper `ProgressBar` from `@/components/ui`) above the collapsed accordion so "been/here/next" is visible without expanding. Keep the accordion for drill-down detail only.

**[HIGH] Assessment ladder is fragmented across cards/routes — never shown as a ladder**
- **Location:** steps computed in `src/modules/learning/path.ts:116-150` but unrendered; chapter exam link `src/app/(app)/learn/curriculum-map.tsx:101-108`; exam room `src/app/(app)/learn/page.tsx:180-196`; readiness `:143-177`.
- **What is wrong:** `buildSteps` produces an ordered `lesson → practice → mastery_check → review` per objective, and `chapterExamReady`/`chapterExamHref` exist on each section (`path.ts:82-84`), but the map renders only a single node state per objective (`curriculum-map.tsx:134-143`) — the per-objective step ladder is dropped. The chapter exam is a 12px inline text link buried inside an expanded accordion (`:104`). Mock/paper exams and readiness sit in two unrelated cards. A learner cannot perceive the progression lesson → objective mastery → chapter exam → mock → exam-ready.
- **Correct fix:** Render `o.steps` as a visible mini-checklist inside `NodeRow` (each step's `done` flag drives a check/circle, reusing `NODE_GLYPH`), and promote the chapter exam from an inline link to a footer `Button` (`variant="ghost"`) in `AccordionContent` so it reads as the rung after the objectives. Add a single "Path to exam-ready" ladder component on `/learn` that chains: objectives solid → chapter exams cleared → `qualifyingMocks/requiredMocks` (already in `readiness`, `learn/page.tsx:154`) → Ready.

**[MED] "Drill a unit" picker uses fixed `w-64` with untruncated objective titles → predicted overflow; not paper-grouped or syllabus-ordered**
- **Location:** `src/app/(app)/practice/topic-picker.tsx:64-80`; options built in `src/app/(app)/practice/page.tsx:45-47`.
- **What is wrong:** `<SelectTrigger id="practice-topic" className="w-64 bg-surface-1" …>` (`topic-picker.tsx:65`) hard-caps width at 16rem while `<SelectValue>` shows full objective titles; objective titles are long enough that the curriculum map deliberately `truncate`s them (`curriculum-map.tsx:135`), so the trigger label will clip/overflow. Options are a flat alphabetical list — `page.tsx:47` `.sort((a, b) => a.title.localeCompare(b.title))` — not grouped by paper and not in syllabus order (the `curriculumOrder` token sort from `curriculum-map.tsx:60` is not reused here). (runtime-verify the pixel clip — code evidence is the fixed `w-64` + full title at `:65,76`.)
- **Correct fix:** Add `truncate` (or `max-w-full min-w-0`) to the trigger and let it size responsively (e.g. `w-full sm:w-72`); within `SelectContent`, group `SelectItem`s under `SelectGroup`/`SelectLabel` by paper, and sort options with the shared `curriculumOrder`/`orderSections` helper (export from `curriculum-map.tsx`) so the picker matches the map's syllabus order. The data trace is otherwise correct — `page.tsx:35-39` already scopes the pool to the chosen unit with a safe fallback.

**[MED] "Continue where you left off" is mastery-derived, not a real last-position cursor — can send returning users backward**
- **Location:** resume computed `src/modules/learning/path.ts:206-214`; surfaced `src/app/(app)/learn/page.tsx:38-43,101-104`; copy `path.ts:170`.
- **What is wrong:** `const isResume = resume === null && servable && needsWork(band)` selects the **first non-solid servable objective in `sortOrder`**, not the objective the user last opened. No last-viewed position is persisted (no `last_position`/`lastSeen` anywhere in the codebase). With SRS decay feeding `effectiveMastery` (`data.ts:279`, `path.ts:191`), the resume target can move between sessions. A learner mid-chapter-9 with a lingering weak objective in chapter 3 is routed to chapter 3, while the CTA promises "Start today's session" / "Pick up where you left off" (`path.ts:170`).
- **Correct fix:** Persist a real cursor — write the last-opened objectiveId on lesson view (a `last_objective_id` on the profile or a `study_days`/learner-state row) and prefer it in resume resolution when it's still non-solid; otherwise fall back to the current band logic. At minimum, soften the copy so it doesn't claim "where you left off" when it means "your highest-priority gap." The TODAY hero (`learn/page.tsx:38-44`) is the right surface to carry this once a true cursor exists.

**[MED] Lesson breadcrumb omits the Paper tier and the chapter crumb is not tappable**
- **Location:** `src/app/(app)/learn/[objectiveId]/page.tsx:25-31`; data shape `src/modules/learning/data.ts:499-507,541`; chapter-exam crumb `src/app/(app)/learn/chapter/[sectionId]/page.tsx:12`.
- **What is wrong:** The lesson breadcrumb is `[{ label: 'Class home', href: '/learn' }, { label: view.objective.sectionTitle || 'Chapter' }, { label: view.objective.title }]` — the section crumb has **no `href`**, so it is rendered as a non-link span (`breadcrumb.tsx:36-40`), and there is **no Paper crumb** at all. `loadGuidedLesson` returns only `sectionTitle` (a string), never the sectionId or paper, so the page *cannot* build a tappable chapter/paper link. The chapter-exam page is worse: its crumb doesn't even name the chapter (`chapter/[sectionId]/page.tsx:12`).
- **Correct fix:** Extend `GuidedLessonView.objective` to include `sectionId`, `sectionTitle`, `paperCode`/`paperId`, and a paper title (the join already exists for `sections`/`papersById` in `data.ts:113-123,237`). Build a 4-level breadcrumb: `Class home (/learn)` → `Paper {code} (link to /learn anchored to that paper or /curriculum)` → `{sectionTitle} (link to the chapter section in the map, e.g. /learn#<sectionId>)` → `{objective title}` (current). Mirror the same for the chapter-exam page so the chapter is named and linked.

Severity tally: 0 critical / 3 high / 3 med

---

I now have everything needed to write the audit. Let me note: `AnswerFeedback` and `AnswerCheckmark` are NOT used by the lesson-runner — the runner has its own inline `Callout` feedback (line 163-166, 610-624). The `answer-feedback.tsx` component is the practice-mode reveal. This is a coherence/drift issue worth noting. Let me confirm the lesson-runner does not import AnswerFeedback (it doesn't — confirmed from the import block lines 1-32). 

Now I'll produce the audit.

## SURFACE 4: THE LESSON EXPERIENCE

### Sample lessons used

There is **no committed seed-content JSON** in the repo (`Glob **/content/**` and `**/*.json` under `src` both return nothing; the real bank is authored externally and loaded by `scripts/seed-content.mjs`). The only real, inspectable lesson content lives in two places, so I audited those as the representative sample plus the runtime chunker (`lesson-flow.ts`) that shapes every real lesson:

1. **Descriptive** — "Describe valve types and selection" prose lesson (`__tests__/lesson-flow-prose.test.ts:9-19`): gate/globe/butterfly valves + misconception block + `Source: PanGlobal 4th Class, Part A`.
2. **Calculation (tube thickness)** — `MATH` beat with KaTeX (`__tests__/calc-structures.test.tsx:53-57`): `$$t = \frac{PD}{2Sw + P} + 0.005D + e$$`.
3. **Calculation (head-check algorithm)** — `ALGO` ordered-list beat (`calc-structures.test.tsx:47-51`), PG-29.2…PG-29.6.
4. **Code-lookup** — `TREE` decision-tree beat (`calc-structures.test.tsx:33-37`): "Which family is it? Walk the tree…" routing to PG-29.1 / PG-27.2.1 / PG-27.2.2.
5. **Question bank (answerable checks)** — the six real `SAMPLE_QUESTIONS` (`src/modules/practice/sample-bank.ts:65-150`): saturated steam, latent heat, gauge glass, blowdown, low-water response, safety valve. These are the actual stems/options/explanations the runner renders.

I read `lesson-runner.tsx`, `lesson-flow.ts`, and `data.ts` in full so the structural findings below apply to *every* real lesson, not just these samples.

### 4.1 ORIENT — outcome renders, but it is the lesson **summary**, not a "be able to" objective
A "By the end you'll be able to" block renders (`lesson-runner.tsx:333-340`) but **only when an outcome is authored and differs from the title**. The source of that outcome is `lesson.summary` (`data.ts:537`, `lesson-flow.ts:356`). Summaries are optional in the seed loader (`seed-content.mjs:104` allows `summary ?? null`) and are not validated to be a behavioral objective (`checkLesson`, `seed-content.mjs:54-60`, only checks title + body length). So the meaningfulness is entirely content-dependent: when no distinct summary is authored, ORIENT silently shows **only the title + hook** and the promised "be able to" line disappears. Verdict: mechanism present, **not guaranteed meaningful or even present** per lesson.

### 4.2 BEAT TRANSITIONS — smooth cross-fade + rise (not a snap)
Smooth. Each phase/chunk node gets a stable `key` and is wrapped in `<AnimatePresence mode="wait">` with `chunkTransition` (`lesson-runner.tsx:526-532`). `chunkTransition` aliases `pageTransition` (`motion.ts:129`): enter `opacity 0→1, y 10→0` over `DURATION.slow` (.42s), exit `y 0→-8` over `.22s`, easing `[0.2,0.8,0.2,1]` (`motion.ts:118-126`). Reduced-motion swaps to `reduce(chunkTransition)` (`lesson-runner.tsx:270-271`). Good.

### 4.3 BEAT DENSITY — target is 75 words but the **ceiling is 100**, and authored headed beats are uncapped
The chunker targets `CHUNK_TARGET_WORDS = 75` (`lesson-flow.ts:64`) but only *splits* a paragraph when it exceeds `PARAGRAPH_MAX_WORDS = 100` (`lesson-flow.ts:65,115`), and rebalances pieces toward 100, not 75. So heading-less prose beats routinely land in the **76–100 word** range — above the ~75 target. Worse: lessons authored with `##` headings are **chunked by section only** (`lesson-flow.ts:203-210`) with **no word cap at all** — a 250-word `##` section becomes one beat. Real sample beats are fine (`PROSE` gate/globe/butterfly are ~30 words each; `TREE`/`ALGO`/`TABLE` are short structured blocks). No over-long beat exists in the committed samples, but the **architecture permits unbounded headed beats**, which violates the "never wall-of-text" bar (CLAUDE.md §3) for any real headed lesson.

### 4.4 WORKED EXAMPLES — KaTeX fully wired; progressive disclosure only in *practice*, not in teach beats
KaTeX is correctly wired: `remarkMath` + `rehypeKatex` on the `ReactMarkdown` renderer (`lesson-runner.tsx:7-8,61-62`) and `katex/dist/katex.min.css` imported app-wide (`layout.tsx:12`). The `calc-structures.test.tsx:128-145` test confirms real `.katex`/`.mfrac` output, not raw `\frac`. **Worked-example progressive disclosure in teach beats: NOT implemented.** A worked-example beat just renders a "Worked example" badge (`lesson-runner.tsx:428`) over the full markdown — all steps visible at once, no reveal. Progressive disclosure of a worked solution exists *only* in guided practice via the "Show worked solution" toggle (`lesson-runner.tsx:151-153,157`). The worked-example-effect (model → fade) from CLAUDE.md §4 is therefore only half-present.

### 4.5 CONCEPT-TAGGED CHECKS — concept-tagged first, positional fallback (correct)
Checks are placed **after the beat that teaches the concept**, by tag, then positionally for any untagged remainder. A check's `questionId` is matched to a beat whose `beatConceptKey(heading)` equals the question's `conceptTag` (`lesson-flow.ts:308-318`); unmatched checks are spread across still-open concept beats (`lesson-flow.ts:319-333`). The check is emitted immediately after its beat in the step list (`lesson-flow.ts:347-350`). The misconception/summary block is excluded from carrying checks (`lesson-flow.ts:262`). With no tags it "reduces exactly to prior positional behaviour" (`lesson-flow.ts:304-305`) — i.e. real concept-matching depends on questions actually carrying `conceptTag` (`data.ts:536`), which the seed loader does **not** populate (`seed-content.mjs:117-130` sets `tags` but no concept tag), so today every real check falls back to positional placement.

### 4.6 WRONG-ANSWER FEEDBACK — verification + correct-answer rationale, but **NO per-distractor "why this is wrong"**
Feedback teaches *why the right answer is right* but does **not** address why each distractor is wrong. On a miss the runner shows "Not quite. The answer is {X}." then the question's single `explanation` string (`lesson-runner.tsx:163-166`; check variant `lesson-runner.tsx:615-624`). The real explanations are correct-answer-only, e.g. `sample-bank.ts:77`: *"Saturated steam exists at the saturation temperature corresponding to its pressure. It carries no superheat…"* — it never says why "mixed with liquid water droplets" or "cooled below condensation" are wrong. The data model has no per-option rationale field at all (`Question` carries one `explanation`; options are bare strings, `sample-bank.ts:31-38`). So it is **better than pure verification** (it re-states the principle) but **misses distractor-level teaching**, the highest-value remediation move. It does offer a re-read pointer + "Ask the Chief" escape hatch (`lesson-runner.tsx:619-622, 167-176`).

### 4.7 LESSON PROGRESS — yes, two indicators
A 3-stage `LessonStepRail` (Learn / Practice / Mastery) renders on every non-orient phase (`lesson-runner.tsx:188-248, 424, 473, 502`), plus during teach a numeric `ProgressBar` of `teachSeen/totalTeach` (`lesson-runner.tsx:425`). Practice and mastery show a beat counter `{index+1}/{n}` (`lesson-runner.tsx:476, 505`). Good coverage. One gap: during **teach** there is no "beat x of n" *number* — only the proportional bar — so a learner can't see "step 3 of 7."

### 4.8 LESSON NAVIGATION — back works within teach + jump-back rail; **no per-beat back inside practice/mastery**
Within teach: a "Back" button steps to the previous chunk or out to ORIENT (`lesson-runner.tsx:413-416, 437-439`; check variant `lesson-runner.tsx:601-605`). Completed macro-steps are clickable in the rail to jump back to Learn/Practice (`lesson-runner.tsx:309-312, 224-233`). **Forward re-reading is lost**: `jumpTo(0)` resets `setStepIndex(0)` (`lesson-runner.tsx:310`) so jumping back to "Learn" restarts the whole lesson at beat 0, not the beat you left. And inside guided practice / mastery there is **no "previous question" control** — only forward. Adequate but asymmetric.

### 4.9 MOBILE — renders at 375px; **real KaTeX horizontal-overflow risk**; tap targets pass
- Layout: page is `max-w-3xl` with `Container` `px-5` (20px) gutters (`page.tsx:24`, `container.tsx:14`) — fits 375px.
- **KaTeX overflow: unhandled and a real risk (runtime-verify).** Display math `$$…$$` renders inside a `.katex-display` block that does **not** wrap; there is **zero** `.katex` overflow CSS anywhere (Grep for `katex` in `**/*.css` → no files). The `md()` renderer only wraps **GFM tables** in `overflow-x-auto` (`lesson-runner.tsx:74-77`); KaTeX output gets no such wrapper. A formula like `$$t = \frac{PD}{2Sw + P} + 0.005D + e$$` (`calc-structures.test.tsx:55`) will exceed 335px content width and push horizontal page scroll on a phone. Code-level evidence: math is rendered by `rehypeKatex` (`lesson-runner.tsx:62`) with no surrounding overflow container, unlike the table case.
- Tap targets: options pass. `OptionButton` is `py-3.5` (14px×2) + `text-[15.5px]`/`leading-snug` (~21px) + 1px borders ≈ **~51px** single-line, growing with wrapped text (`option-button.tsx:22`). Buttons are explicit `h-11`/`h-12`/`h-14` (44/48/56px) (`button.tsx:34-36`). All clear 44px; a tall single-line option is just under the 54px bar the checklist names, the multi-line common case clears it.

### 4.10 COGNITIVE LOAD — uncapped headed beats can carry multiple ideas
The samples are single-idea (each valve in its own beat; the decision tree is one coherent procedure). The structural risk is headed lessons: a single `##` section is one beat with **no idea-splitting and no word cap** (`lesson-flow.ts:203-210`), unlike heading-less prose which splits on bold lead-ins and at 100 words (`lesson-flow.ts:171-196`). Concretely, a `## Boiler accessories` section covering both gauge glass *and* safety valve would render as one beat carrying two distinct testable concepts that the prose path would have split. Name: any multi-concept `##` section. No instance exists in committed content, but the engine guarantees it for real headed lessons.

---

### Findings

**[HIGH]**
- **Location:** `/learn/[objectiveId]` · `src/modules/learning/components/lesson-runner.tsx:60-86` (the `md()` renderer) + `src/app/layout.tsx:12` + `src/app/globals.css` (no rule)
- **What is wrong:** Display KaTeX has no horizontal-overflow handling. Only tables are wrapped — `table: () => <div className="overflow-x-auto">` (`lesson-runner.tsx:74-77`) — while math from `rehypeKatex` (`lesson-runner.tsx:62`) renders bare. A wide formula such as `$$t = \frac{PD}{2Sw + P} + 0.005D + e$$` will overflow a 375px viewport and trigger page-level horizontal scroll. (runtime-verify)
- **Correct fix:** Add a global rule in `src/app/globals.css`: `.katex-display { overflow-x: auto; overflow-y: hidden; max-width: 100%; }` (with `padding-bottom: 2px` to clear the scrollbar). Alternatively wrap math in the `md()` component map the same way tables are wrapped. Token-wise this is CSS-only; no JS change.

**[HIGH]**
- **Location:** `/learn/[objectiveId]` · `src/modules/learning/components/lesson-runner.tsx:163-166` and `:615-624` · data shape `src/modules/practice/sample-bank.ts:31-38, 77`
- **What is wrong:** Wrong-answer feedback is correct-answer-only; it never explains why each distractor is wrong. `Not quite. The answer is ${String.fromCharCode(65 + question.answerIndex)}.` followed by one `question.explanation`. The `Question` model has no per-option rationale, so distractor-level teaching is impossible by construction.
- **Correct fix:** Add an optional `optionRationales: string[]` (or `distractorExplanations: Record<number,string>`) to the `Question` contract and seed schema (`seed-content.mjs` `checkQuestion`), and in the wrong branch render the rationale for the *selected* distractor plus the correct one. Until the data exists, at minimum surface the selected option's text in the callout ("You chose B — …") to anchor the miss.

**[HIGH]**
- **Location:** `src/modules/learning/lesson-flow.ts:200-211` (headed-lesson chunker) vs `:65,115` (prose cap)
- **What is wrong:** Lessons authored with `##` headings are chunked by section only, with no word ceiling and no idea-splitting — `text.slice(start, end).trim()` becomes one beat regardless of length. This breaks the ≤75-word density target (§4.3) and the one-idea-per-beat rule (§4.10) for any real headed lesson, even though committed samples happen to be short.
- **Correct fix:** After sectioning on headings, run each headed beat's `markdown` through the same `splitLongParagraph`/`splitOnLeadIns` pipeline used for heading-less prose (`lesson-flow.ts:171-196`), preserving the heading on the first sub-chunk. Reuse `CHUNK_TARGET_WORDS`/`PARAGRAPH_MAX_WORDS` so headed and prose lessons obey one density budget.

**[MED]**
- **Location:** `/learn/[objectiveId]` · `src/modules/learning/components/lesson-runner.tsx:333-340` · source `src/modules/learning/data.ts:537`, `lesson-flow.ts:356` · validation `scripts/seed-content.mjs:54-60`
- **What is wrong:** The "By the end you'll be able to" objective is populated from `lesson.summary`, which is optional and unvalidated. When absent or equal to the title, the ORIENT outcome silently vanishes, leaving title + hook only — so the pedagogically important objective statement is best-effort, not guaranteed (CLAUDE.md §4 mastery framing).
- **Correct fix:** Add a required, validated `learning_outcome` to the lesson seed schema (validate it begins with an action verb / is distinct from the title in `checkLesson`), and pass it via the `opts.outcome` path already wired in `data.ts:538`. Keep `summary` for the marketing card; don't overload it as the objective.

**[MED]**
- **Location:** `/learn/[objectiveId]` · `src/modules/learning/lesson-flow.ts:308-318` · seed loader `scripts/seed-content.mjs:117-130`
- **What is wrong:** Concept-matched check placement is implemented but inert: it requires each question to carry a `conceptTag` (`data.ts:536`), and the seed loader never writes one (`seed-content.mjs` sets `tags` but no concept tag). So every real check today falls back to positional placement (`lesson-flow.ts:304-305`), defeating the "check after the teaching beat" design and making the wrong-answer "Re-read '{heading}'" pointer only positionally accurate.
- **Correct fix:** In `seed-content.mjs`, derive/author a `conceptTag` per question that matches the target beat heading's slug (`beatConceptKey`), persist it (column or a `concept:<slug>` tag parsed by `mapQuestionRow`), so `conceptOf` (`lesson-flow.ts:271`) resolves to real tags.

**[MED]**
- **Location:** `/learn/[objectiveId]` · `src/modules/learning/components/lesson-runner.tsx:309-312`
- **What is wrong:** Jumping back to "Learn" from the step rail resets the lesson to beat 0 (`setStepIndex(0)`), discarding the learner's position. Re-reading one earlier point forces re-walking the entire teach sequence; there is also no per-question "previous" control inside practice/mastery.
- **Correct fix:** Track the furthest-reached `stepIndex` and have `jumpTo(0)` restore it (or land on the last teach beat) rather than 0; optionally add a back affordance in the practice/mastery `QuestionCard` mirroring the teach-phase `goBack`.

**[MED]**
- **Location:** `/learn/[objectiveId]` · `src/modules/learning/components/lesson-runner.tsx:426-435`
- **What is wrong:** Worked-example beats render all steps at once behind a static badge — no progressive disclosure of the worked solution in teach (the worked-example-then-fade pattern from CLAUDE.md §4 lives only in practice's "Show worked solution", `:151-153`).
- **Correct fix:** For `step.workedExample` beats, render the example steps in a collapsible/step-reveal (reuse the practice `Callout` + a "Reveal next step" control) so the model is disclosed progressively, matching the scaffolding-and-fading contract.

**[MED]**
- **Location:** `/learn/[objectiveId]` · `src/modules/learning/components/lesson-runner.tsx:5-32` imports vs `src/modules/practice/components/answer-feedback.tsx` + `answer-checkmark.tsx`
- **What is wrong:** The polished `AnswerFeedback` (calm fade, emerald `AnswerCheckmark` draw-in, "Stuck? Ask the Chief", reduced-motion-safe) is **not used by the lesson runner** — the runner reimplements feedback with a plain `Callout` and no checkmark animation (`lesson-runner.tsx:162-166, 608-624`). The satisfying correct-answer "lock-in" reward (`answer-checkmark.tsx`) never appears in lessons, only in standalone practice. Inconsistent reward + duplicated feedback logic.
- **Correct fix:** Replace the inline `Callout` reveals in `QuestionCard`/`CheckCard` with the shared `AnswerFeedback` component (passing `correct`, `explanation`, `topicId`, `topicTitle`) so lessons get the same emerald check draw-in and one feedback implementation is maintained.

Severity tally: 0 critical / 3 high / 5 med

---

I have everything required to produce the audit. Let me compile findings.

## SURFACE 5: Practice and Mastery

### Checklist answers

**5.1 — Practice drill: accessible, organized, correctly sourced?**
Mostly yes, with one logic gap. Sourcing is correct: `PracticePage` (`src/app/(app)/practice/page.tsx:30-49`) loads the learner's profile, resolves the published course for their `targetClass`, and calls `loadQuestions(course?.id)`, which queries the real bank filtered to verified+published content (`questions.ts:77-94`) and falls back to the in-memory sample set only when the DB is empty/unconfigured. `?topic=` scoping is honored (`page.tsx:34-40`) with a safe fallback to the full pool, and the `TopicPicker` is navigation-based so it survives refresh (`topic-picker.tsx:44-50`). Accessibility is strong: `OptionGroup` implements a full WAI-ARIA radiogroup with roving tabindex, arrow/Home/End keys, and selection-follows-focus (`option-button.tsx:108-208`); `OptionButton` conveys state by border + key color, not color alone (`option-button.tsx:38-43`). The drill is "organized" only loosely — it is a single endless adaptive stream with no session length, no "X of N", and no end state (see findings).

**5.2 — Mastery meter: visible, meaningful, animated on change?**
Visible and animated, but **not topic-meaningful**. `GaugeDial` is the signature dial and is genuinely well-built: spring-driven needle/arc + count-up readout, `role="meter"` with full aria values, reduced-motion static fallback (`gauge-dial.tsx:66-82, 112-122`). It updates on each `submit()` because `mastery` is React state fed to `value` (`practice-runner.tsx:104-110, 159`). The meaningfulness problem: the runner holds **one session-wide `mastery` scalar** (`practice-runner.tsx:71`) initialized from the *average* across all topics (`mastery.ts:10-22`), yet the gauge is labeled per-topic — `label={`${topicTitle} mastery`}` (`practice-runner.tsx:159`). In an adaptive "all topics" session the displayed topic changes per question while the single number keeps climbing, so the gauge claims e.g. "Plant Safety mastery: 48" using a number that actually blends thermodynamics, boilers, and safety. It is also ephemeral and never reconciled with the server's authoritative per-topic score (see 5.2 finding).

**5.3 — SRS integration: any visual indication? Can a student see what's due TODAY?**
Partially. The `/review` page IS the "due today" queue: `loadDueQueue()` reads `srs_cards` filtered `lte('due_date', today)` (`data/srs.ts:55-61`) and `ReviewRunner` shows card position, an SM-2 "next due" interval after each rating, and reps/lapses badges (`review-runner.tsx:178-203`). SRS *seeding* is correctly wired (contradicting the prior recon note): `persistPracticeAnswer` calls `intakeReviewCard` on every miss (`persistence-db.ts:174-176`), as do the lesson runner and both exam-grade routes. **But there is zero ambient indication of due reviews anywhere outside `/review` itself** — no due-count badge in the nav, no "N due today" on the practice page or dashboard. A student practicing has no signal that reviews are waiting, defeating the spaced-repetition habit loop (see 5.3 finding). The review queue also has no cap/batching and no "due tomorrow / overdue" distinction.

**5.4 — Mastery gate: visible checklist of what it takes to master an objective?**
The gate logic EXISTS and is good, but is **invisible on the practice and review surfaces**. `bands.ts` defines the rule precisely — `weak <65`, `shaky 65-80`, `solid >=80` AND `attempts >= MIN_SAMPLE (5)`, else `confirm` (`bands.ts:14-30`) — and `readiness.ts` gates "exam-ready" on no-holes + 2 timed mocks ≥70% with an explicit `whatsLeft` gap list (`readiness.ts:132-177`). This is surfaced ONLY on `/learn` ("What's left to close" with per-objective gap, `learn/page.tsx:161-175`). On `/practice` the student sees a raw 0-100 gauge with no thresholds, no "you need 5+ attempts at ≥80% to call this solid", no tick at 65 or 80. The two key lines (`READINESS_TARGET=65`, `SOLID_MASTERY=80`) that govern advancement are never drawn on the very instrument meant to communicate them. The gate is effectively invisible at the point of practice (see 5.4 finding).

### Findings

---

**[HIGH]**
- **Location:** `/practice` — `src/app/(app)/practice/practice-runner.tsx:71, 104-110, 159` (with `src/modules/practice/data/mastery.ts:10-22`)
- **What is wrong:** The gauge tracks a single session-scoped scalar seeded from the *cross-topic average*, but is labeled as a specific topic's mastery and never reconciled with the server. The local optimistic update ignores the authoritative score the server returns:
  ```ts
  // practice-runner.tsx:104-110 — local EMA, one global number
  const next = updateMastery({ current: mastery, correct, difficultyValue, attemptsCount });
  setMastery(next.score);
  ```
  ```ts
  // practice-runner.tsx:159 — but it's labeled per topic
  <GaugeDial value={mastery} size={84} label={`${topicTitle} mastery`} />
  ```
  Meanwhile `recordPracticeAnswer` returns the real per-topic `masteryScore` (`persistence.ts:34, persistence-db.ts:160`) which is discarded (`practice-runner.tsx:116`). In an adaptive multi-topic session the number is meaningless per-topic and drifts from the persisted truth; reload shows a different value (the per-topic average), undermining the "watch the gauge climb" promise in the page sub-copy (`page.tsx:56`).
- **Correct fix:** Make the gauge honest. Either (a) keep a per-topic `Record<topicId, {score, attempts}>` in the runner, seed each from a per-topic `initialMastery` map (extend `loadAverageMastery` to return per-topic scores), display the *current question's* topic mastery, and update only that entry; OR (b) drop the per-topic label to a neutral "Session mastery" and reconcile by awaiting `recordPracticeAnswer`'s returned `masteryScore` to set the gauge for verified runs. Option (a) is the design intent ("matched to your current mastery", `page.tsx:56`).

---

**[HIGH]**
- **Location:** `/practice` and global nav/dashboard — gate logic in `src/modules/learning/bands.ts:14-30`; not consumed by `src/app/(app)/practice/practice-runner.tsx` (no `classifyObjective`/`MIN_SAMPLE` import, confirmed by grep) or `src/components/ui/gauge-dial.tsx`
- **What is wrong:** The mastery gate is invisible where the student earns it. `bands.ts` encodes the exact rule — `if (m >= SOLID_MASTERY) return attempts >= MIN_SAMPLE ? 'solid' : 'confirm';` (`bands.ts:27`) — but the practice gauge renders only a bare number with no threshold cues, no attempt-count requirement, no "solid at 80% after 5+ questions" checklist. The `GaugeDial` draws ticks at 0/25/50/75/100 (`gauge-dial.tsx:84-102`) but NOT at the meaningful 65 (readiness) or 80 (solid) lines. The student cannot see what "mastered" requires, violating CLAUDE.md §3 goal-gradient ("X% to exam-ready", visible progress).
- **Correct fix:** Surface the band on `/practice`. Add a Badge next to the gauge driven by `classifyObjective(mastery, attemptsCount)` (e.g. amber "Weak — below 65", indigo "Shaky", emerald "Solid", neutral "Confirm: N more to lock in" using `MIN_SAMPLE - attemptsCount`). Draw threshold ticks at 65 and 80 on `GaugeDial` (extend the `ticks` array in `gauge-dial.tsx:84-102` with `--color-border-strong` markers). Reuse the existing `SOLID_MASTERY`/`READINESS_TARGET`/`MIN_SAMPLE` constants — do not hardcode.

---

**[HIGH]**
- **Location:** Global shell + `/practice` + dashboard — `src/modules/practice/data/srs.ts:40-90` (queue exists) but no consumer surfaces a due count; `src/app/(app)/practice/page.tsx` and `practice-runner.tsx` never read SRS
- **What is wrong:** There is no ambient "reviews due today" signal anywhere except the `/review` route itself. `loadDueQueue` computes the due set server-side (`srs.ts:55-66`) and seeding works (`persistence-db.ts:174-176`), but a learner on `/practice` or the dashboard has zero indication that spaced-repetition cards are waiting. Spaced repetition only works if the student is *prompted* to return when cards come due; here they must already navigate to `/review` to discover anything is due. This breaks the §5.6 "due today queue" intent and the §6 flow-engine principle that the app surfaces the next best action.
- **Correct fix:** Add a due-count source (a lightweight `countDueCards()` server fn alongside `loadDueQueue`, or reuse it) and render a count Badge on the Review nav item in `AppShell` and a "N reviews due today" Callout/CTA on `/practice` (`page.tsx`) and the dashboard. Tie it to the existing `tone="amber"` Badge primitive so it reads as a gentle nudge, not a shame mechanic (CLAUDE.md §3 "streaks encourage, never shame").

---

**[MED]**
- **Location:** `/practice` — `src/app/(app)/practice/practice-runner.tsx:126-145` (the endless loop has no session boundary)
- **What is wrong:** The drill is a literally endless stream — `nextQuestion()` always re-selects via `selectNextQuestion` (`practice-runner.tsx:130`), there is no target count, no progress toward a session goal, and no completion/summary state. The `Stat` row shows running `Answered`/`Correct` (`practice-runner.tsx:174-175`) but no denominator. This is a Zeigarnik/goal-gradient miss (CLAUDE.md §3): an open-ended loop with no finish line gives the learner no sense of progress or a natural stopping point, encouraging drop-off rather than a satisfying "session complete." Contrast the review runner, which DOES have `position/cards.length`, a `ProgressBar`, and a "Review complete" end state (`review-runner.tsx:111-124, 178, 186`).
- **Correct fix:** Introduce an optional session target (e.g. 10 questions) with a `ProgressBar value={(stats.answered/target)*100}` mirroring the review runner, and a "Session complete — you got X/Y, mastery moved +Z" summary `EmptyState` (the `Stat`/`ProgressBar`/`EmptyState` primitives already exist and are imported). Keep an explicit "Keep practicing" button to preserve the endless option.

---

**[MED]**
- **Location:** `/review` — `src/app/(app)/review/review-runner.tsx:135-155, 180-182`
- **What is wrong:** After a rating, the runner advances *immediately* (`setPosition((p) => p + 1)` at `review-runner.tsx:152`) while simultaneously setting `nextDue` for a "Last card next due" Stat (`review-runner.tsx:99, 180-182`). The next-interval feedback the comment promises ("Advance after a brief reveal of the next-due interval", `review-runner.tsx:151`) is shown only as a small Stat on the *already-swapped* next card, so the learner barely registers the SM-2 scheduling result for the card they just rated. The core "see your spacing working" payoff (CLAUDE.md §5.6) is nearly invisible.
- **Correct fix:** Show the computed `intervalLabel(out.dueInDays)` inline in the feedback Callout for the rated card *before* advancing (a short held state, e.g. a 600ms reveal or a "Next card" button like practice uses), rather than only as a peripheral Stat on the following card. Reuse `intervalLabel` (`review-runner.tsx:55-61`) and gate the hold behind `useReducedMotionSafe`.

---

**[MED]**
- **Location:** `/practice` — `src/app/(app)/practice/practice-runner.tsx:187` (`<Card as="section" aria-live="polite">`)
- **What is wrong:** `aria-live="polite"` is placed on the entire question `Card`, which is keyed and fully remounted on every `nextQuestion()` (`practice-runner.tsx:186` `key={current.id}`). A screen reader will announce the entire card — stem + all four options + buttons — on every advance, and the reveal feedback is *also* a live region (`AnswerFeedback`'s `role="status"`, `answer-feedback.tsx:45`). The double live region plus whole-card re-announcement is noisy and can talk over the user. (runtime-verify) — confirmed structurally: the `key` forces remount and `aria-live` on the container means the new subtree's full text content is announced.
- **Correct fix:** Remove `aria-live="polite"` from the outer `Card` (`practice-runner.tsx:187`); the feedback Callout already carries `role="status"` for the only content that should be announced on change (correctness + explanation). If a "new question" announcement is desired, add a dedicated visually-hidden `aria-live="polite"` element that announces just "Question N, {topic}, {difficulty}".

---

Severity tally: 0 critical / 3 high / 3 med

---

I now have full ground truth. A few final confirmations on the timer behavior: the `(app)/exam` runner uses `setInterval` (line 136) which can drift, while `LearningExamRunner` uses recursive `setTimeout` (line 191). And I want to confirm there's no per-question flag/bookmark feature anywhere in either runner. The navigator in `(app)/exam` shows answered/unanswered/current state but no flag. The `LearningExamRunner` (mock/chapter) renders ALL questions in one long `<ol>` (line 348) with no navigator grid at all.

I have everything needed to write the audit.

## SURFACE 6: EXAM EXPERIENCE

### Checklist answers

**6.1 — Timer visibility / non-anxiety.** Partially. Two different runners ship two different timers:
- `/exam` (`ExamRunner`) renders the clock via `<Stat value={formatClock(remaining)} ... tone={lowTime ? 'default' : 'amber'} />` (`src/app/(app)/exam/exam-runner.tsx:185-189`). The tone logic is **inverted and there is no red/danger state near zero** — see finding below. It is visible (a large mono `text-2xl` Stat) but communicates urgency incorrectly.
- `/learn/mock/[paperId]` and `/learn/chapter/[sectionId]` (`LearningExamRunner`) render a sticky header clock that **does** turn red under 60s: `remaining <= 60 ? 'text-danger' : 'text-text'` (`src/modules/learning/components/exam-runner.tsx:332-339`). This one is correct and calm. So the behavior is inconsistent between the two exam surfaces.

**6.2 — Flag questions / navigator.** Split and incomplete:
- `/exam` (`ExamRunner`) HAS a real question navigator grid — a `<nav aria-label="Question navigator">` of 44x44 buttons colored by answered/current state with a sliding indigo indicator (`exam-runner.tsx:204-237`), plus Previous/Next. You can return to any question. **But there is NO flag/bookmark-for-review feature** anywhere — `aria-label` only encodes "answered/unanswered", never "flagged" (line 215).
- `/learn` mock + chapter (`LearningExamRunner`) has **NO navigator at all**: every question is dumped into one long `<ol>` (`src/modules/learning/components/exam-runner.tsx:348-372`). For a 100-question mock this is a single endless scroll with no jump, no flagging, no per-question position indicator beyond `N/N answered`.

**6.3 — "Where I lost marks" by-topic + drill weak areas.** By-topic breakdown YES; drill-from-results NO.
- Grade output carries a per-topic `breakdown` (`src/modules/practice/exam/grade.ts:94-102`) and both result UIs render it: `ExamResults` as labeled `ProgressBar`s (`exam-runner.tsx:335-348`), `LearningExamRunner` as a bullet list (`components/exam-runner.tsx:233-244`).
- **You cannot drill a weak topic from results.** `/exam`'s `ExamResults` has zero outbound links/CTAs (lines 300-428) — the learner is stranded after review. `LearningExamRunner` offers only a single "Back to your path" button (`components/exam-runner.tsx:245-247`). Neither links a weak topic to practice/tutor.

**6.4 — Mock realism (count / 65% / no-feedback / weightings).** Mostly accurate.
- Question count: mock defaults to 100, capped by availability — `Math.min(parsed.data.count ?? 100, available)` (`api/learning/mock-exam/route.ts:48`), matching the SOPEEC 100-MC paper.
- Pass mark: `PASS_MARK = 0.65` (`src/contracts/constants.ts:7`), threaded into mock grading via `pool.passMark` which is `PASS_MARK` (`data.ts:428`; grade route `mock-exam/grade/route.ts:63`). 65% is correct.
- No feedback until submit: enforced — server strips to `PublicQuestion` (`grade.ts:22-37`) and the client only holds public questions; answer key returns only post-submit. Correct.
- Weightings: `assembleMockExam` allocates by real per-section weights from `EXAM_WEIGHTINGS` (`weightings.ts:29-90`, `exam-assembly.ts:136-151`, `data.ts:416-419`). This is genuinely researched and accurate. **Caveat:** the duration model differs from the real 3-hour paper — mock uses `assembled * 108` seconds (`mock-exam/route.ts:59-60`) = 180 min only when exactly 100 questions are available; with a thinner verified bank the time silently shrinks proportionally, so it stops being a 3-hour simulation.

---

### Findings

**[HIGH] — Timer tone is inverted and never shows danger on the main exam simulator**
- **Location:** `/exam` route — `src/app/(app)/exam/exam-runner.tsx:167,185-189`; tone map `src/components/ui/stat.tsx:15-19`
- **What is wrong:** The clock Stat uses `tone={lowTime ? 'default' : 'amber'}` with `const lowTime = remaining <= 60;` (lines 167, 188). In `Stat`, `amber` → `text-accent` (indigo `#4f46e5`) and `default` → `text-text` (near-black `#16181d`) (stat.tsx:16-18). So with plenty of time the clock is indigo, and in the final 60 seconds it flips to plain near-black — the opposite of an urgency cue, and **it never turns red/`text-danger`**. The sibling runner does it right (`remaining <= 60 ? 'text-danger' : 'text-text'`, `components/exam-runner.tsx:335`).
- **Correct fix:** Stop overloading `Stat` for the countdown. Either (a) render the clock the way `LearningExamRunner` does — a `font-mono` span with `cn(..., remaining <= 60 ? 'text-danger' : 'text-text')` — or (b) add a `danger` tone to `Stat` (`danger: 'text-danger'`) and set `tone={lowTime ? 'danger' : 'default'}`. Keep size/weight constant (no flashing/scaling) so it stays non-anxiety-inducing per the brief.

**[HIGH] — Mock & chapter exams have no question navigator (single endless scroll, no jump, no flag)**
- **Location:** `/learn/mock/[paperId]` + `/learn/chapter/[sectionId]` — `src/modules/learning/components/exam-runner.tsx:348-372`
- **What is wrong:** All questions render in one flat list: `<ol className="flex flex-col gap-6">{q.map((question, qi) => ( ... <OptionGroup> ... ))}</ol>`. For a 100-question weighted mock this is a single scroll with no grid, no "jump to Q47," no current-position marker, and no way to flag-and-return. CLAUDE.md §5.5 explicitly requires a "question navigator" for the exam simulator; the mock — the most exam-like surface — lacks it entirely while the practice `/exam` route has one.
- **Correct fix:** Reuse the proven navigator from `src/app/(app)/exam/exam-runner.tsx:204-237` (the `<nav aria-label="Question navigator">` 44x44 grid + sliding `NAV_INDICATOR_LAYOUT_ID` indicator) in `LearningExamRunner`, paginating one question at a time like `ExamRunner` does. Extract that navigator into a shared component in `@/components/ui` so both runners stay in sync.

**[HIGH] — No "flag for review" on any exam**
- **Location:** both runners — navigator `src/app/(app)/exam/exam-runner.tsx:205-237` (states are only answered/current); mock list `src/modules/learning/components/exam-runner.tsx:348-372`
- **What is wrong:** The navigator button `aria-label={`Question ${i + 1}${isAnswered ? ', answered' : ', unanswered'}`}` (exam-runner.tsx:215) has only two states. There is no UI to mark a question "come back to this," which is standard in timed multiple-choice exams and a core part of real SOPEEC test-taking strategy.
- **Correct fix:** Add a `flagged: Set<string>` state to `ExamRunner`, a flag toggle in the question `Card` header (a `Button variant="ghost"` with a lucide `Flag` icon next to the `Question X of N` badge at line 242-247), and a third navigator visual state (e.g. `border-warning bg-warning-soft` using the `warning #d97706` token) with the flag count surfaced near the "Submit exam" affordance. Mirror it in `LearningExamRunner`'s navigator once 6.2 is addressed.

**[HIGH] — Results offer no path to drill weak topics; `/exam` results dead-end entirely**
- **Location:** `/exam` results `src/app/(app)/exam/exam-runner.tsx:300-428` (no links anywhere); mock/chapter results `src/modules/learning/components/exam-runner.tsx:245-247` (only "Back to your path")
- **What is wrong:** The by-topic breakdown identifies exactly where marks were lost — e.g. `<ProgressBar value={b.score * 100} gradient label={...}/>` per topic (exam-runner.tsx:337-347) — but those rows are inert text. After answer review the `ExamResults` component renders no CTA at all (a grep for `href`/`Link` in the file returns none), so the learner has no next action — a direct violation of the flow-engine principle (CLAUDE.md §6: the screen should always surface the single next best action).
- **Correct fix:** Make each weak topic row (`b.topicId`, `exam-runner.tsx:337`) a `Button asChild`/`Link` to a topic-targeted practice or tutor session (e.g. `/practice?topic=${b.topicId}` or `/learn/chapter/${...}`), surfacing it only when `b.score < result.passMark`. Add a bottom primary action to `ExamResults` ("Drill your weakest topic" → the lowest-scoring `breakdown` entry, fallback "Back to your path") so the screen is never a dead end.

**[MED] — Failing mock/chapter exams seed SRS, but the `/exam` simulator does not**
- **Location:** `src/app/api/practice/exam/grade/route.ts:72-97` vs. `src/app/api/learning/mock-exam/grade/route.ts:105` and `chapter-exam/grade/route.ts:111`
- **What is wrong:** Both learning grade routes call `if (!correct) await intakeReviewCard(...)`, feeding missed questions into spaced repetition. The practice `/exam` grade route only calls `persistExamSubmission` (line 79) and never `intakeReviewCard` and never `updateMastery` — so a student who fails the headline timed simulator gets a score but their misses are not scheduled for review and mastery is untouched. This is the same coherence gap the UX audit flagged for `recordPracticeAnswer`, present here on the exam path.
- **Correct fix:** In `api/practice/exam/grade/route.ts`, after grading (line 68), iterate `examQuestions`, and for each missed question call `intakeReviewCard(supabase, user.id, q.id, today, now)` and `updateMastery(...)`, matching the mock route's loop (`mock-exam/grade/route.ts:91-115`). Gate on `!parsed.data.isSample && isSupabaseConfigured` as the persistence block already does (line 72).

**[MED] — `/exam` countdown uses `setInterval`; tab-throttling/drift can make the 3-hour timer inaccurate (runtime-verify)**
- **Location:** `src/app/(app)/exam/exam-runner.tsx:130-138`
- **What is wrong:** `const id = setInterval(() => setRemaining((r) => r - 1), 1000);` counts ticks, not wall-clock time. Background-tab throttling and frame jank accumulate drift, so the displayed remaining time diverges from real elapsed time over a long exam. (The actual graded `durationSeconds` is computed correctly from `Date.now() - startRef.current` at line 82, so grading is safe — only the displayed clock drifts.) The `LearningExamRunner` has the same tick-based model (`components/exam-runner.tsx:191`).
- **Correct fix:** Drive the display from elapsed wall-clock: keep an `endsAt = startRef.current + config.durationSeconds*1000` and on each tick compute `remaining = Math.round((endsAt - Date.now())/1000)` rather than decrementing a counter. This self-corrects after any throttle and keeps the visible clock matched to the graded duration.

**[MED] — Mock duration silently shrinks below a 3-hour simulation when the verified bank is thin**
- **Location:** `src/app/api/learning/mock-exam/route.ts:48,59-60`
- **What is wrong:** `const total = Math.min(parsed.data.count ?? 100, available);` then `durationSeconds: assembly.assembled * 108`. If only, say, 40 verified questions exist for the paper, the learner gets a 40-question, 72-minute "mock" labeled as a full real-format paper, while the index page still advertises "100 questions · timed" (`learn/mock/page.tsx:48`). The simulation realism degrades silently and the copy becomes inaccurate.
- **Correct fix:** When `available < total`, surface it: pass the requested-vs-assembled gap (already available as `assembly.requested`/`assembly.assembled`, `exam-assembly.ts:128-130`) to the runner and show a `Callout tone="amber"` ("Showing N of 100 — verified bank still being seeded"), and fix the index copy to reflect the actual servable count rather than a hardcoded "100 questions".

Severity tally: 0 critical / 4 high / 3 med

---

I have everything I need. The earlier Grep for "tutor" in `src/components/**` missed because nav-config uses the iconKey `'tutor'` (lowercase, matched) but the href is `/tutor` and the Tutor label — my grep pattern was case-sensitive on `tutor|Tutor`. The nav-config DOES include Tutor in both desktop (`APP_NAV`) and mobile (`BOTTOM_NAV_PRIMARY`). 

Let me do one final verification: check whether the tutor route/page enforces ANY paywall (it does not, from what I've seen), and confirm there is no message-count UI in the chat. I've read the chat fully — no counter exists. Let me also double-check that the `(app)` layout's only gate is auth + onboarding (no tier gate), which I confirmed. 

Now I have all evidence. Producing the audit.

## SURFACE 7: ADAPTIVE TUTOR

### Checklist answers

**7.1 — Discoverability (in-lesson + global): YES, strongly.** The tutor is reachable from two distinct surfaces. (a) Global nav: `nav-config.ts` lists `{ label: 'Tutor', href: '/tutor', iconKey: 'tutor' }` in BOTH `APP_NAV` (desktop top bar, L40-45) and `BOTTOM_NAV_PRIMARY` (mobile thumb-zone bar, L62-67) — it is one of only four primaries, surviving the Hick's-Law cull. (b) In-lesson contextual entry: `lesson-runner.tsx` mounts `TutorSheet` at five "stuck moments" (L168, L294, L346, L397, L441) — e.g. "Stuck? Ask the Chief" appears specifically on a wrong practice answer (L167-176). The practice loop also surfaces it on a miss via `answer-feedback.tsx` L55-64 (`{!correct && topicId && <TutorSheet…>}`). The `TutorSheet` is a right-side slide-over (`tutor-sheet.tsx` L30-48) so the lesson stays mounted behind it — the learner keeps their place. Discoverability is the strongest part of this surface.

**7.2 — Context: YES, end to end.** The `TutorSheet` is handed `topicId={objectiveId}` (lesson-runner L168 etc.) and optionally `topicTitle` (L294). It forwards them to `TutorChat` as `initialTopicId` / `initialTopicTitle` (`tutor-sheet.tsx` L46). `TutorChat` pins `activeTopicId = initialTopicId ?? selected?.topicId` (`tutor-chat.tsx` L127) and POSTs `topicId` in the request body (L208-214). The API route (`route.ts` L45-67) then resolves the lesson via `loadObjectiveLesson(topicId)`, looks up the learner's mastery from the `mastery` table (L52-59), and builds `context.lessonContext = { title, sectionTitle, body, masteryScore }`. `prompts.ts renderLessonGrounding` (L62-77) injects the lesson body (sliced to 6000 chars) AND the mastery score into the system prompt for ZPD calibration (L64-67). The tutor genuinely knows the lesson and the learner's level. Gap: the in-page `/tutor` route is told the topic but NOT the specific question the learner just missed — only the objective body, not the failed question stem/their wrong selection — so the live tutor can't say "you picked B; here's why A is right" unless the learner re-types it.

**7.3 — Cap communication: NO — and worse, the cap is not enforced at all.** The daily cap is defined in `constants.ts` L80-86: `TUTOR_FAIR_USE = { free: { dailyMessages: 10 }, level_pass: { dailyMessages: 60 }, all_access: { dailyMessages: 400 }, corporate: { dailyMessages: 600 } }`. A repo-wide grep for `TUTOR_FAIR_USE` / `dailyMessages` across `src/**` returns ZERO references outside the constants file itself. The API route (`route.ts`) does no usage counting, no `tutor_sessions`/`tokensUsed` persistence, and never returns a 429. So there is neither a pre-emptive counter/quota UI in `tutor-chat.tsx` (I read it fully — no message-remaining indicator exists) NOR an after-the-fact "you've hit your limit" error. The cap is purely decorative.

**7.4 — Paywall: NO gating exists for the tutor.** `access.ts` exposes `loadAnyAccess()` and `loadAccessForCourse()`, and `UpgradeWall` exists — but neither is imported by the tutor page, the `TutorSheet`, the `TutorChat`, or `/api/tutor/route.ts` (grep for `UpgradeWall|loadAnyAccess|loadAccessForCourse` in `src/app/(app)/tutor/**` returns nothing). The `(app)` layout (`layout.tsx` L16-29) gates only on auth + onboarding completion — never on entitlement tier. CLAUDE.md §4.3/§5.3/§13 describes the tutor as a metered, per-tier fair-use feature (free = 10 msgs/day), implying free users get *limited* access rather than a hard wall — so a free-tier `UpgradeWall` block is arguably NOT wanted here. But the *intended* limit (the 10/day free cap) is entirely unimplemented, so free users currently get unlimited live Anthropic calls. The gating logic that DOES exist (`access-resolver.ts`) is correct and well-tested, but it is simply never wired to the tutor.

---

### Findings

**[CRITICAL] Per-tier daily message cap is defined but never enforced — unlimited free Anthropic spend**
- **Location:** `src/contracts/constants.ts` L80-86 (definition) + `src/app/api/tutor/route.ts` L25-111 (handler with no usage check). Grep: `TUTOR_FAIR_USE`/`dailyMessages` unused anywhere in `src/`.
- **What is wrong:** The contract declares `free: { dailyMessages: 10 }` etc.:
  `export const TUTOR_FAIR_USE = { free: { dailyMessages: 10 }, … } as const;` (constants.ts:81-86)
  but `route.ts` POST never counts messages, never reads the user's tier, never persists `tokensUsed` (the `done` event carries `tokensUsed` but the route discards it — it only `controller.enqueue`s frames, L78-80), and never returns 429. A free account can hammer the live Claude API without limit. CLAUDE.md §4.3, §13 and §13 ("AI cost — meter token usage per user; cap on lower tiers") make this a hard requirement. This is an unbounded cost/abuse hole and a spec violation.
- **Correct fix:** In `route.ts`, after `getCachedUser()`, resolve the user's tier (reuse `loadEntitlementSet`/the subscription tier), count today's tutor messages from a `tutor_sessions`/`tutor_messages` table (UTC-day window), compare against `TUTOR_FAIR_USE[tier].dailyMessages`, and when exceeded emit a terminal `error` SSE frame (`retryable: false`) with a quota message before opening the stream. Persist `tokensUsed` from the `done` event for metering.

**[CRITICAL] No cap counter/quota UI — the limit (once enforced) will surface only as a dead-end error**
- **Location:** `src/modules/tutor/components/tutor-chat.tsx` (entire component, L85-505 — no quota element); cap value `src/contracts/constants.ts` L81 (`free.dailyMessages: 10`).
- **What is wrong:** `TutorChat` renders a topic picker, a log, an input, and two banners (offline L351-376, error L378-400), but nothing communicates "X of 10 messages left today." Even after the cap is enforced (previous finding), a free user gets no warning approaching 10 and would hit a hard stop mid-conversation — a classic abandonment trigger (and it contradicts §3's goal-gradient / Zeigarnik "visible progress" principle). The only `error`-path UI is the generic fault `Callout` (L386 `<Callout tone="fault" role="alert">`) with a "Retry" button (L389-395) that would loop uselessly against a quota error.
- **Correct fix:** Have `/api/tutor` return remaining-quota in the `done` event (extend `TutorStreamEvent` `done` with `remaining?: number`), surface it in `TutorChat` as a subtle counter near the input (e.g. `text-micro text-text-muted` "8 of 10 today"), warn at the last 1-2 messages with `tone="neutral"` `Callout`, and on a quota `error` render a non-retryable upgrade prompt linking to `/pricing` instead of the looping "Retry" button.

**[HIGH] Tutor is entirely ungated by entitlement tier — free vs. paid access is undefined in code**
- **Location:** `src/app/(app)/layout.tsx` L16-29 (only auth+onboarding gates); `src/app/(app)/tutor/page.tsx` L22-40 (no access call); `src/modules/payments/access.ts` L16-23 (`loadAnyAccess` exists, unused by tutor).
- **What is wrong:** The `(app)` layout gates only on `getUser()` and `journey.onboardingComplete`:
  `if (!journey.onboardingComplete) redirect(journey.href);` (layout.tsx:27)
  No tier check anywhere on the tutor path. Combined with the unenforced cap, "free tier" is meaningless for the tutor — every signed-in user gets the full live instructor with no ceiling. The product model (§5.13, free→paid ladder; §4.3 per-tier caps) clearly intends differentiated access. The building blocks (`access.ts`, `access-resolver.ts`, `UpgradeWall`) are present and correct but never wired in.
- **Correct fix:** Decide the model explicitly and encode it: if free = limited (per §4.3's `free.dailyMessages: 10`), enforce the cap (finding 1) and label the tier in the UI; if any portion of the tutor is paid-only (e.g. live engine paid, offline coach free), call `loadAnyAccess()` in `route.ts` and downgrade free users to the offline-coach path (the infrastructure for that already exists in `service.ts` L72-92), optionally rendering `UpgradeWall` on the page for the live experience. Do not leave it ungated.

**[HIGH] In-lesson miss context is lost: the specific failed question/answer is not passed to the tutor**
- **Location:** `src/modules/learning/components/lesson-runner.tsx` L168 (`<TutorSheet topicId={objectiveId}>`); `src/modules/practice/components/answer-feedback.tsx` L56 (`<TutorSheet topicId={topicId} topicTitle={…}>`); `src/modules/tutor/components/tutor-sheet.tsx` L20-50 (only accepts `topicId`/`topicTitle`).
- **What is wrong:** When a learner misses a practice question and taps "Stuck? Ask the Chief" (lesson-runner L173 / answer-feedback L61), the only context handed across is the objective id/title. The question stem, the option they chose, and the correct option are NOT passed. `TutorSheet`'s props are just `{ topicId, topicTitle, children }` (tutor-sheet.tsx L20-28). The tutor opens with the generic empty-state "Ready when you are on <topic>" (tutor-chat.tsx L423-425) and the learner must re-explain what they got wrong — friction at the exact moment §4's "treat misses as information" and ZPD calibration should kick in automatically.
- **Correct fix:** Extend `TutorSheet` (and `TutorChat`) with an optional `seedMessage` / `missContext` prop (question stem + chosen-vs-correct option), pass it from `answer-feedback.tsx` and `lesson-runner.tsx`, and either pre-fill the input or auto-send it as the first user turn so the live tutor (which already injects `lessonContext`) can immediately address the specific misconception.

**[MED] `ChatBubble` design-token comments and styling reference the retired V1 "brass / warm-paper" theme**
- **Location:** `src/components/ui/chat.tsx` L38-46.
- **What is wrong:** The bubble comment says "warm-ink text on a light warm-paper surface… brass hairline (instrument-panel input feel)… raised paper" (L38-45), and the class uses `bg-surface-2` with `border-accent-line` for the learner bubble (L44). Per the V2 ground-truth, the theme is Indigo/Bright (`accent #4f46e5`); there is no brass/warm-paper. The classes still resolve (the tokens exist), but the comments are stale and mislead future maintainers about the intended look, and the learner bubble's `border-accent-line` (indigo 30% — accent-line maps to `--color-border-accent`) gives the *user's* message an accent-colored edge while the *instructor's* uses plain `border-border` (L45) — inverting the usual emphasis (you'd expect the instructor/AI turn to carry the accent).
- **Correct fix:** Update the L38-45 comment block to the V2 indigo language, and reconsider the border assignment — give the instructor bubble the `border-accent-line`/`bg-accent-soft` accent treatment (matching its avatar tile, which already uses `border-accent-line bg-accent-soft text-accent` at L31) and leave the learner bubble on neutral `border-border`/`bg-surface-2`.

**[MED] Live-stream "no tokens" fallback can silently swap a live answer for an unrelated offline drill (runtime-verify)**
- **Location:** `src/modules/tutor/components/tutor-chat.tsx` L281-289 (the `finally` block) + L148-173 (`runOfflineFallback`).
- **What is wrong:** If the stream opens cleanly but yields zero `token` events (e.g. a mid-flight drop after the `mode` frame, or a done-only frame), the `finally` block runs `runOfflineFallback(trimmed, assistantId, history)` (L287), which calls the deterministic offline coach. The offline coach grades against `findPosedQuestion(history)` / `pickQuestion(topicKey)` (offline-coach.ts L167, L96) — but a live-mode session has no posed sample-bank question, and for real class topics `activeTopicKey` is null (tutor-chat.tsx L128), so the coach falls back to `FALLBACK_QUESTION` = the boiler-safety MCQ (offline-coach.ts L85, L101). A learner who typed a thermodynamics question could thus get answered with an unrelated boiler drill plus the "Offline practice mode" banner (L351-376) — confusing in-context. The condition is plausible on flaky mobile networks.
- **Correct fix:** Before degrading in the `finally` path, distinguish "live mode but empty stream" from "fetch failed": when `mode === 'live'` and no tokens arrived, show a calm retry error ("The instructor didn't respond — retry") rather than silently injecting an offline drill, OR gate the offline fallback to only fire when `activeTopicKey != null` (a real sample-bank topic) so it never poses an off-topic boiler question for a topicId-only session. Code-level evidence: `activeTopicKey = initialTopicId ? null : (selected?.topicKey ?? null)` (L128) is null for every real class topic, guaranteeing the boiler `FALLBACK_QUESTION` in this path.

Severity tally: 2 critical / 2 high / 2 med

---

I now have everything I need. Let me note the readiness threshold confusion clearly: the dashboard uses `EXAM_READY_MASTERY = 80` for both the ring denominator and the flow engine "exam-ready", while the SOPEEC `PASS_MARK = 65` and `READINESS_TARGET = 65` and the `computeReadiness` instrument on `/learn` use 65. These are genuinely two different definitions of "exam-ready" shown to the same user on two surfaces. This is a real coherence defect.

I have enough to write the audit.

## SURFACE 8: ACCOUNT + DASHBOARD

### Checklist answers

**8.1 — Progress overview: is the readiness score visible and prominent, and is it the hero?**
Partially. On `/dashboard` the readiness figure appears as `plan.readinessPercent` inside `StudyPlanCard` ("X% to exam-ready" `ProgressRing`, `study-plan-card.tsx:20-24`), but it is *not* the hero — it sits in one of two side-by-side cards in a `lg:grid-cols-2` row (`dashboard/page.tsx:97-100`), below the analytics strip. The page's hero is `ClimbSummary` (overall-mastery `GaugeDial`, `dashboard/page.tsx:104`). Critically, **there is deliberately no "next best action" CTA on `/dashboard`** — the comment at `dashboard/page.tsx:71-73` states the single next step lives only on `/learn`. So the flow-engine "next best action" intent (CLAUDE.md §6: "The dashboard's primary button is always this action") is *not* honored on this Progress page; `nextAction` is computed in `data.ts:249` and discarded by the page. The score is visible but neither prominent-as-hero nor paired with the prescribed primary action.

**8.2 — Subscription status: is the plan and renewal date clear?**
No. `/billing` is a pure redirect to `/account` (`billing/page.tsx:11-18`). On `/account`, billing is reduced to three booleans passed to `MyCourses` (`account/page.tsx:97-105`): `configured / hasCustomer / hasSubscription`. The UI never shows **which tier** the user is on (Free / Level Pass / All-Access / Corporate) nor **when it renews** — `getBillingStatus` reads the subscriptions rows but discards `tier` and `current_period_end` (`portal.ts:51-60`; the row type at `entitlements.ts:20-24` *has* `tier` and `current_period_end`, and the webhook stores `current_period_end` at `stripe/webhook/route.ts:44`). The user only sees a generic "Manage / cancel subscription" button that opens the Stripe portal (`my-courses.tsx:233-250`). Plan name and renewal date are only viewable by leaving the app for Stripe's hosted portal.

**8.3 — Exam date: can it be entered/edited, and is it actually used?**
Yes to entry/edit, partially to use. Entry: onboarding `saveTargetClass` (`actions.ts:147-175`) and edit via `AccountForm` exam-date `<Input type="date">` (`account-form.tsx:38`) → `updateProfile` writes `exam_date` (`actions.ts:225-238`), validated by `examDateSchema` (`schemas.ts:35-39`). Consumption: it drives the countdown (`study-plan.ts:34-47`, surfaced in `StudyPlanCard:26-30`), the topics/day pacing (`study-plan.ts:76-80`), and the flow engine's "exam soon" branches (`resolver.ts:27-31, 58-81`). **But the live `daysUntilExam` is computed against a UTC epoch while "today" is local** (`data.ts:220-225` uses `Date.parse(\`${today}T00:00:00Z\`)`), an off-by-one risk near midnight in western Canadian timezones (runtime-verify). There is **no exam countdown on `/learn` or any always-visible chrome** — it lives only on the secondary `/dashboard` Progress page, undercutting the "exam-countdown nudge" intent (CLAUDE.md §2, §5.2).

**8.4 — Settings: are preferences accessible?**
Mostly missing. There is **no `/settings` route** (route inventory confirmed: only academy, account, billing, curriculum, dashboard, exam, learn, practice, review, tutor). `/account` exposes only: full name, display name, exam date, goal (`account-form.tsx:34-41`), course management + drop (`my-courses.tsx`), and the Stripe portal. **Missing entirely:** notification/email preferences (despite CLAUDE.md §2 lifecycle/exam-countdown email), locale/language toggle (despite "bilingual-ready EN/FR" §2/§5.18), a reduced-motion preference (only OS `prefers-reduced-motion` is honored — no in-app toggle), timezone, password change, and account deletion (PIPEDA-relevant, §5.19). Email is read-only with the hint "managed by your sign-in" (`account-form.tsx:34`) but no link to actually change it.

---

### Findings

**[HIGH] Two conflicting definitions of "exam-ready" shown to the same learner**
- **Location:** `/dashboard` → `src/modules/dashboard/study-plan.ts:62-66` and `src/modules/dashboard/components/study-plan-card.tsx:20-24`, vs. `/learn` → `src/modules/learning/readiness.ts:132-177` + `src/modules/learning/bands.ts:14-17`.
- **What is wrong:** The dashboard ring computes readiness against an **80%** bar: `Math.min(100, Math.round((averageMastery / EXAM_READY_MASTERY) * 100))` with `EXAM_READY_MASTERY = 80` (`constants.ts:27`). The Class Home readiness instrument uses the **SOPEEC 65% line** — `READINESS_TARGET = 65` (`bands.ts:15`, `PASS_MARK = 0.65` `constants.ts:7`) plus a gated "2 timed mocks ≥70%" green light (`readiness.ts:11-12,143`). The same learner therefore sees a *lower* "% to exam-ready" on `/dashboard` than on `/learn`, and the dashboard can declare "exam-ready" purely on average mastery with **zero mock requirement**, contradicting the rigorous instrument. This is a direct coherence break flagged as the kind of thing the honesty engine should prevent.
- **Correct fix:** Have `getDashboardData` (`data.ts`) call `computeReadiness` from `@/modules/learning` (already the single source for `/learn`, `learning/data.ts:310`) and pass its `score` + `ready` into `StudyPlanCard`, replacing the `averageMastery / EXAM_READY_MASTERY` calc in `buildStudyPlan`. One readiness number across both surfaces.

**[HIGH] Subscription tier and renewal date are never shown in-app**
- **Location:** `/account` → `src/modules/payments/portal.ts:37-61`; consumed at `src/app/(app)/account/page.tsx:97-105` and rendered by `src/modules/academy/components/my-courses.tsx:192-251`.
- **What is wrong:** `getBillingStatus` deliberately collapses subscriptions to booleans — `hasSubscription: rows.length > 0, hasCustomer: Boolean(withCustomer)` (`portal.ts:55-59`) — discarding `tier` and `current_period_end` that the row already carries (`entitlements.ts:20-24`). The account UI shows only "Manage your plan… cancel — securely through Stripe" (`my-courses.tsx:236-237`). A user cannot answer "what plan am I on and when does it renew?" without leaving for Stripe. This fails CLAUDE.md §5.13's expectation of clear plan state and the §3 clarity bar.
- **Correct fix:** Extend `BillingStatus` with `tier: SubscriptionTier` (via `effectiveTier` from `entitlements.ts:50`) and `renewsAt: string | null` (from `current_period_end`), surface them in `ManageSubscriptionButton` as a labeled summary (e.g. "All-Access — renews Jul 14, 2026") above the manage button. Use the `text-body`/`text-text-secondary` tokens already used at `my-courses.tsx:236`.

**[HIGH] Flow-engine "next best action" is computed but never rendered on the dashboard**
- **Location:** `/dashboard` → `src/app/(app)/dashboard/page.tsx:71-73` (intentional omission); action computed at `src/modules/dashboard/data.ts:249` (`nextAction: resolveNextAction(learnerState)`).
- **What is wrong:** `DashboardData.nextAction` is built on every load but the page comment removes the CTA — "No 'next best action' here: this is the SECONDARY Progress view". CLAUDE.md §6/§12 require "the dashboard's primary button is always this action." The computed `NextBestActionButton`-ready `NextAction` is dead data on this surface, and a user landing on Progress has *no* primary action — every link (gauges → `/tutor`, weak areas → `/practice`, study-plan message text) is secondary, violating Hick's "one primary action per screen" (§3).
- **Correct fix:** Either (a) render `<NextBestActionButton action={data.nextAction} />` (`src/components/ui/next-best-action-button.tsx:26`) in the header of `dashboard/page.tsx` near line 69, or (b) if the product truly wants no CTA here, stop computing `nextAction` in `data.ts:249` and drop it from `DashboardData` to remove the contradiction with the brief. Decide one; the current state is half-implemented.

**[MED] No exam countdown anywhere except the secondary Progress page**
- **Location:** countdown lives only in `src/modules/dashboard/components/study-plan-card.tsx:26-30` on `/dashboard`; `/learn` (the daily home) and the nav shell have none.
- **What is wrong:** The exam date is the strongest goal-gradient/urgency signal (CLAUDE.md §2 "exam-countdown nudges", §5.2 "countdown"), yet it is buried on the page the user is told *not* to treat as home (`dashboard/page.tsx:53-55`). On the actual daily home `/learn` there is no countdown, so a learner with an exam in 9 days gets no ambient urgency cue.
- **Correct fix:** Surface `computeCountdown` (`study-plan.ts:34`) as a compact chip on `/learn` (Class Home header) and/or in `AppShell` chrome when `daysUntilExam !== null && !isPast`. Reuse the existing `Stat`/`Badge` `tone="amber"` token already used at `study-plan-card.tsx:11`.

**[MED] `daysUntilExam` mixes UTC and local time — off-by-one near midnight (runtime-verify)**
- **Location:** `src/modules/dashboard/data.ts:220-225`.
- **What is wrong:** `today` is local (`todayIso` uses `getFullYear/getMonth/getDate`, `data.ts:54-58`) but the diff parses it as UTC midnight: `Date.parse(\`${profile.examDate}T00:00:00Z\`) - Date.parse(\`${today}T00:00:00Z\`)`. In western Canada (UTC−7/−8, the target market) a session just before local midnight can yield a day count off by one, flipping "Tomorrow"/"Today" and the §6 `isExamSoon` boundary at the 30-day edge. `study-plan.ts` `computeCountdown` avoids this by going through `dayDiff` (`streak.ts:39`) — the inconsistency is only in `data.ts`. (runtime-verify: depends on wall-clock TZ at request time; code path above predicts it.)
- **Correct fix:** Replace the inline arithmetic in `data.ts:220-225` with the shared `dayDiff(today, profile.examDate)` from `./streak` (already imported transitively via study-plan) so both `daysUntilExam` and the countdown use one timezone-stable calculation.

**[MED] No account deletion, password change, notification, locale, or reduced-motion controls**
- **Location:** `/account` → `src/modules/auth/components/account-form.tsx:34-41`; no `/settings` route exists (confirmed route inventory).
- **What is wrong:** The only editable fields are name/display-name/exam-date/goal. There is no way to change password, change email (the field is `disabled readOnly`, `account-form.tsx:34`), delete the account (PIPEDA, CLAUDE.md §5.19), set notification/email-frequency preferences (despite lifecycle email §2), choose locale (despite "bilingual-ready" §2/§5.18), or set an in-app reduced-motion preference (only OS-level `prefers-reduced-motion` is honored). For a paid product this is a thin settings surface.
- **Correct fix:** Add a "Settings" card on `/account` (or a `/settings` route) with: a password-change action (Supabase `auth.updateUser`), notification-preference toggles persisted to `profiles`, a locale select wired to the planned i18n, an in-app "Reduce motion" toggle persisted and read by `useReducedMotionSafe` (`src/lib/motion/use-reduced-motion-safe.ts`), and a confirmed account-deletion action. Prioritize password change + deletion for launch (compliance).

**[MED] AnalyticsStrip "Overall mastery" uses `tone="amber"` unconditionally — reads as a warning at high mastery**
- **Location:** `src/modules/dashboard/components/analytics-strip.tsx:16-20`.
- **What is wrong:** `<Stat value={`${...averageMastery}%`} label="Overall mastery" tone="amber" />` is hard-coded amber regardless of value. Per the design tokens amber = `--color-warning` ("needs work"), so a learner at 92% overall mastery sees their headline stat painted warning-amber, contradicting the success/emerald semantics used for mastery elsewhere (e.g. `bestExamScore` flips to `tone="live"` at ≥65, same file line 31; gauge "good" zone is `#059669`). This muddies the honesty/affect signal on the most prominent number in the strip.
- **Correct fix:** Make the tone value-driven like the adjacent best-sim stat: `tone={learnerState.averageMastery >= EXAM_READY_MASTERY ? 'live' : learnerState.averageMastery >= WEAK_TOPIC_MASTERY ? 'amber' : 'default'}`, reusing the shared `masteryTone`/threshold contracts already imported in `weak-areas.tsx:3` and `mastery.ts:2`.

Severity tally: 0 critical / 3 high / 4 med

---

Confirmed: `label` and `micro` are 11px (small text), `body-sm` 14px, `eyebrow` 12px. All these are well under the 18px/14px-bold "large text" threshold, so the 4.5:1 requirement applies. The muted-on-surface-2 pairing at 11-14px fails. I now have everything to produce the final audit.

## SURFACE 9: ACCESSIBILITY

### Checklist answers

**9.1 — Tab order logical / positive tabIndex?** PASS. Grep of `tabIndex` across `src` returns only `-1` (skip-link target `<main>` in app-shell.tsx:46 and (marketing)/layout.tsx:11; decoy honeypot fields in referral-form.tsx:88 and email-capture-form.tsx:76) and the roving `0`/`-1` in option-button.tsx:144,150. No positive tabIndex anywhere — no manual tab-order overrides. DOM order matches reading order in every layout (logo → nav → actions → main → footer). The OptionGroup implements a correct WAI-ARIA roving-tabindex radiogroup (option-button.tsx:131-196). No issues.

**9.2 — Visible :focus-visible ring on all interactive elements?** MOSTLY PASS, with gaps. A global ring exists: globals.css:146-150 `:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; }`. Component-level `focus-visible:ring-2` is present on Button (button.tsx:23), OptionButton (option-button.tsx:22), Input (input.tsx:43), Dialog close (dialog.tsx:74), Select/Dropdown/Tabs/Accordion/Chip triggers, AccountMenu trigger (account-menu.tsx:39), MobileNav toggle (mobile-nav.tsx:34), BottomNav tiles (`focus-visible:ring-inset` bottom-nav.tsx:34), Breadcrumb links (breadcrumb.tsx:32), ReportProblem (report-problem.tsx:57,91), SkipLink (skip-link.tsx:16). MISSING component-level ring (rely only on the global outline, never an explicit ring): Footer links (footer.tsx:10-21), MarketingHeader nav links (marketing-header.tsx:35), MarketingHeader logo (marketing-header.tsx:23), NavBar logo + nav links (nav-bar.tsx:36,52), MobileNav marketing links (mobile-nav.tsx:53). These still receive the global 2px indigo outline so they are not unfocusable — but they lack the offset ring the rest of the system uses, and the global ring's contrast on the translucent header background is unverified (see findings).

**9.3 — Color contrast (computed from V2 tokens).** Body ink passes easily: `text` #16181d on #ffffff ≈ 17.8:1, on bg #f7f8fb ≈ 17.0:1; `text-secondary` #44495a on white ≈ 9.0:1. FAILURES at the muted tier: `text-muted` #6b7280 on `surface-2` #eef1f6 ≈ **4.12:1** (fails 4.5:1 for normal text — used at 11-14px in curriculum-map.tsx:48-50, lesson-runner.tsx:205); `text-muted` #6b7280 on page `bg` #f7f8fb ≈ **4.43:1** (marginally fails 4.5:1 — footer.tsx:8, breadcrumb.tsx:23, many caption/`text-label` usages); `warning` #d97706 on `warning-soft`/white ≈ **3.45:1** (fails 4.5:1, used as 11px badge text in badge.tsx:19). `success` #059669 on white ≈ 3.9:1 (fails 4.5:1 as small text, badge.tsx:16). These muted/colored small-text pairings are the only contrast problems; all primary and secondary text passes.

**9.4 — Icon-only buttons labeled?** PASS. Every icon-only control carries an accessible name: AccountMenu trigger `aria-label="Account menu"` (account-menu.tsx:38); MobileNav toggle `aria-label={open ? 'Close menu' : 'Open menu'}` (mobile-nav.tsx:32); Dialog close `aria-label="Close"` (dialog.tsx:73); ReportProblem trigger has visible text + Flag icon `aria-hidden` (report-problem.tsx:57-60). BottomNav tiles and NavBar links all carry visible text labels next to their `aria-hidden` icons (bottom-nav.tsx:85-86, nav-bar.tsx:64). The tutor toggle is supplied by callers via `asChild` (tutor-sheet.tsx:31) — its label depends on the caller's child, not auditable here (runtime-verify). No unlabeled icon-only buttons found in the audited set.

**9.5 — Screen reader: alt text / labeled inputs / announced errors?** MOSTLY PASS. (a) Images: there are NO `<img>`, `next/image`, or `alt=` anywhere in `src` (grep returns zero) — all graphics are inline SVG (gauge/rings) correctly exposed as `role="meter"`/`role="img"` with aria-labels (gauge-dial.tsx:114-119, progress-ring.tsx:56) or `aria-hidden` decorative. No missing alt text. (b) Form inputs: `Input` programmatically associates label via `htmlFor`/`id` + `aria-describedby`/`aria-invalid` (input.tsx:29-47); ReportProblem's `<textarea>` is wrapped in a `<label>` (report-problem.tsx:82-94). (c) Errors are announced via `role="alert"`/`role="status"`/`aria-live="polite"` in ~50 sites (Callout, state.tsx:44/101, tutor-chat.tsx:386/406, forms). One gap: see finding on Input — its `error` text is rendered in an `aria-describedby` target but that paragraph is not itself a live region, so an error appearing AFTER initial render is not auto-announced.

**9.6 — Skip link?** PASS. `<SkipLink/>` is the first focusable element in BOTH layouts — (marketing)/layout.tsx:7 and AppShell app-shell.tsx:42 — targeting `<main id="main" tabIndex={-1}>` (layout.tsx:11, app-shell.tsx:44-48). It is `sr-only` until focused, then `focus:not-sr-only` reveals it top-left (skip-link.tsx:16). Correct WCAG 2.4.1 implementation. (Note: the `(auth)` onboarding layout was not in scope; verify it carries one too.)

**9.7 — prefers-reduced-motion respected globally and per-animation?** PASS. Two layers: (1) Global CSS kill-switch globals.css:189-198 forces `animation-duration`/`transition-duration: .001ms !important` + `animation-iteration-count:1` + `scroll-behavior:auto` on `*`. (2) JS gating via `useReducedMotionSafe` (use-reduced-motion-safe.ts:17, matchMedia) consumed in Button (button.tsx:68,84), OptionButton (option-button.tsx:63), NavBar/BottomNav indicators (nav-bar.tsx:58, bottom-nav.tsx:79,104 → `layoutId` set undefined under reduce, killing the slide), tutor-chat, onboarding steps, plus the `reduce()`/`INSTANT` helpers and internal gating in `useCountUp`. Fully covered on both CSS-utility and Framer paths.

---

### Findings

**[HIGH] Muted caption text fails WCAG AA contrast on light surfaces**
- **Location:** Design tokens globals.css:23 (`--ink-3: #6b7280`), :17 (`--surface-sunk: #eef1f6`), :15 (`--bg-page: #f7f8fb`); applied as small text in `(app)/learn/curriculum-map.tsx:48-50`, `modules/learning/components/lesson-runner.tsx:205`, footer.tsx:8, breadcrumb.tsx:23, and ~94 `text-text-muted` sites.
- **What is wrong:** `text-muted` #6b7280 yields ≈4.12:1 on `surface-2` #eef1f6 and ≈4.43:1 on page bg #f7f8fb — both below the 4.5:1 floor for normal-size text, and these tokens are used at 11-14px (`text-label` 11px globals/tailwind L86, `text-body-sm` 14px). Example, curriculum-map.tsx:48 `available: 'bg-surface-2 text-text-muted'`. The token comment "muted text / captions — AA on white" (globals.css:23) is only true on pure #ffffff (≈4.83:1), not on the surface-2/page-bg backgrounds it is actually paired with.
- **Correct fix:** Darken `--ink-3` from `#6b7280` to approximately `#5b6270` (≈5.0:1 on surface-2, ≈5.4:1 on bg) in globals.css:23. This is a single-token change that lifts every muted caption above 4.5:1 with no component edits. Alternatively, forbid `text-text-muted` on `bg-surface-2`/`bg-surface-3` and use `text-text-secondary` (#44495a, ≈7.4:1 on surface-2) for status labels like those in curriculum-map.tsx:48-50.

**[HIGH] Toaster forces `theme="dark"` against a light-only design system**
- **Location:** `(marketing)` + `(app)` (mounted globally in app/layout.tsx:60); component src/components/ui/toast.tsx:13.
- **What is wrong:** `<SonnerToaster theme="dark" .../>` (toast.tsx:13) tells sonner to apply its dark base styling, but the app declares `color-scheme: light` only (globals.css:103, layout.tsx:52) and the custom `classNames` paint light surfaces (`bg-surface-2` #eef1f6, `text-text` #16181d — toast.tsx:18). sonner's `theme="dark"` sets light default text on the container; combined with the light surface override this produces an unpredictable mixed light/dark toast where sonner's own un-overridden elements (e.g. close button, default text color variables) are styled for a dark background. This is a contrast hazard for transient error/success announcements (runtime-verify the close-button glyph and any non-overridden text).
- **Correct fix:** Change toast.tsx:13 to `theme="light"` to match `color-scheme: light`. The existing `classNames` already supply the light instrument-panel styling, so the dark base only fights them.

**[MED] Public header/footer links lack the component focus ring used everywhere else**
- **Location:** `(marketing)` routes — footer.tsx:10-21, marketing-header.tsx:23,35, nav-bar.tsx:36,52, mobile-nav.tsx:53.
- **What is wrong:** These links carry only `hover:` styles, e.g. footer.tsx:10 `<Link href="/courses" className="hover:text-text">` and marketing-header.tsx:35 `className="... hover:text-text"` — no `focus-visible:ring-2`. They fall back to the global `:focus-visible { outline: 2px solid var(--color-accent) }` (globals.css:146), but that 2px indigo outline sits directly on the translucent header `bg-[rgba(247,248,251,0.85)]` (marketing-header.tsx:18) with no `ring-offset`, so the ring can blend into adjacent text/borders and is visually weaker than the offset ring every other interactive element uses (runtime-verify the keyboard-focus visibility on the sticky translucent header).
- **Correct fix:** Append the shared focus utility to these links: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg` (the exact string already used in breadcrumb.tsx:32 and nav links elsewhere). Apply to footer.tsx:10-21, marketing-header.tsx:23/35, nav-bar.tsx:36/52, mobile-nav.tsx:53.

**[MED] Colored small text in Badge fails AA on its soft backgrounds**
- **Location:** Badge component src/components/ui/badge.tsx:16,19 (`live`/`amber`/`fault`/`partial` tones), rendered at `text-label` 11px (badge.tsx:11).
- **What is wrong:** `partial: '... text-warning'` (badge.tsx:19) puts `warning` #d97706 (≈3.45:1 on white / on `warning-soft`) and `live: '... text-success'` (badge.tsx:16) puts `success` #059669 (≈3.9:1) as 11px text — both below 4.5:1 for normal text. The component comment claims "Status is conveyed by TEXT, never color alone (WCAG)" (badge.tsx:6-8), which addresses use-of-color (1.4.1) but not the text-contrast requirement (1.4.3).
- **Correct fix:** For badge text, use the darker on-surface variants rather than the mid-saturation accent hues — e.g. introduce `--color-warning-text`/`--color-success-text` tokens (~#b45309 amber-700 ≈ 4.7:1, ~#047857 emerald-700 ≈ 4.6:1 on the soft fills) and reference those in badge.tsx:16,19 instead of `text-warning`/`text-success`. The border/fill stay as-is.

**[MED] Input error message is described but not announced when it appears post-render**
- **Location:** All forms using `Input` with the `error` prop; component src/components/ui/input.tsx:54-58.
- **What is wrong:** The error paragraph `<p id={errorId} className="text-label text-danger">{error}</p>` (input.tsx:55-57) is wired via `aria-describedby` (input.tsx:40) so a screen reader reads it when focus enters the field, and `aria-invalid` is set (input.tsx:39). But the paragraph is not a live region, so a validation error that renders AFTER the user has left the field (e.g. server-side validation result) is not automatically announced. Server-action error Callouts elsewhere correctly use `role="alert"` (login-form.tsx:38, report-problem.tsx:96); the inline Input error does not.
- **Correct fix:** Add `role="alert"` (or `aria-live="assertive"`) to the error `<p>` at input.tsx:55 so a newly-appearing field error is announced immediately. The hint `<p>` (input.tsx:50) should remain a non-live `role="status"`/plain paragraph.

Severity tally: 0 critical / 2 high / 3 med

---

I now have a complete picture. Let me verify one more critical detail: the Dialog/Sheet animation only has enter (`data-[state=open]:animate-fade`) but no exit animation, and the `animate-fade` keyframe is a fade+translateY(6px) — which doesn't "slide" for a side sheet. Let me also confirm the gauge-dial useEffect oddity (both branches call `target.set(pct)`) and check `tooltip.tsx` and `popover.tsx` briefly are consistent. I have enough. Let me also verify the `restDelta` concern and reduced-motion handling of the spring-driven SVG (whether the global CSS rule actually neutralizes Framer springs — it does NOT, since Framer uses requestAnimationFrame/JS, not CSS transitions).

This is the key runtime insight: the global `prefers-reduced-motion` CSS rule (globals.css L189-198) only neutralizes CSS `animation`/`transition`. It does NOT stop Framer Motion's JS-driven springs/tweens. So every Framer consumer must gate via `useReducedMotionSafe` — which they do — but the brief's claim that "both CSS-utility and Framer paths covered" by the CSS rule is misleading. I have all I need.

## SURFACE 10: ANIMATION AND MOTION INVENTORY

### Full animation catalog

| # | Surface / component | What animates | Trigger | Technique | Easing (spring vs tween) | Duration | Cite |
|---|---|---|---|---|---|---|---|
| 1 | `Button` (all CTAs app-wide) | scale 0.97 on tap, y −1 on hover | pointer/tap | Framer `whileTap`/`whileHover` | spring (Framer defaults) | — | `button.tsx:86` |
| 2 | `OptionButton` (every quiz/diagnostic answer) | scale 0.99 on tap | tap | Framer `whileTap` | spring (Framer default) | — | `option-button.tsx:69` |
| 3 | `OptionButton` color/border/shadow wash | border, bg, shadow on select/reveal | state change | CSS `transition-[...]` | tween `ease-standard` | `duration-med` 220ms | `option-button.tsx:22` |
| 4 | `GaugeDial` arc + needle | dashoffset + needle rotate sweep to value | mount / value change | Framer `useSpring`+`useTransform` | spring **stiffness 120 / damping 16** | — | `gauge-dial.tsx:68,75,76` |
| 5 | `GaugeDial` numeral | count-up to value | mount / value change | RAF (`useCountUp`) | ease-out cubic | 600ms | `gauge-dial.tsx:82`, `use-count-up.ts:33` |
| 6 | `ProgressRing` arc | dashoffset sweep | mount / value change | Framer `useSpring`+`useTransform` | spring **120 / 16** | — | `progress-ring.tsx:46,50` |
| 7 | `ProgressRing` numeral | count-up | mount / value | RAF | ease-out cubic | 600ms | `progress-ring.tsx:52` |
| 8 | `ProgressBar` fill | width | value change | CSS `transition-[width]` | tween `ease-standard` | `duration-slow` 420ms | `progress-bar.tsx:30` |
| 9 | `Skeleton` | shimmer sweep `translateX` | always (loading) | CSS `@keyframes shimmer` + `animate-shimmer` | linear | 1.6s infinite | `skeleton.tsx:20`, `tailwind.config.ts:145` |
| 10 | `TypingIndicator` dots | 3 dots bob, staggered | streaming | CSS `@keyframes bob` + `animate-bob` | `ease-in-out` | 1.2s infinite, delays .18/.36s | `chat.tsx:67-74` |
| 11 | `LessonRunner` chunk/phase swap | opacity + y (rise 10→0 in, −8 out) | phase/chunk change | Framer `AnimatePresence` + `chunkTransition` | tween EASE | in 0.42s / out 0.22s | `lesson-runner.tsx:271,527` |
| 12 | `AnswerCheckmark` | SVG path draws + opacity | correct answer mount | Framer `checkDraw` variant | tween EASE | pathLength 0.24s / opacity 0.08s | `answer-checkmark.tsx:45`, `motion.ts:105` |
| 13 | `AnswerFeedback` panel | opacity + y settle | reveal | Framer `feedback` variant | correct → SPRING (260/24); wrong → tween 0.22s | — / 220ms | `answer-feedback.tsx:35-41`, `motion.ts:98` |
| 14 | `NavBar` active indicator | indigo pill slides between links | route change | Framer `layoutId` + `navIndicator` | spring **380 / 32** | — | `nav-bar.tsx:57-62` |
| 15 | `BottomNav` active indicator | indigo bar slides between tiles | route change | Framer `layoutId` + `navIndicator` | spring 380 / 32 | — | `bottom-nav.tsx:78-83,103-108` |
| 16 | `TutorChat` messages | opacity + y8→0 rise on send/receive | message append | Framer `messageMotion` | tween EASE | `DURATION.base` 0.22s | `tutor-chat.tsx:80-83,439-444` |
| 17 | `TutorChat` container/banners/log | staggered fade-rise (`listContainer`/`listItem`) | mount, banner appear | Framer variants | tween EASE | item 0.42s, stagger .06 | `tutor-chat.tsx:311,403,487` |
| 18 | `StepShell` section + children | fade-rise + stagger (`stepVariants`/`itemVariants`) | step mount | Framer variants | tween EASE | 0.42 / 0.36s | `step-shell.tsx:64-117` |
| 19 | `StepShell` progress rail | width 0→pct% | step change | Framer `motion.div` | tween **`[0.2,0.6,0.2,1]`** | 0.5s | `step-shell.tsx:89-93` |
| 20 | `OnboardingFlow` step swap | cross-fade/rise (via StepShell variants) | phase change | Framer `AnimatePresence mode="wait"` | tween EASE | per step | `onboarding-flow.tsx:157` |
| 21 | `CalibrateStep` question swap | opacity + x24→0 in, x−24 out (slide) | next question | Framer `AnimatePresence` | tween **`[0.2,0.6,0.2,1]`** | 0.28s | `calibrate-step.tsx:113-119` |
| 22 | `CalibrateStep` microcopy | fade-rise | answer reveal | Framer | tween (`itemVariants`) | — | `calibrate-step.tsx:150-162` |
| 23 | `ClassDateStep` class tiles | tap scale 0.99 + stagger-in | tap / mount | Framer | spring/tween | — | `class-date-step.tsx:97-98` |
| 24 | `ClassDateStep` date reveal | opacity + height 0→auto | class selected | Framer `AnimatePresence` | tween **`[0.2,0.6,0.2,1]`** | 0.3s | `class-date-step.tsx:117-124` |
| 25 | `PersonaStep` cards | tap scale 0.99 | tap | Framer | spring | — | `persona-step.tsx:73` |
| 26 | `AnalyzingStep` gauge + checkpoints | gauge spring-in, gauge sweep 0→74, checkpoints fade/x-slide | timed beat | Framer | spring **200 / 22** + tweens | 0.3s tweens; timers 250/700/1400/2200ms | `analyzing-step.tsx:35,59-101` |
| 27 | `PathViz` (onboarding peak) | route path draws + milestone markers pop | mount | Framer `pathLength` + per-marker spring | path tween **`[0.4,0,0.2,1]`**; markers spring **260 / 18** | path 1.6s, markers staggered | `path-viz.tsx:68-91` |
| 28 | `RevealStep` sections + gate↔paywall | fade/rise; AnimatePresence swap | mount / account created | Framer | tween (inline) | — | `reveal-step.tsx:67,161-167,237-241` |
| 29 | `ExamRunner` answer-review cards | opacity + y8→0 | done phase mount | Framer (inline variant) | tween (no ease specified → Framer default) | 0.22s | `exam-runner.tsx:256-263` |
| 30 | `Dialog`/`SheetContent` | fade+translateY(6px) on open | open | CSS `data-[state=open]:animate-fade` | tween `var(--ease)` | 0.42s | `dialog.tsx:28,48,64` |
| 31 | `Accordion` chevron + content | chevron rotate 90°, content fade | open/close | CSS `transition-transform` + `animate-fade` | tween | `duration-med` / 0.42s | `accordion.tsx:47,64` |
| 32 | `Tooltip`/`Popover`/`Select`/`Dropdown` | fade on open | open | CSS `animate-fade` | tween | 0.42s | `tooltip.tsx:27`, `popover.tsx:28`, `select.tsx:51`, `dropdown-menu.tsx:28` |
| 33 | `LoadingState` spinner | rotate | loading | CSS `animate-spin` | linear | infinite | `state.tsx:45` |

---

### 10.A — What currently animates and how

A coherent shared layer (`components/ui/motion.ts`) defines one ease (`[0.2,0.8,0.2,1]`), one spring (260/24), one stagger (0.06), and named variants (tap/press, optionSelect, feedback, checkDraw, page/chunk, list, milestone, navIndicator). Most surfaces consume it correctly: buttons press/lift, options press, lesson chunks cross-fade (`chunkTransition`), chat messages rise in, nav indicators slide via shared `layoutId`, the checkmark draws, the gauge/ring sweep with a count-up readout, skeletons shimmer, and the typing dots bob. Onboarding has its own parallel layer (`onboarding/.../motion.ts`) and the `PathViz` "route draws itself" is the signature peak. All Framer consumers gate on `useReducedMotionSafe` and the CSS-utility paths are caught by the global reduced-motion rule (globals.css L189-198).

### 10.B — What SHOULD animate but does not (jarring/abrupt state changes)

1. **`OptionButton` selection has no motion settle** — the shared `optionSelect` variant (`motion.ts:88`, tap scale 0.99 + selected settle) is defined but never imported anywhere; the button only does a raw CSS color/border wash (`option-button.tsx:22`). The "lock-in" feel the design system designed is dead code.
2. **`Dialog`/`Sheet` has no exit animation** — `dialog.tsx:28,48,64` apply `data-[state=open]:animate-fade` only on open; on close the overlay and panel vanish instantly (hard pop). Used by `TutorSheet` (`tutor-sheet.tsx`) and the mobile More sheet (`bottom-nav.tsx:113`).
3. **Side `Sheet` (left/right) never animates at all** — `sideClasses.left`/`.right` (`dialog.tsx:49-50`) have no `animate-fade`, unlike `bottom` (L48). `TutorSheet` uses `side="right"` (`tutor-sheet.tsx:33`) so "Ask the Chief" hard-cuts onto screen despite the docstring claiming it "slides up."
4. **`ExamRunner` is entirely un-animated for the test-taking flow** — the active paper, the per-question selection, and the loading→active→done phase transitions have no `AnimatePresence`; only the answer-review cards fade in (`exam-runner.tsx:256-263`). Submitting and landing on the result screen is a hard swap.
5. **`LessonRunner` empty/terminal states swap hard** — the `!hasContent` branch returns outside `AnimatePresence` (`lesson-runner.tsx:286`); the orient→teach→done flow animates but the empty-state and "objective complete" can pop in without the chunk transition.

### 10.C — What animates but feels wrong (config-level)

1. **Gauge/ring spring is off-spec and over-damped/slow** — `gauge-dial.tsx:68` and `progress-ring.tsx:46` use `{ stiffness: 120, damping: 16 }`, NOT the documented `gaugeSpring`/`SPRING` (`260 / 24`, `motion.ts:43,151`). At 120/16 the dial sweep is markedly slower and lazier than every other spring in the app — the brand-signature instrument feels sluggish and inconsistent with the milestone pops and nav slide (both 260+).
2. **Three onboarding files use the wrong (V1) ease** — `step-shell.tsx:93`, `class-date-step.tsx:124`, `calibrate-step.tsx:119` hard-code `ease: [0.2, 0.6, 0.2, 1]` instead of the V2 `EASE = [0.2, 0.8, 0.2, 1]`. The onboarding rail/question-slide decelerate on a subtly different curve than the rest of the journey (StepShell's own `stepVariants` use the correct EASE) — a visible coherence break in the highest-stakes funnel.
3. **`AnalyzingStep` gauge spring is a third unique value** — `analyzing-step.tsx:62` uses `{ stiffness: 200, damping: 22 }`, yet another bespoke spring; the same screen renders a `GaugeDial` running at 120/16, so two springs fight on one beat.
4. **`PathViz` path uses a non-system Material ease** — `path-viz.tsx:77` draws the route with `[0.4, 0, 0.2, 1]` (Material standard), not the app EASE; the marker springs are 260/**18** (`path-viz.tsx:90`), a fourth damping value. The signature animation is built on three off-system constants.
5. **`useCountUp` 600ms can outrun the gauge spring** — the readout uses a fixed 600ms ease-out (`use-count-up.ts:14`) while the arc rides a 120/16 spring with overshoot; they are not phase-locked, so the number can finish while the needle is still settling (runtime-verify) — code evidence: independent timing sources (RAF tween vs `useSpring`) with no shared transition.

### 10.D — Raw CSS transitions where Framer / a shared variant should be used

1. **`OptionButton` select feedback** — `option-button.tsx:22` does the chosen/correct/wrong wash via CSS `transition-[color,background-color,border-color,box-shadow]`; the purpose-built Framer `optionSelect` variant exists and is unused. This is the single most-touched interactive element (every diagnostic/practice/exam answer); it should consume the shared variant for a consistent settle.
2. **`ProgressBar` width** — `progress-bar.tsx:30` animates width with CSS `transition-[width] duration-slow`; the radial `ProgressRing` next to it springs via Framer. Two progress indicators in the same dashboards animate on different physics. A shared spring (or both CSS) would unify them.
3. **`Dialog`/`Sheet` open/close** — `dialog.tsx` relies entirely on `animate-fade` (enter-only, no exit, no slide for sides). For a thumb-zone slide-over (`TutorSheet`), a Framer `AnimatePresence` with x/y slide variants is the right tool and is what the design language implies.
4. **Onboarding pace/class tiles border wash** — `reveal-step.tsx:290` and `class-date-step.tsx:101` use ad-hoc `transition-[border-color,background-color]`; these are the same "selectable card" pattern as OptionButton and should share one selection variant rather than three hand-rolled CSS transitions.

### 10.E — Animations that communicate nothing (decorative-only)

1. **`Button` hover lift (y −1)** — `button.tsx:86`. A 1px rise is below perceptual threshold for "elevation/affordance"; it conveys no state and is sub-pixel on standard DPI (runtime-verify). The press scale (0.97) and the CSS shadow/color change already carry the feedback. Either make it meaningful (the design token `liftHover` is y −2) or drop it.
2. **`AnalyzingStep` is a staged, partly-fake beat** — `analyzing-step.tsx:33-36` hard-codes `setGauge(74)` and a fixed 2200ms minimum with scripted checkpoints. The gauge sweep and checkpoint resolution animate but the "74%" and the per-step timing are not derived from the just-computed real `RevealData` (the reveal is computed synchronously in the parent, `onboarding-flow.tsx:92-102`); the motion theatrically implies computation that already happened. Borderline decorative — it communicates "we're working" rather than real progress.
3. **`milestonePop` is defined but unused** — `motion.ts:153`. Dead motion API (no consumer); not decorative-on-screen but decorative-in-code (dead weight in the shared language). `PathViz` re-implements its own marker pop instead of using it.

---

### Findings

**[HIGH]**
- **Location:** `(app)` dashboards + onboarding reveal — `src/components/ui/gauge-dial.tsx:68` and `src/components/ui/progress-ring.tsx:46`
- **What is wrong:** The brand-signature dial and ring run a non-system, over-damped spring: `const spring = useSpring(target, { stiffness: 120, damping: 16, restDelta: 0.1 });`. The documented and exported value is `gaugeSpring`/`SPRING = { type: 'spring', stiffness: 260, damping: 24 }` (`motion.ts:43,151`). The instrument sweeps noticeably slower/lazier than every other spring (nav 380/32, milestone 260/24) — the centerpiece feels sluggish (runtime-verify; code evidence: stiffness 120 vs 260 elsewhere).
- **Correct fix:** Import `gaugeSpring` from `@/components/ui` and pass it to both `useSpring` calls: `useSpring(target, { ...gaugeSpring, restDelta: 0.1 })`. This also collapses the duplicated literal into the single source of truth.

**[HIGH]**
- **Location:** Onboarding funnel — `src/modules/onboarding/components/step-shell.tsx:93`, `steps/calibrate-step.tsx:119`, `steps/class-date-step.tsx:124`
- **What is wrong:** All three hard-code the stale V1 ease, e.g. `transition={{ duration: 0.28, ease: [0.2, 0.6, 0.2, 1] }}` (calibrate-step:119). The V2 system ease is `[0.2, 0.8, 0.2, 1]` (`globals.css:85`, `motion.ts:30`), which `stepVariants` in the very same shell already use. The progress rail and question-slide decelerate on a different curve than the rest of the app — a visible inconsistency in the conversion-critical flow.
- **Correct fix:** Replace each inline `[0.2, 0.6, 0.2, 1]` with the imported `EASE` from `'../motion'` (already in scope in these files), or `ease: EASE`.

**[MED]**
- **Location:** All quiz answers (practice/exam/diagnostic) — `src/components/ui/option-button.tsx:22,69`; unused variant at `src/components/ui/motion.ts:88`
- **What is wrong:** The select/reveal feedback is a raw CSS wash (`transition-[color,background-color,border-color,box-shadow] duration-med`) and the only Framer motion is `whileTap: { scale: 0.99 }`. The purpose-built `optionSelect` variant (idle/selected/tap with the design's settle) is exported but imported nowhere — dead code, and the "lock-in" settle the design intended never happens.
- **Correct fix:** Drive `OptionButton` with the shared `optionSelect` variant (`animate={visual === 'selected' ? 'selected' : 'idle'}`, `whileTap="tap"`, `variants={reduced ? reduce(optionSelect) : optionSelect}`), gated by `useReducedMotionSafe` as it already is.

**[MED]**
- **Location:** "Ask the Chief" slide-over + all modal sheets — `src/components/ui/dialog.tsx:28,48,49,50,64`; consumed at `src/modules/tutor/components/tutor-sheet.tsx:33`
- **What is wrong:** Enter-only animation and the side variants have none. `sideClasses.left`/`.right` (L49-50) carry no `animate-fade`; only `bottom` (L48) does. There is no close/exit animation on any variant (`data-[state=open]:animate-fade` fires on open only). The right-side TutorSheet hard-cuts in and out, contradicting the docstring "slides up on open" (`tutor-sheet.tsx` / `dialog.tsx:11`). The `fade` keyframe is `translateY(6px)` (`globals.css:158`), which is not even a horizontal slide for a side panel.
- **Correct fix:** Add a slide keyframe pair (e.g. `slide-in-right`/`slide-out-right` translateX) in `tailwind.config.ts` keyframes/animation, apply `data-[state=open]:animate-slide-in-right data-[state=closed]:animate-slide-out-right` to `sideClasses.right` (and matching left/bottom), or render the Sheet content through Framer `AnimatePresence` with x/y slide variants. Add `data-[state=closed]:` exit utilities to the overlay (L28) and center content.

**[MED]**
- **Location:** `(app)` exam simulator — `src/modules/learning/components/exam-runner.tsx` (whole active/submitting/done flow; only L256-263 animates)
- **What is wrong:** The timed paper, option selection, and phase transitions (loading → active → submitting → done at L195-218) have no transition; only the post-grade review cards fade in. Landing on the pass/fail result is a hard swap, and the review-card variant at L256-261 omits an ease (`{ duration: 0.22 }`), falling back to Framer's default rather than `EASE`.
- **Correct fix:** Wrap the phase render in `AnimatePresence mode="wait"` with `chunkTransition` (imported from `@/components/ui`, as `lesson-runner.tsx` does at L271/527), and add `ease: EASE` to the review-card variant; gate with `reduce()`.

**[MED]**
- **Location:** Onboarding analyzing beat + PathViz — `src/modules/onboarding/components/steps/analyzing-step.tsx:62`, `components/path-viz.tsx:77,90`
- **What is wrong:** Three more bespoke physics constants outside the system: AnalyzingStep gauge `{ stiffness: 200, damping: 22 }` (L62) while the `GaugeDial` it renders runs 120/16; PathViz path ease `[0.4, 0, 0.2, 1]` (L77, Material, not app EASE) and marker spring `{ stiffness: 260, damping: 18 }` (L90, damping ≠ 24). The peak moment is built on non-system values, so its feel drifts from the rest of the journey.
- **Correct fix:** Use `SPRING` (260/24) for the AnalyzingStep wrapper and PathViz markers; use the system `EASE` (or a documented, exported draw-ease constant) for the path `pathLength` transition. Import from `../motion`.

**[MED]**
- **Location:** Global CTA — `src/components/ui/button.tsx:86`
- **What is wrong:** `whileHover: { y: -1 }` — a 1px hover lift that is perceptually negligible (and sub-pixel at 1x DPI), communicating no affordance beyond what the existing `hover:bg`/`hover:shadow-accent` CSS already convey (runtime-verify; code evidence: 1px vs the system literal `liftHover = { y: -2 }` at `motion.ts:81`).
- **Correct fix:** Either align to the system token (`whileHover: liftHover` → y −2) for a perceptible lift, or remove the y-lift and keep the press scale + CSS shadow, which already signal interactivity.

Severity tally: 0 critical / 2 high / 5 med

---

The marketing homepage, pricing, blog, and founder pages are NOT `force-dynamic` (static/ISR), so no blank flash from data there. Only `courses/*` is dynamic — and it has a `loading.tsx`. I now have a complete, verified picture. Producing the audit.

## SURFACE 11: PERFORMANCE PERCEPTION

### Checklist answers

**11.1 — Blank flash on load (FOUC) / route loading coverage.**
Font loading is correct: all three families load via `next/font/google` with `display: 'swap'` (`src/app/layout.tsx:14-26`) and CSS-var injection on `<html>` (`layout.tsx:57`). next/font self-hosts and emits `font-display: swap` + preload, so no FOUT-to-blank gap and no layout-shift from a late `<link>`. No FOIT.
Route loading.tsx coverage: the six `loading.tsx` files all render `LoadingState` (a spinner). In App Router a segment's `loading.tsx` also wraps every nested child without its own — so `(app)/loading.tsx` (`src/app/(app)/loading.tsx`) does cover dashboard, academy, practice, review, curriculum, tutor, account, exam. **Routes with NO loading state where one is warranted:** the `(marketing)` group has no root `loading.tsx`; only `courses/` and `blog/` do. The marketing home, `pricing`, and `founder` pages are static/ISR (no `dynamic = 'force-dynamic'` — confirmed via grep), so no blank-data flash there. `courses/page.tsx:19` and its `[slug]` children are `force-dynamic` and ARE covered by `courses/loading.tsx`. Net: **no uncovered dynamic route.** The real gap is the *quality* of the fallback (spinner, not skeleton) — see 11.2.

**11.2 — Spinner where a skeleton should be.** Yes — this is the dominant issue. A `Skeleton` component exists (`src/components/ui/skeleton.tsx`) with a shimmer sweep, but **it is used by zero loading.tsx files.** Every route fallback uses `LoadingState`, which renders a spinning `Loader2` (`src/components/ui/state.tsx:45`). Listed in findings below (F1).

**11.3 — Operations > 300ms without visual feedback.**
- Checkout redirect (`checkout-button.tsx:49`, `checkout-with-promo.tsx:61`): has `loading` state — but `Button`'s `loading` prop shows NO spinner (see F2). Friction, not silent.
- Exam grade (`exam-runner.tsx:94`): `setGrading(true)` and `loading={grading}` on submit buttons — same weak `loading` rendering (F2). No spinner during the network grade.
- Tutor stream start (`tutor-chat.tsx:204`): handled well — pending assistant bubble shows `<TypingIndicator/>` (`tutor-chat.tsx:447`), send button flips to "Sending…" and disables (`tutor-chat.tsx:473-474`). Good.
- Email submit (`email-capture-form.tsx:37`): handled well — button text flips to "Submitting…" and disables (`email-capture-form.tsx:81-83`). Good.
- Sign-in / sign-up / magic-link / report (`SubmitButton` via `useFormStatus`): `pending` is wired, but again routes through `Button loading` with no spinner and **no label change** (F2/F3).
- Account creation at funnel end (`onboarding-flow.tsx:118`, the heaviest action: admin `createUser` + sign-in + profile write + baseline mastery): `accountPending` is passed to the button's `loading` (`reveal-step.tsx:221`) — weak rendering only (F2).
- Stripe portal redirect (`my-courses.tsx:216`): `loading` state, weak rendering (F2).

**11.4 — UI not responding instantly to input (no optimistic / no immediate disabled/pressed state).**
- Practice "Check answer" (`practice-runner.tsx:101-124`): genuinely optimistic — reveals instantly, fires `recordPracticeAnswer` without awaiting (comment at 114-115). Correct.
- Review rating (`review-runner.tsx:135-155`): advances instantly, persists fire-and-forget. Correct.
- Drop course (`my-courses.tsx:130-146`): uses `useTransition` + `loading={pending}`, then `window.location.reload()` (F4 — full reload, not optimistic removal).
- Buttons have `whileTap: { scale: 0.97 }` press feedback (`button.tsx:86`) — instant tactile response except when `disabled || loading` (then no press transform, by design).
- The systemic gap: fetch-driven CTAs set a `loading` boolean that the `Button` renders as a mere opacity dim — input is "accepted" but the acknowledgement is near-invisible (F2).

---

### Findings

**[HIGH]**
**Location:** All six route fallbacks — `src/app/(app)/loading.tsx:7`, `src/app/(marketing)/courses/loading.tsx:7`, `src/app/(marketing)/blog/loading.tsx:13`, `src/app/(marketing)/blog/[slug]/loading.tsx:13`, `src/app/(app)/learn/[objectiveId]/loading.tsx:7`, `src/app/(app)/learn/chapter/loading.tsx:7` — all rendering `LoadingState` from `src/components/ui/state.tsx:42-48`.
**What is wrong:** Every route-transition fallback is a centered spinner, not a layout-preserving skeleton. `LoadingState` renders `<Loader2 className="h-7 w-7 animate-spin text-accent" />` (`state.tsx:45`). A spinner discards the page's structure, so the content "pops in" with a layout jump and the user gets no sense of what is loading — the opposite of perceived-performance best practice, and a contradiction of the project's own intent: `skeleton.tsx:5-9` says it exists "to preserve layout/perceived performance," yet it is referenced by no `loading.tsx` (a `Skeleton` import appears in none of the six files). The blog/article fallbacks even reserve `min-h-[50vh]` of empty centered space (`blog/loading.tsx:12`, `blog/[slug]/loading.tsx:11`) that the real content will not match, guaranteeing a reflow.
**Correct fix:** Replace the spinner fallbacks with `Skeleton`-composed layouts that mirror each route's real shell. For `courses/loading.tsx`, render a grid of card-shaped `<Skeleton className="h-48 rounded-lg" />` matching the `sm:grid-cols-2 lg:grid-cols-3` grid in `courses/page.tsx:69`. For `blog/[slug]/loading.tsx`, render a title bar + paragraph lines (`<Skeleton className="h-10 w-2/3" />`, several `<Skeleton className="h-4 w-full" />`). For `learn/[objectiveId]` and `learn/chapter`, skeleton the question card + option rows. Keep `LoadingState` only for the generic `(app)/loading.tsx` shell where structure is unknown. Wrap the skeleton group in `role="status" aria-busy` with an sr-only label, per `skeleton.tsx:8-9`.

**[HIGH]**
**Location:** `src/components/ui/button.tsx:54-99` (the `loading` prop), consumed by `checkout-button.tsx:75`, `checkout-with-promo.tsx:90`, `exam-runner.tsx:191,279`, `my-courses.tsx:176,243`, `reveal-step.tsx:221`, and `submit-button.tsx:13`.
**What is wrong:** `Button`'s `loading` prop has no visible spinner and does not alter the label. It only sets `aria-busy` and folds into `disabled`:

```
const isDisabled = disabled || loading;           // button.tsx:81
...
<motion.button aria-busy={loading || undefined} disabled={isDisabled} ...>
  {children}                                       // button.tsx:92-97 — children rendered unchanged
```

The only visual signal of "working" is `disabled:opacity-50` from `buttonVariants` (`button.tsx:23`) — a faint dim. There is no global CSS that turns `[aria-busy]` into a spinner (confirmed: no `aria-busy`/`loading` rule in `globals.css`). So on the Stripe checkout redirect (a real network round-trip in `checkout-button.tsx:52`), the exam grade POST (`exam-runner.tsx:99`), and the heavy funnel account-creation action (`onboarding-flow.tsx:136`), the user clicks a button that just dims slightly and otherwise looks identical — high risk of a double-click or "did it work?" abandonment on the highest-stakes actions (payment, exam submit, signup).
**Correct fix:** Make `loading` render a spinner inside the button. In `button.tsx`, when `loading` is true prepend `<Loader2 className="h-4 w-4 animate-spin" aria-hidden />` before `children` (Lucide `Loader2` is already a dependency, used in `state.tsx:2`); optionally hide the label text behind the spinner. The `animate-spin` is auto-neutralized by the global reduced-motion rule, and `aria-busy` already covers the SR path. This single component change fixes every CTA listed above at once.

**[MED]**
**Location:** `src/modules/auth/components/login-form.tsx:71-96`, `signup-form.tsx:40-58`, and `submit-button.tsx:10-17`.
**What is wrong:** The auth submit buttons rely solely on the `useFormStatus` `pending` flag fed into the same weak `Button loading` (`submit-button.tsx:13`). Sign-in (`signInWithPassword`, `auth/actions.ts:56-74`) is a Supabase auth round-trip that is routinely >300ms; the only feedback is the faint dim from F2, and unlike `email-capture-form.tsx:82` and `tutor-chat.tsx:474` (which swap the label to "Submitting…"/"Sending…"), the auth and report buttons keep their static label ("Sign in", "Create account", "Send report"). On a slow network the form looks inert.
**Correct fix:** This is largely resolved by the F2 spinner change. Additionally, mirror the label-swap pattern already used elsewhere: in `SubmitButton`, render `pending ? 'Signing in…' : children` (pass a `pendingLabel` prop), matching `email-capture-form.tsx:82` so the acknowledgement is unmistakable.

**[MED]**
**Location:** `src/modules/academy/components/my-courses.tsx:130-146` (`DropCourseButton.confirmDrop`).
**What is wrong:** After a successful `dropCourse`, the component calls `window.location.reload()` (`my-courses.tsx:141`):

```
toast.success(res.message);
setOpen(false);
// The server action revalidated /account; refresh to reflect the change.
window.location.reload();
```

A full hard reload to reflect a single removed row throws away the optimistic feel — the screen blanks and re-fetches everything, which on the `(app)` shell will flash the `(app)/loading.tsx` spinner. The server action already calls `revalidatePath('/account')` (`academy/actions.ts:56`), so a client refresh is redundant and heavy.
**Correct fix:** Replace `window.location.reload()` with `router.refresh()` (Next `useRouter` from `next/navigation`), which re-fetches the RSC payload in place without a full document reload or blank flash. Better still, optimistically remove the dropped course from a local copy of `courses` inside the `startTransition` before the await, then reconcile with `router.refresh()`.

**[MED]** (runtime-verify)
**Location:** `src/modules/onboarding/components/steps/analyzing-step.tsx:33-36`.
**What is wrong:** The "Building your path…" beat runs a fixed-duration animation (`setTimeout(() => onDone(), 2200)` at line 36) regardless of whether the real diagnostic write has finished. The file's own doc (lines 8-13) claims it waits for "both the work AND a minimum beat," but in the redesigned anonymous-first flow the diagnostic is computed client-side (`onboarding-flow.tsx:86-103`) and the DB write is deferred to end-of-funnel account creation — so this step does no async work; it is a pure 2.2s artificial delay. That is a deliberate perceived-pacing choice, but on a fast device it adds latency the user can feel. Code evidence that it is unconditional: the timers fire on mount with no gating on any promise. Confirm the perceived feel on-device.
**Correct fix:** If the intent is honest pacing, shorten the floor (e.g. 1200ms) and ensure it never blocks longer than the slowest real work; if there is no real async work at this step, drop it to a brief 600-800ms beat. Reduced-motion already short-circuits to immediate `onDone()` (line 28), which is correct.

Severity tally: 0 critical / 2 high / 3 med

---

Confirmed: the tutor page (Surface 7) loads `loadObjectiveLesson` + `loadTutorTopicOptions` but performs NO `loadAccessForCourse`/`UpgradeWall` gate, while the structurally-identical `/learn/mock` page DOES — verifying Surface 7's "ungated" finding as a genuine cross-surface inconsistency (mock vs tutor entitlement). I have enough verified ground truth. Producing the addendum.

## COMPLETENESS & CROSS-CUTTING ADDENDUM

The 11 surface audits are individually strong, but they leave whole routes unexamined, lean on ~30 code-predicted claims that need a running build to confirm, and (because each agent saw only its own surface) miss a set of contradictions that are only visible across surfaces. Verified findings below; line numbers are from files I read this session.

---

### (A) Coverage gaps to close

**A1 — Three live routes were never audited as their own surface.**
The route inventory (`my-ai-project/src/app/**/page.tsx`) contains three shipped pages that no section covers:
- **Public marketing lesson preview** — `src/app/(marketing)/courses/[slug]/lessons/[lessonSlug]/page.tsx`. This is `dynamic = 'force-dynamic'` (line 20), renders full lesson `body` markdown with `remarkMath`+`rehypeKatex` (lines 86-91), and is *distinct* from the in-app `/learn/[objectiveId]` lesson that Surface 4 audited. It inherits all of Surface 4's gaps (KaTeX overflow, content-density) **plus** SEO concerns none of the sections touched (it sets canonical/OG metadata at lines 33-43). Surface 11 also misjudged it: it claimed "no uncovered dynamic route," but this `force-dynamic` page has **no `loading.tsx`** in its segment chain under `courses/[slug]/lessons/` (only `courses/loading.tsx` exists at the `courses` segment, which does *not* wrap the deeper `[slug]/lessons/[lessonSlug]` route as a sibling-level fallback). Verify and add a skeleton.
- **`/academy` (My Academy)** — `src/app/(app)/academy/page.tsx` + `academy-home.tsx`. This is the post-login landing for multi-class learners (redirects single-class users straight to class home, lines 22-23). The multi-class card grid (`academy-home.tsx:19-49`) was never assessed for the dashboard/readiness checklist (8.x) even though it is the *first* authenticated screen many users hit.
- **`/learn/mock` index** — `src/app/(app)/learn/mock/page.tsx`. Surface 6 audited the mock *runner* but not this index/paywall gate. It is the one learning surface that DOES enforce entitlement via `UpgradeWall` (lines 15-23) — directly relevant to Surface 7's "tutor is ungated" finding (see C1).

**A2 — Surface 2 (2.3) left the `(auth)` onboarding skip-link / a11y question open.** Surface 9 (9.6) explicitly deferred: "the `(auth)` onboarding layout was not in scope; verify it carries [a skip link] too." I confirmed `src/app/(auth)/layout.tsx` (read in full) has **no `<SkipLink/>` and no `<main id>`** — it wraps children in `<main className="flex min-h-dvh ...">` (line 6) with no skip target id. So the entire onboarding funnel and login/signup pages ship **without a skip link**, a WCAG 2.4.1 gap that Surface 9 marked PASS for the app/marketing shells but never closed for `(auth)`. Promote this to a HIGH a11y finding.

**A3 — No section audited the `ReportProblem` feedback flow as a surface.** It appears on the marketing lesson (`courses/[slug]/lessons/[lessonSlug]/page.tsx:103`) and is referenced in Surfaces 9/11 only incidentally (focus ring, `role="alert"`). Its own UX — does a learner get confirmation, is the textarea labeled, does submission have >300ms feedback — is unverified end to end.

**A4 — B2B/employer dashboard, admin, notes/flashcards, referral, and lifecycle email (CLAUDE.md §5 items 10, 14, 16, 17 and §2 referral/email) have no route at all.** The route inventory has no `/admin`, `/team`, `/notes`, `/referral`. The audits never flagged these as *missing features* because each agent only saw routes that exist. If these are out of v1 scope that is fine, but the completeness view should state explicitly that five brief-mandated surfaces are absent so it is a deliberate decision, not an oversight.

**A5 — Vague/under-answered checklist items inside existing sections:**
- **Surface 7, 7.4 (paywall)** hedges ("arguably NOT wanted here… the *intended* limit is unimplemented") without resolving what the correct behavior is. It needs a definite answer tied to A1's finding that `/learn/mock` *does* gate — see C1.
- **Surface 9, 9.4** marks icon-only tutor toggle "runtime-verify (label depends on caller's child)" but never checked the actual callers. The callers are `lesson-runner.tsx` and `answer-feedback.tsx` (per Surface 7); their child text is auditable statically and should be closed, not deferred.
- **Surface 3, 3.5** and **Surface 5, 5.1** both describe the practice topic picker but neither states whether the marketing `syllabus-tree.tsx` "Paper/topic/lesson" labels (Surface 3, 3.1) match the picker's "unit" label — a coverage seam between two agents (see C2).

---

### (B) Runtime-verification checklist

Each item is a claim asserted from code that requires a running build, a real viewport, a screen reader, or a network condition to confirm. Numbered with exact how-to.

1. **`max-w-sm` crushes the onboarding reveal/plan grids (Surface 1 CRITICAL, Surface 2).** Confirmed in code: `(auth)/layout.tsx:14` wraps all children in `<div className="w-full max-w-sm">` and there is no `onboarding/layout.tsx`. *How-to:* run the app, open `/onboarding`, complete to the reveal paywall (and visit `/onboarding/plan`), at viewport 1440px inspect the `lg:grid-cols-3` plan grid (`reveal-step.tsx:255`, `plan/page.tsx:79`) — confirm all three PlanCards stack in a ≤384px column and the `lg:` variant never triggers.

2. **KaTeX horizontal overflow on mobile (Surface 4 HIGH) — now on TWO surfaces.** *How-to:* at 375px width, open both an in-app lesson `/learn/[objectiveId]` and a public lesson `/courses/[slug]/lessons/[lessonSlug]` containing display math (e.g. `$$t = \frac{PD}{2Sw + P} + 0.005D + e$$`). Confirm the `.katex-display` block pushes page-level horizontal scroll on both. Both render math with no overflow wrapper (`lesson-runner.tsx:62`; marketing `page.tsx:88`), so the fix (global `.katex-display { overflow-x:auto }`) must be verified on both routes, not just the in-app one Surface 4 named.

3. **Footer / marketing-header link focus rings on the translucent sticky header (Surface 9 MED).** *How-to:* keyboard-Tab through the marketing header and footer; confirm the global 2px indigo outline is visible against `bg-[rgba(247,248,251,0.85)]` and isn't swallowed by adjacent text. Verify footer link tap-target height at 375px (Surface 1 MED claims <44px from bare `<Link>` with no `py`).

4. **Muted text contrast (Surface 9 HIGH).** *How-to:* use a contrast checker (or axe DevTools) on rendered `text-text-muted` at 11-14px over `bg-surface-2` and page `bg` — e.g. `curriculum-map.tsx:48-50`, `academy-home.tsx:39` ("Exam target:" is `text-text-muted` at `text-label` 11px, a newly-found instance on the un-audited `/academy` surface). Confirm the ~4.1-4.4:1 computed failure.

5. **Toaster `theme="dark"` on a light app (Surface 9 HIGH).** *How-to:* trigger a toast (e.g. drop a course → `toast.success`, `my-courses.tsx`) and inspect the close-button glyph and any non-overridden sonner text for light-on-light contrast.

6. **`Button loading` shows no spinner (Surface 11 HIGH).** *How-to:* throttle network, click Stripe checkout / exam-submit / funnel account-create; confirm the button only dims (`disabled:opacity-50`) with no spinner and no label change. This is the single highest-leverage runtime check — it affects payment, exam submit, and signup simultaneously.

7. **Spinner-not-skeleton fallbacks + reflow (Surface 11 HIGH).** *How-to:* throttle to Slow 3G, navigate to `/courses`, `/blog/[slug]`, `/learn/[objectiveId]`; confirm `LoadingState` spinner appears then content "pops" with a layout jump (blog fallbacks reserve `min-h-[50vh]` that won't match real content).

8. **Timer tone inverted on `/exam` (Surface 6 HIGH).** *How-to:* start `/exam`, let it run to <60s; confirm the clock flips from indigo (`amber`→`text-accent`) to near-black (`default`→`text-text`) and never turns red — opposite of the sibling `LearningExamRunner` which goes `text-danger`.

9. **`setInterval` timer drift (Surface 6 MED).** *How-to:* start `/exam`, background the tab ~2 min, return; compare displayed remaining time against wall clock — confirm drift in the *display* (grading uses `Date.now()` so the score stays correct).

10. **`daysUntilExam` UTC/local off-by-one (Surface 8 MED).** *How-to:* set machine TZ to America/Edmonton, set an exam date, load `/dashboard` just before local midnight; confirm the day count flips vs. `computeCountdown` (which uses `dayDiff`).

11. **Gauge/ring spring feels sluggish vs. nav (Surface 10 HIGH).** *How-to:* trigger a gauge value change (answer a practice question) and a nav route change in the same session; confirm the dial (stiffness 120) settles visibly slower than the nav pill (380) and milestone pops (260).

12. **Onboarding ease inconsistency (Surface 10 HIGH).** *How-to:* record the onboarding step-rail/question-slide and a `/learn` chunk transition; confirm the deceleration curve differs (`[0.2,0.6,0.2,1]` vs `[0.2,0.8,0.2,1]`).

13. **Dialog/Sheet has no exit + side sheets don't slide (Surface 10 MED).** *How-to:* open and **close** the TutorSheet (`side="right"`) and the mobile More sheet; confirm hard-cut on close and no horizontal slide on open.

14. **Practice double live-region announces whole card (Surface 5 MED).** *How-to:* with VoiceOver/NVDA, advance through practice questions; confirm the entire card (stem + 4 options) is re-announced on each `key`-driven remount, on top of the feedback `role="status"`.

15. **Tutor offline-fallback swaps in an unrelated boiler drill (Surface 7 MED).** *How-to:* open `/tutor?topic=<a thermodynamics objectiveId>`, send a message, then kill the network mid-stream after the `mode` frame; confirm the offline coach poses the `FALLBACK_QUESTION` (boiler-safety) for a thermodynamics session.

16. **`AnalyzingStep` is a fixed 2.2s artificial delay (Surface 11 MED, Surface 1 noted hardcoded `74`).** *How-to:* on a fast device, time the "Building your path…" beat; confirm it always runs ~2200ms regardless of work, and that the gauge sweeps to a literal 74, not the learner's computed readiness.

17. **`window.location.reload()` blank-flash on course drop (Surface 11 MED).** *How-to:* drop a course on `/account`; confirm the full reload flashes the `(app)/loading.tsx` spinner.

---

### (C) Cross-surface consistency issues

These are contradictions no single-surface agent could see.

**C1 — Entitlement gating is applied to mocks but NOT to the tutor (the more expensive surface).** Surface 6/A1: `src/app/(app)/learn/mock/page.tsx:14-24` calls `loadAccessForCourse(data.courseId)` and renders `UpgradeWall` for non-entitled users. Surface 7: `src/app/(app)/tutor/page.tsx` (read in full) calls only `loadObjectiveLesson` + `loadTutorTopicOptions` (lines 29-32) — **no access check at all** — and the daily cap (`TUTOR_FAIR_USE`, `constants.ts:80-86`) is unenforced. So the product gates *mock exams* (cheap, static content) behind payment but leaves the *live Anthropic tutor* (the only per-message-cost surface) wide open. This is the resolution to Surface 7's hedged 7.4 answer: the codebase's own pattern (the mock paywall) shows the intended model is per-feature entitlement, so the tutor's absence of any gate is an inconsistency, not a design choice. Align: at minimum enforce the per-tier cap; ideally mirror the `loadAccessForCourse`/`UpgradeWall` decision the mock index already makes.

**C2 — The same syllabus tier is labeled six different ways, now confirmed across seven files.** Surface 3 catalogued five (`Paper`/`Curriculum`/`section`/`objective`/`unit`/`topic`). Cross-checking the un-audited `/academy` surface adds a seventh inconsistency: `academy-home.tsx:33,36` labels the class-level rollup **"Mastery"** while `/dashboard` calls the same concept **"Overall mastery"** (Surface 8) and `/learn` calls its rollup **"readiness"** (Surface 8 C-finding). And the marketing `syllabus-tree.tsx` ("Paper/topic/lesson," Surface 3, 3.1) is the *only* place that shows the full ladder — but a logged-out visitor sees "Paper → topic → lesson" while the same logged-in user then sees "unit" in practice and "objective" in the map. A single shared `labels.ts` must cover marketing AND app surfaces, which neither Surface 3 (app-only) nor any marketing section scoped.

**C3 — Two different "readiness/exam-ready" definitions, plus a third bar, shown to one user.** Surface 8 found `/dashboard` uses `EXAM_READY_MASTERY = 80` while `/learn` uses the 65% SOPEEC line + 2-mock gate. The `/onboarding/plan` page (read this session) introduces a **third** framing: it shows `PASS_MARK` 65% as "Pass mark" (line 49) alongside a raw "Starting mastery" baseline (line 47) with no readiness % at all. And `/academy` shows class progress as bare "Mastery %" (`academy-home.tsx:34`) with yet no readiness concept. So across `/onboarding/plan` → `/academy` → `/dashboard` → `/learn`, the same learner sees their progress expressed as: starting-mastery-vs-65, class-mastery-%, readiness-against-80, and readiness-against-65-plus-mocks. Four surfaces, four numbers, all claiming to describe "how ready am I." This is the single worst cross-cutting coherence defect and it spans surfaces 1, 8, and the un-audited academy/plan pages.

**C4 — "personal instructor" (marketing, Surface 1) vs "AI instructor / The Chief" (product, Surface 7) vs "I've coached this exam from both sides of the plant floor" (onboarding, first person human voice).** Surface 1 flagged the marketing ambiguity and Surface 7 confirmed the product is an AI. The un-audited onboarding `welcome-step.tsx:40` deepens the contradiction: the instructor speaks in first person as a human who has "coached this exam from both sides of the plant floor" — reinforcing the "human tutor" misread that Surface 1 wants corrected on marketing. The honesty fix must be applied consistently across marketing copy AND the onboarding instructor voice, not just the hero.

**C5 — KaTeX/markdown rendering is reimplemented per surface instead of shared.** The in-app lesson (`lesson-runner.tsx:60-86`, with a table-only `overflow-x-auto` wrapper) and the public marketing lesson (`courses/[slug]/lessons/[lessonSlug]/page.tsx:83-92`, with NO overflow wrapper and a different `prose` class set) each hand-roll `ReactMarkdown` + `remarkMath` + `rehypeKatex`. They drift: the in-app version at least wraps tables; the marketing version wraps nothing. A shared markdown renderer would fix the KaTeX overflow (B2) once for both. Neither Surface 4 (in-app) nor any marketing section saw the duplication.

**C6 — Motion physics fragmentation spans onboarding + app + marketing (Surface 10) and the un-audited surfaces inherit it.** Surface 10 catalogued four off-system springs/eases. The `/academy` and `/onboarding/plan` pages use `ProgressBar` (CSS width tween) for their headline mastery while `/dashboard` uses the Framer-spring `GaugeDial`/`ProgressRing` for the same concept — so the *same* mastery number animates on different physics depending on which of these four surfaces renders it. The shared-token fix Surface 10 recommends must include these two newly-identified consumers.

**C7 — Fire-and-forget persistence with discarded results is a repeated pattern across three surfaces, but only `/exam` was found to also skip SRS+mastery seeding.** Surface 2 (lesson runner `void recordPracticeAnswer`), Surface 5 (practice runner discards returned `masteryScore`), and Surface 6 (the `/exam` grade route omits `intakeReviewCard`/`updateMastery` that the mock/chapter routes include) are three instances of one architectural inconsistency: write-path results are not reconciled, and the practice `/exam` simulator is the odd one out that doesn't seed review/mastery at all. Treat as one cross-cutting remediation (consistent result-handling + SRS/mastery seeding on every graded path) rather than three separate fixes.

---

# COURSE ORGANIZATION REDESIGN SPEC
## Power Eng Academy — Course Map, Navigation & the Learning Ladder

This is the implementation spec for the learning-space architecture: the course map, the canonical IA/labeling, the visible assessment ladder, and true continue/next-best-action. It builds directly on the shipped engine (`@/modules/learning`), the V2 indigo design system, and the existing UI primitives. Everything below is buildable against the current data contracts — where a contract must extend, the extension is named explicitly.

---

## 0. Design precedents — what we borrow and why

We deliberately fuse two proven mastery-map idioms. They solve different halves of the SURFACE 3 problem.

### Khan Academy — Mastery Map / Course Mastery
**Borrow:**
1. **A single zoomed-out grid where every unit shows its mastery state at once** — Khan's course page shows all units as tiles with per-unit mastery (Not started / Familiar / Proficient / Mastered) without forcing you to expand anything. This is the antidote to our collapsed-accordion problem (SURFACE 3.2): "where I've been" and "where to go" are visible *simultaneously*.
2. **Mastery points roll up the hierarchy** — skill → unit → course mastery %, with an explicit "X% to next level." This is exactly the rollup we are missing at the Paper tier (SURFACE 3.3): Paper 47%, Chapter 3/6.
3. **State is earned, never gated by lock-step prerequisites** — Khan lets you jump anywhere; mastery is the signal, not a gate. This matches our engine's explicit design (`node-state.ts`: "the path stays open; 'in_preparation' = no content yet, not a prerequisite gate"). We do **not** copy Duolingo's hard linear locking.

**Why:** Khan's grid is the correct model for the *overview*. Power engineering has 15-16 chapters across 1-3 papers — a learner needs the bird's-eye shape (the 4A/4B/3A1 structure that is currently invisible) and a single honest rollup number per paper.

### Duolingo — Path Visualization
**Borrow:**
1. **One unmistakable "you are here" node and a single next-step CTA** — Duolingo's path has exactly one active bubble with a bouncing "START" call-to-action. This maps to our TODAY hero + the resume cursor (SURFACE 3.6): there must be one obvious next tap.
2. **A connected vertical spine showing past (completed, behind you) → present (active) → future (dimmed, ahead)** — the *connectedness* is what makes progress legible. Our accordion shows isolated rows with no sense of ascent. The assessment ladder (SURFACE 3.4) is precisely a connected spine we are failing to draw.
3. **Section "checkpoints/guidebook" rungs between unit clusters** — Duolingo punctuates the path with review/checkpoint gates. This is our chapter exam → mock exam → readiness ladder, which is currently scattered across three unrelated cards.

**Why:** Duolingo's vertical path is the correct model for the *focused mobile view* and for *rendering the ladder as a single ascent*. It is mobile-first by construction (a thumb-scrollable spine), which suits our four-tab bottom-nav app.

**The synthesis:** Khan's **all-at-once mastery grid** for the overview ("the map"), Duolingo's **connected vertical spine** for the focused/mobile drill-down and for the assessment ladder ("the climb"). One toggle between them; both honor the open-path, mastery-as-signal philosophy already in the engine.

---

## 1. Canonical IA & labeling (the foundation everything else references)

### 1.1 The canonical ladder
The database has exactly two real content tiers under a paper (`data.ts:120-123` splits `topics` into sections where `parent_topic_id === null` and objectives where `parent_topic_id !== null`). The canonical user-facing vocabulary, top to bottom:

| Tier | Canonical label | DB source | Notes |
|---|---|---|---|
| 1 | **Class** | `courses` (`course.title`, e.g. "4th Class") | the enrolled ticket |
| 2 | **Paper** | `papers` (`paper.code` + `paper.title`, e.g. "4A1") | exam-weighted grouping |
| 3 | **Chapter** | `topics` where `parent_topic_id === null` (a "section") | what the engine calls `SectionNode` |
| 4 | **Objective** | `topics` where `parent_topic_id !== null` | what the engine calls `ObjectiveNode` |
| 5 | **Lesson** | `lessons` (one+ per objective) | the guided teaching unit inside an objective |

**Decision: "Chapter" replaces "section" in all user-facing copy; "Objective" is the canonical leaf term.** The engine internals keep `section`/`SectionNode` names (no churn to `path.ts`), but **every visible string** uses Chapter/Objective. The word "topic" and the word "unit" are retired from the UI entirely.

### 1.2 The labels contract (new export)
Extend `src/modules/catalog/labels.ts` with a single canonical map every surface imports. This is the single source of truth for tier vocabulary.

```ts
// src/modules/catalog/labels.ts  (ADD)
export const TIER_LABELS = {
  class:     { one: 'Class',     many: 'Classes' },
  paper:     { one: 'Paper',     many: 'Papers' },
  chapter:   { one: 'Chapter',   many: 'Chapters' },
  objective: { one: 'Objective', many: 'Objectives' },
  lesson:    { one: 'Lesson',    many: 'Lessons' },
} as const;

/** "Paper 4A1: Boilers" — the canonical paper heading. */
export function paperLabel(code: string | null, title: string): string {
  return code ? `Paper ${code}: ${title}` : title;
}
/** "Chapter 3 of 6" rollup label. */
export function chapterRollupLabel(done: number, total: number): string {
  return `${done} of ${total} chapters`;
}
```

### 1.3 Where each label must change (exact sites)

| File:line | Current | Change to |
|---|---|---|
| `practice/topic-picker.tsx:62` | `Drill a unit` | `Drill an objective` |
| `practice/topic-picker.tsx:69` | `aria-label="Choose a unit to practice"` | `Choose an objective to practice` |
| `practice/topic-picker.tsx:70` | `placeholder="All topics (adaptive)"` | `All objectives (adaptive)` |
| `practice/topic-picker.tsx:73` | `All topics (adaptive)` item | `All objectives (adaptive)` |
| `dashboard/.../mastery-wall.tsx:14` | `Topic mastery` / "per topic" | `Objective mastery` / "per objective" |
| `curriculum/page.tsx:49` | `{group.paper?.title ?? 'Topics'}` | `paperLabel(group.paper?.code, group.paper?.title ?? 'General objectives')` |
| `curriculum/page.tsx:101` | `node.topic.title` row (no tier word) | unchanged text, but section heading shows `Chapter` (see §1.4) |
| `learn/page.tsx:214` | `Curriculum` (h2) | `Your course map` (links to the new map; see §2) |
| `catalog/.../syllabus-tree.tsx:52,65,96` | "topic(s)" | "objective(s)" / "chapter(s)" via `TIER_LABELS` |
| `academy-home.tsx:33` | `Mastery` (per class) | unchanged — Class tier is correct |

**Acceptance:** grep the app for the literal strings `unit`, `topic` (user-facing), and `Topics` in `.tsx` under `src/app` and `src/modules/*/components`; every match either uses `TIER_LABELS`/`paperLabel` or is an internal variable name. A new user reading any two surfaces sees the same five words.

---

## 2. The Course Map — where I am / been / next, simultaneously

### 2.1 Visual model (two coordinated views, one component)
A single route-level component, **`CourseMap`**, renders the learner's full journey with a view toggle:

- **MAP view (default, Khan-style):** A vertical stack of **Paper bands**. Each band has a header (paper code, title, rollup %, mastered-chapters fraction) and below it a **responsive grid of Chapter tiles** — every chapter visible at once, no expansion required. Each tile shows its state color, title, and `solidCount/total`. This is "the shape of the whole journey at a glance."
- **CLIMB view (Duolingo-style):** A connected vertical **spine** of Chapter nodes within the currently-focused paper, each chapter expanding to its Objective rungs and the assessment-ladder rungs (§3). One node is the highlighted "you are here"; nodes above are dimmed-future, below are completed-past. This is "the focused ascent."

The toggle is a segmented control (`Map` / `Climb`); MAP is the default on first load, CLIMB deep-links from the TODAY hero ("see this in your climb"). The **resume chapter is always scrolled-into-view and outlined** in both views (the Duolingo "you are here" anchor).

This replaces the current `CurriculumMap` accordion that collapses everything (SURFACE 3.2). The accordion idiom survives only *inside* a single expanded chapter in CLIMB view for the objective rungs — never as the top-level overview.

### 2.2 Component tree

```
CourseMapPage (server)  — route: /learn/map  (also embedded preview on /learn)
└─ CourseMap (client)                                    [NEW]
   ├─ CourseMapHeader (class title + ReadinessRing)      [REUSE ReadinessRing]
   ├─ CourseProgressRail                                 [NEW]  ← always-visible been/here/next
   │   └─ PaperPip × N (mini per-paper ProgressRing + label)   [REUSE ProgressRing]
   ├─ ViewToggle (Map | Climb)                           [NEW]  (segmented; reuse focus-ring tokens)
   │
   ├─ MapView                                            [NEW]
   │   └─ PaperBand × N                                  [NEW]
   │       ├─ PaperBandHeader (code · title · rollup% · chapters done) [NEW; uses paperLabel]
   │       └─ ChapterTileGrid                            [NEW]
   │           └─ ChapterTile × N                        [NEW]  ← node tile, state-colored
   │
   └─ ClimbView                                          [NEW]
       └─ PaperSpine × N (current paper expanded; others collapsed headers) [NEW]
           └─ ChapterNode × N                            [NEW]  ← connected spine node
               ├─ ObjectiveRung × N                      [REUSE/EVOLVE NodeRow]
               │   └─ StepChecklist (lesson→practice→mastery) [NEW; renders o.steps]
               └─ AssessmentRung (chapter exam)          [NEW]  (see §3)
```

**Reused primitives:** `Accordion`/`AccordionItem` (only inside ClimbView chapter expansion), `ProgressRing`, `ProgressBar`, `GaugeDial` (paper-band hero on wide screens), `Badge`, `Card`, the `Entrance`/`EntranceItem` stagger, `NODE_GLYPH`/`NODE_CLASS`/`displayNodeState`/`NODE_STATE_LABEL` (state glyphs/colors), `curriculumOrder`/`orderSections` (export already exists in `curriculum-map.tsx` — promote to a shared util).

### 2.3 Node states
Reuse the engine's computed states verbatim — do not invent new ones. `displayNodeState(o)` (node-state.ts:13) already yields the canonical set; the map maps each to a glyph + the V2 token color already defined in `curriculum-map.tsx:35-51`:

| State | Source | Glyph | Color token | Map meaning |
|---|---|---|---|---|
| `mastered` | band `solid` | `CheckCircle2` | `bg-success-soft text-success` | behind you, locked in |
| `needs_review` | servable + `dueReviewCount>0` | `RotateCcw` | `bg-accent-soft text-accent` | mastered but decaying — revisit |
| `in_progress` | `attempts>0` / `confirm` | `CircleDot` | `bg-accent-soft text-accent` | you are here / active |
| `available` | servable, untouched | `Circle` | `bg-surface-2 text-text-muted` | open ahead, not started |
| `in_preparation` | not servable (no content) | `Lock` | `bg-surface-2 text-text-muted` | content not authored yet |
| `locked` | reserved | `Lock` | `bg-surface-2 text-text-muted` | unused (path is open) |

**Chapter-tile state** rolls up from its objectives via the existing `SectionNode.status` (`path.ts:240-246`): `in_preparation` → `available` → `in_progress` → `mastered`, plus a `needs_review` overlay if any objective in the chapter has due cards. Add one derived field (view-layer only, no engine change):

```ts
// derived in the map view, not in path.ts
function chapterDisplayState(s: SectionNode): NodeState {
  if (s.objectives.some(o => o.servable && o.dueReviewCount > 0) && s.status === 'mastered')
    return 'needs_review';
  return s.status as NodeState;
}
```

### 2.4 Data each node needs (contracts — almost entirely already shipped)

**ChapterTile / ChapterNode** consumes `SectionNode` (`path.ts:71-85`) directly. Already present: `sectionId`, `title`, `paperId`, `paperCode`, `status`, `total`, `solidCount`, `chapterComplete`, `chapterExamHref`, `chapterExamReady`, `objectives[]`. Add view-derived `chapterPct = Math.round(100 * solidCount / max(1,total))` and `displayState`.

**ObjectiveRung** consumes `ObjectiveNode` (`path.ts:52-69`) directly — already present: `objectiveId`, `title`, `band`, `status`, `mastery`, `dueReviewCount`, `servable`, `isResume`, **`steps[]`** (currently dropped by the renderer — see §3).

**PaperBand** needs a **paper rollup** that does not exist on `LearningPath` today. Two options; **prefer (B)** because the engine already computes a weighted paper rollup:

- **(A) view-derived (P0, zero engine change):** group `path.sections` by `paperId`/`paperCode`, then `paperPct = round(100 * Σ solidCount / Σ total)` and `chaptersDone = count(chapterComplete)`.
- **(B) engine-backed (P1):** surface `readiness.perPaper` (`readiness.ts:49-56`, already computed: `{paperId, paperCode, score, noHoles, qualifyingMocks, ready}`) so the band's headline % is the *weighted readiness* number, consistent with the readiness card. Add a thin `PaperGroup` view-model that joins `perPaper` + the grouped `SectionNode[]`.

**New view-model (the only new data shape needed):**
```ts
// src/modules/learning/map-view.ts  [NEW pure module]
export interface MapPaperGroup {
  paperId: string | null;
  paperCode: string | null;
  title: string;            // from papersById; data.ts already loads papersById
  chapters: SectionNode[];  // ordered via orderSections
  pct: number;              // (A) completion or (B) readiness.perPaper.score
  chaptersDone: number;     // count(s.chapterComplete)
  chaptersTotal: number;
}
export function groupPathByPaper(
  path: LearningPath,
  perPaper: PaperReadiness[],
  paperTitleById: Map<string, string>,
): MapPaperGroup[];
```
`data.ts` already holds `papersById` (`data.ts:122`) — extend `LearningOverview` to expose `paperTitleById` (or fold paper title onto `SectionNode`) so the view never re-queries.

### 2.5 The always-visible progress rail (solves "been/here/next" without expansion)
`CourseProgressRail` sits above the views and is **never collapsed**. It renders one `PaperPip` per paper: a small `ProgressRing` (size 44, `toned`) + paper code + `chaptersDone/total`. Tapping a pip jumps the view to that paper band (MAP) or focuses that paper spine (CLIMB). This is the single glance that answers "how far through the whole class am I" — the thing SURFACE 3.2/3.3 says is missing.

### 2.6 Mobile layout (mobile-first)
- **Default to CLIMB view on screens < `sm` (640px).** The Duolingo spine is the natural mobile idiom: a single-column thumb-scroll, one node wide, connector line down the center. MAP's grid would force tiny tiles on a phone.
- **`CourseProgressRail`** becomes a horizontal scroll-snap strip of `PaperPip`s (each ≥44px tap target) pinned under the header.
- **ChapterTileGrid** (MAP view, ≥`sm`): `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4`. On phones (when MAP is opted into) it falls back to `grid-cols-1` rows.
- **ChapterNode** (CLIMB): full-width `Card`, `min-h-[56px]` header tap target, connector via a 2px `bg-border` vertical rule with the active node's connector in `bg-accent`. The resume node auto-scrolls into view on mount (`scrollIntoView({block:'center'})`, gated by `useReducedMotionSafe` → `behavior:'auto'`).
- Reuse `Container` (`px-5`/20px gutters) so it fits 375px. All node links keep the existing `min-h-[44px]` + focus-ring pattern from `NodeRow` (`curriculum-map.tsx:157`).
- Motion: bands/nodes enter via the existing `listContainer`/`listItem` stagger (`Entrance`/`EntranceItem`); the connector "fills" to the active node using `ProgressBar`'s `transition-[width] duration-slow` idiom; all reduced-motion-safe.

### 2.7 Embedded preview on `/learn`
The Class Home keeps its TODAY-first philosophy. Replace the bottom `CurriculumMap` accordion (`learn/page.tsx:210-218`) with a **compact `CourseProgressRail` + a "Open course map" `Button`** linking to `/learn/map`. The full map is its own route (reachable from the rail and from breadcrumbs), so Class Home stays a one-tap command center and the map is the opt-in deep view. This directly fixes the "16-chapter scroll vs. collapsed accordion" tension.

---

## 3. The Assessment Ladder — made visible as one ascent

### 3.1 The rungs and the rollup
The ladder, bottom to top, and how progress rolls up each level:

| Rung | Unit | Done when | Rollup shown |
|---|---|---|---|
| **Lesson** | per objective | `effectiveMastery ≥ 65` (`path.ts:137` `done` flag) | check on the step |
| **Practice** | per objective | `attempts ≥ 5` (`path.ts:145`) | check on the step |
| **Objective mastery** | objective | band `solid` (`mastery ≥ 80` & `attempts ≥ MIN_SAMPLE`) | objective glyph = `mastered` |
| **Chapter exam** | chapter | `chapterComplete` + a ≥65% graded chapter exam (`path.ts:80-84,257`) | `Chapter 3 of 6` |
| **Paper exam (mock)** | paper | `qualifyingMocks ≥ requiredMocks` timed ≥70% (`readiness.ts:138-143`) | `Paper 47%` (perPaper.score) |
| **Readiness** | class | `noHoles && qualifyingMocks ≥ 2` (`readiness.ts:143`) | the `ReadinessRing` green light |

All six values **already exist** in shipped contracts. The failure (SURFACE 3.4) is purely that they are rendered in three disconnected places and `o.steps` is never drawn. This spec wires them into one connected ascent.

### 3.2 Components

**`StepChecklist`** [NEW] — renders `ObjectiveNode.steps` (`PathStep[]`, currently computed in `path.ts:116-150` and dropped by the view). Inside each expanded `ObjectiveRung`:
```
StepChecklist({ steps: PathStep[], reduced: boolean })
  → ol of StepRow:  [glyph: done ? CheckCircle2 : Circle]  {step.label}  → link(step.href)
```
Reuses `NODE_GLYPH`'s check/circle and the V2 success/ muted colors. `done` drives the glyph. Step kinds map to copy already authored in `buildSteps` (`Study the lesson`, `Practice until it clicks`, `Mastery check`, `Review (N due)`). This makes "lesson → practice → mastery" legible per objective.

**`AssessmentRung`** [NEW] — promotes the chapter exam from the buried 12px inline link (`curriculum-map.tsx:101-108`) to a proper rung at the **bottom of each ChapterNode**, after its objectives:
```
AssessmentRung({
  state: 'locked' | 'ready' | 'cleared',   // from chapterComplete + chapterExamReady + a stored pass
  href: s.chapterExamHref,
  label: 'Chapter exam',
  hint: state==='locked' ? 'Master all objectives to unlock' : state==='cleared' ? 'Cleared ✓' : 'Ready — prove it',
})
```
Rendered as a `Button variant="ghost"` full-width row with a lock/flag/check glyph. `ready` only when `chapterExamReady && chapterComplete`; `cleared` requires a stored chapter-exam pass (see §3.4 contract note).

**`ExamLadder`** [NEW] — a single "Path to exam-ready" component on `/learn` (and atop CLIMB view) that draws the **top of the ascent** as a connected 3-rung stepper:
```
ExamLadder({
  chaptersCleared, chaptersTotal,        // Σ chapterComplete / sections.length
  qualifyingMocks, requiredMocks,        // readiness.ts
  ready,                                  // readiness.ready
})
  rung 1: "Clear your chapters"   → {chaptersCleared}/{chaptersTotal}   (ProgressBar)
  rung 2: "Pass timed mocks"      → {qualifyingMocks}/{requiredMocks}   (link /learn/mock)
  rung 3: "Exam-ready"            → ReadinessRing (settled 'Exam-ready' when ready)
```
This consolidates the currently-orphaned "Exam room" card (`learn/page.tsx:180-196`) and "Readiness" card (`:143-177`) into one legible climb: objectives → chapter exams → mocks → ready. The Readiness card's detail (`whatsLeft`) becomes the expandable detail under rung 1.

### 3.3 How the rollup renders at each level (concrete)
- **Objective:** glyph + `${mastery}%` + `${dueReviewCount} due` — already in `NodeRow` (`curriculum-map.tsx:138-142`); keep, add the `StepChecklist` beneath when expanded.
- **Chapter:** tile/node header shows `${solidCount}/${total} solid` (already at `:95-96`) plus a thin `ProgressBar value={chapterPct}`; `· cleared` badge when `chapterComplete`.
- **Paper:** `PaperBandHeader` shows `paperLabel(code,title)` + `{pct}% complete` + `chapterRollupLabel(chaptersDone, chaptersTotal)` → e.g. **"Paper 4A1: Boilers — 47% · 3 of 6 chapters."** This is the rollup SURFACE 3.3 says is entirely missing.
- **Class:** `ExamLadder` rung 3 + the header `ReadinessRing` (`readiness.score`) — already shipped, now positioned as the ladder's summit.

### 3.4 One contract extension needed (chapter-exam "cleared")
`SectionNode` exposes `chapterComplete` (all objectives solid) and `chapterExamReady`, but **not** whether the learner has actually passed the graded chapter exam. To render `AssessmentRung state='cleared'` honestly, add a read in `data.ts` from `exam_attempts` filtered to chapter-exam attempts for that section (the chapter-exam grade route already writes there per `chapter/[sectionId]/page.tsx`), and surface `chapterExamPassed: boolean` on `SectionNode`. **P1** — until then, `cleared` is approximated by `chapterComplete` (acceptable but slightly optimistic; flag in copy as "objectives mastered" not "exam passed").

---

## 4. Breadcrumbs — tappable at every tier

### 4.1 Canonical breadcrumb shape
Every learning surface uses a 4-5 level breadcrumb built from the canonical ladder, every ancestor tappable. The `Breadcrumb` component (`breadcrumb.tsx`) already renders any `href`-bearing item as a link and the last as `aria-current` — **no component change needed**; the fix is supplying the hrefs the pages currently omit.

**Lesson page** (`learn/[objectiveId]/page.tsx:25-31`), replace the 3-item stub:
```
Class home (/learn)
  → Paper {code}      (/learn/map#paper-{paperId})
  → {chapterTitle}    (/learn/map#chapter-{sectionId})   ← currently NOT a link (bug)
  → {objectiveTitle}  (current)
```
**Chapter exam page** (`chapter/[sectionId]/page.tsx:12`), replace the 2-item stub:
```
Class home (/learn)
  → Paper {code}      (/learn/map#paper-{paperId})
  → {chapterTitle}    (/learn/map#chapter-{sectionId})
  → Chapter exam      (current)   ← chapter now NAMED (currently anonymous)
```

### 4.2 Contract extension (the breadcrumb's blocker)
`loadGuidedLesson` (`data.ts:492-547`) returns only `objective.sectionTitle` (a bare string) — no `sectionId`, `paperId`, or `paperCode`, so the page *cannot* build the tappable chapter/paper crumbs (SURFACE 3.7). Extend `GuidedLessonView.objective` (and `ObjectiveLessonView.objective`) — the join already exists in `loadStructure`/`papersById`:

```ts
// data.ts — extend the returned objective shape
objective: {
  id: string;
  title: string;
  sectionId: string;        // obj.parent_topic_id
  sectionTitle: string;     // already loaded
  paperId: string | null;   // section.paper_id
  paperCode: string | null; // papersById.get(paperId)?.code
  paperTitle: string | null;
}
```
In `loadGuidedLesson`, after fetching the section row (`:500-507`), also select `paper_id` and resolve `papersById` (same query `loadStructure` runs). Anchors `#paper-{id}` / `#chapter-{id}` are honored by `CourseMap` scroll-on-mount (§2.6).

**Acceptance:** from any lesson, a user can tap up to the chapter and to the paper; the chapter is always named; no crumb is a dead span except the current page.

---

## 5. Continue where you left off + next-best-action

### 5.1 The problem restated
`path.resume` is **mastery-derived, not a real cursor** (`path.ts:206`: first non-solid servable objective in sort order). A learner mid-chapter-9 with a lingering weak objective in chapter-3 is sent back to chapter-3, and SRS decay can move the target between sessions (SURFACE 3.6). The copy "Pick up where you left off" (`path.ts:170`) overpromises.

### 5.2 The fix — a true last-position cursor (P1 contract addition)
Persist the last-opened objective and prefer it when still relevant:

1. **Write** `last_objective_id` (+ `last_seen_at`) on lesson view. Store on `profiles` (single active class) or, cleaner, a `learner_state` row keyed by `(user_id, course_id)`. Write happens in `loadGuidedLesson`'s page or a tiny server action fired on lesson open.
2. **Resolve resume** with a new pure helper so the engine stays testable:
```ts
// path.ts — new, alongside buildLearningPath
export function resolveResume(
  path: LearningPath,
  cursor: { objectiveId: string } | null,
): ResumePointer | null {
  // Prefer the stored cursor IF that objective still needs work (not solid) and is servable.
  if (cursor) {
    const o = findObjective(path, cursor.objectiveId);
    if (o && o.servable && needsWork(o.band))
      return toResumePointer(o, 'Pick up where you left off.');   // copy now TRUE
  }
  return path.resume;  // fall back to band-derived highest-priority gap
}
```
3. **Copy honesty:** the band-derived fallback uses the existing `resumeReason(band)` strings ("This is a weak spot…", "Next in your path…") — which are accurate. Only the literal "Pick up where you left off" is reserved for the *true cursor* branch. Fix `path.ts:170` default to "Continue your path." so it never lies even before the cursor ships.

### 5.3 Next-best-action integration (already strong — wire to the map)
The coach (`coach.ts`, `planTodaySession`) already returns a prioritized `SessionItem[]` (reviews → weakest-weighted → mock → continue) — this is the Hick's-Law single-next-action engine from CLAUDE.md §6 and it is good. Integration points:

- **TODAY hero** (`learn/page.tsx:38-44`) stays the single CTA surface — `today.items[0]` else `resolveResume(...)`. Keep the existing truncation guard (`:101-104`).
- **"See it in your map"** — the hero gains a secondary ghost link to `/learn/map#chapter-{resumeSectionId}` so the next action is *located* in the journey (Duolingo's "you are here" tie-in). `resumeSectionId` is already computed (`learn/page.tsx:47-51`).
- **CLIMB view active node** = the resume objective: outlined, auto-scrolled, carrying a "Continue" `Button` (mirrors Duolingo's single START). All other nodes show their state but no competing CTA (one primary action per screen).
- **`SessionPlan.items[1..]`** render as the existing secondary list (`learn/page.tsx:106-128`) — unchanged.

---

## 6. Prioritized build order

### P0 — Coherence & the core map (ship first; no schema changes)
1. **`TIER_LABELS` + `paperLabel`** in `labels.ts`; apply the §1.3 label fixes across `topic-picker.tsx`, `mastery-wall.tsx`, `curriculum/page.tsx`, `syllabus-tree.tsx`. (Pure copy; highest ROI, fixes SURFACE 3.1.)
2. **Promote `curriculumOrder`/`orderSections`** out of `curriculum-map.tsx` into a shared `map-order.ts` util.
3. **`CourseMap` with MAP + CLIMB views**, `PaperBand`/`ChapterTile`/`ChapterNode`, `CourseProgressRail`, view-derived paper rollup (option A). Route `/learn/map`; replace the `CurriculumMap` accordion-only overview. Reuse all node-state glyphs/colors. (Fixes SURFACE 3.2/3.3.)
4. **`StepChecklist`** rendering `o.steps` inside `ObjectiveRung`; **`AssessmentRung`** promoting the chapter exam from inline link. (Fixes the dropped `steps` half of SURFACE 3.4.)
5. **`ExamLadder`** on `/learn`, consolidating the Exam-room + Readiness cards into one ascent. (Fixes the rest of SURFACE 3.4.)
6. **Practice picker fix:** `topic-picker.tsx:65` `w-64` → `w-full sm:w-72 min-w-0` + `truncate` on the trigger label; group `SelectItem`s by paper via `SelectGroup`/`SelectLabel`; sort with shared `curriculumOrder`. (Fixes SURFACE 3.5.)
7. **Copy honesty:** `path.ts:170` default → "Continue your path."

### P1 — Contracts that make the map fully honest
8. **Extend `GuidedLessonView.objective`** (+ `ObjectiveLessonView`) with `sectionId`, `paperId`, `paperCode`, `paperTitle`; build the **4-level tappable breadcrumb** on the lesson and chapter-exam pages; add `#paper-`/`#chapter-` scroll anchors in `CourseMap`. (Fixes SURFACE 3.7.)
9. **Last-position cursor:** persist `last_objective_id`/`last_seen_at`; add `resolveResume(path, cursor)` and prefer it; reserve "Pick up where you left off" for the true-cursor branch. (Fixes SURFACE 3.6.)
10. **Engine-backed paper rollup (option B):** surface `readiness.perPaper` + `paperTitleById` into the map via `groupPathByPaper`, so the band % equals the weighted readiness number.
11. **`chapterExamPassed`** on `SectionNode` (read `exam_attempts`) so `AssessmentRung state='cleared'` is exam-true, not just objectives-solid.

### P2 — Polish & delight
12. **Connector animations** on the CLIMB spine (fill-to-active), milestone pop (`milestonePop`) when a chapter flips to `cleared`, all reduced-motion-safe.
13. **`/curriculum` ↔ map convergence:** make `/curriculum` (currently progress-blind, `curriculum/page.tsx`) the *static syllabus reference* (weights, lesson counts) and link it to the live `/learn/map`; or fold its weighting badges into `PaperBandHeader` and retire the duplicate. (Resolves the two-pages-for-one-thing drift.)
14. **GaugeDial paper heroes** on wide MAP screens (one dial per paper band) for the brand instrument-panel feel.
15. **MAP↔CLIMB shared-layout transition** via `layoutId` so toggling animates tiles into spine nodes.

---

## 7. Net contract changes summary (for the orchestrator)

| Change | File | Tier | Priority |
|---|---|---|---|
| `TIER_LABELS`, `paperLabel`, rollup label helpers | `catalog/labels.ts` | new exports | P0 |
| Promote `curriculumOrder`/`orderSections` to shared util | `learn/map-order.ts` (from `curriculum-map.tsx`) | move | P0 |
| `MapPaperGroup` + `groupPathByPaper` view-model | `learning/map-view.ts` (new) | new pure module | P0/P1 |
| Expose `paperTitleById` (or paper title on `SectionNode`) | `learning/data.ts`, `path.ts` | additive | P1 |
| Extend `GuidedLessonView.objective` / `ObjectiveLessonView.objective` with `sectionId`/`paperId`/`paperCode`/`paperTitle` | `learning/data.ts` | additive | P1 |
| `resolveResume(path, cursor)` + `last_objective_id` persistence | `path.ts`, `profiles`/`learner_state` | additive | P1 |
| `chapterExamPassed` on `SectionNode` | `path.ts`, `data.ts` | additive | P1 |

No breaking changes: every addition is additive to shipped contracts, and the engine's open-path / mastery-as-signal philosophy (the thing the precedents and the codebase agree on) is preserved throughout.

---

**Files cited (all read in full):** `src/app/(app)/learn/page.tsx`, `src/app/(app)/learn/curriculum-map.tsx`, `src/app/(app)/curriculum/page.tsx`, `src/app/(app)/academy/page.tsx`, `src/app/(app)/learn/[objectiveId]/page.tsx`, `src/app/(app)/learn/chapter/[sectionId]/page.tsx`, `src/app/(app)/practice/topic-picker.tsx`, `src/modules/catalog/{syllabus,labels,mappers,data}.ts`, `src/modules/catalog/components/syllabus-tree.tsx`, `src/modules/academy/components/academy-home.tsx`, `src/modules/dashboard/components/climb-summary.tsx`, `src/components/ui/{breadcrumb,progress-bar,progress-ring,gauge-dial}.tsx`, `src/modules/learning/{path,bands,readiness,node-state,coach,data,index}.ts`, `src/components/shell/{nav-bar,bottom-nav,mobile-nav,nav-config}.ts(x)`.

---

# ANIMATION REDESIGN SPEC — Power Eng Academy (V2 "Indigo / Bright / Animated")

A buildable Framer Motion specification. It consolidates every motion constant into one source of truth, fixes the four off-system physics drifts found in Surface 10.C, replaces the raw-CSS transitions from 10.D, animates the dead-pop surfaces from 10.B, and defines one reduced-motion contract. All values are concrete and code-shaped.

Ground truth verified in code: shared layer `src/components/ui/motion.ts` (EASE `[0.2,0.8,0.2,1]`, SPRING 260/24, STAGGER 0.06, navIndicator 380/32); CSS durations `--motion-fast 140ms / --motion 220ms / --motion-slow 420ms` mirrored in `tailwind.config.ts:120-126`; global reduced-motion CSS kill-switch `globals.css:189-198` (neutralizes CSS only — NOT Framer JS springs, confirmed). The spec keeps those names and values and extends them.

---

## 1. MOTION TOKENS — single source of truth

Extend `src/components/ui/motion.ts` (the existing app-wide module) so every constant lives in exactly one place. The onboarding module's `motion.ts` must stop re-declaring `EASE`/`SPRING` and instead `export { EASE, SPRING } from '@/components/ui'` — that alone fixes the 10.C onboarding-ease drift at its root.

### 1.1 Easings (cubic-bezier tuples)

```ts
export type Bezier = [number, number, number, number];

export const EASE = {
  /** Default UI settle (= globals.css --ease). Confident, clean stop. */
  standard: [0.2, 0.8, 0.2, 1] as Bezier,
  /** Things LEAVING the screen — slightly faster acceleration out. */
  exit:     [0.4, 0.0, 1.0, 1.0] as Bezier,
  /** Long self-drawing strokes (PathViz route, gauge arc on first paint). */
  draw:     [0.4, 0.0, 0.2, 1.0] as Bezier,
} as const;

/** Back-compat: the bare tuple many files import today. Keep exported. */
export const EASE_STANDARD: Bezier = EASE.standard;
```

> `EASE.draw` deliberately promotes the Material curve currently hard-coded at `path-viz.tsx:77` into a NAMED, documented constant — so the signature route-draw keeps its long-stroke feel but is no longer an undocumented magic literal. Everything else uses `EASE.standard`.

### 1.2 Durations (seconds — Framer's unit; mirror `globals.css` ms)

```ts
export const DURATION = {
  instant: 0,
  fast:    0.14,  // tap / hover / micro
  base:    0.22,  // selection, reveal, message-in
  slow:    0.42,  // page / section / chunk / list-item
  draw:    1.6,   // PathViz route, skeleton shimmer cycle
} as const;

export const STAGGER = 0.06;   // list children
export const STAGGER_TIGHT = 0.04; // dense rows (answer review)
```

### 1.3 Spring configs (named — NO bespoke literals anywhere else)

```ts
import type { Transition } from 'framer-motion';

export const SPRING = {
  /** Default expressive spring — gauges, rings, milestone pops, count-up sync.
   *  This REPLACES the 120/16 in gauge-dial & progress-ring (Surface 10.C #1)
   *  and the 200/22 in analyzing-step and 260/18 in path-viz (10.C #3,#4). */
  default: { type: 'spring', stiffness: 260, damping: 24 } as Transition,

  /** Snappy layout glide for the nav indicator (already shipped at 380/32). */
  nav:     { type: 'spring', stiffness: 380, damping: 32 } as Transition,

  /** Sheet / slide-over: travels distance, must not overshoot off-screen edge. */
  sheet:   { type: 'spring', stiffness: 320, damping: 34, mass: 0.9 } as Transition,
} as const;

/** Alias kept for current consumers (= SPRING.default). */
export const gaugeSpring: Transition = SPRING.default;

export const INSTANT: Transition = { duration: 0 };
```

Rationale for collapsing four springs into `SPRING.default` (260/24): Surface 10.C documents that the gauge runs 120/16 (over-damped, sluggish vs every other spring), AnalyzingStep runs 200/22 while rendering a gauge at 120/16 (two springs fighting on one beat), and PathViz markers run 260/**18**. Unifying on 260/24 makes the brand-signature instrument feel consistent with the milestone pops and nav slide. The `restDelta: 0.1` currently passed to the gauge's `useSpring` is retained (`{ ...SPRING.default, restDelta: 0.1 }`).

### 1.4 Token-to-surface map (the contract)

| Token | Drives |
|---|---|
| `EASE.standard` + `DURATION.fast` | button/tap/hover, option select |
| `EASE.standard` + `DURATION.base` | answer reveal, chat message in, microcopy |
| `EASE.standard` + `DURATION.slow` | page/chunk transition, list items, accordion |
| `EASE.exit` + `DURATION.base` | every `exit` (page, sheet, list, modal close) |
| `EASE.draw` + `DURATION.draw` | PathViz route, gauge first-paint arc |
| `SPRING.default` | gauge, ring, count-up sync, milestone, correct-feedback |
| `SPRING.nav` | nav-bar + bottom-nav `layoutId` indicator |
| `SPRING.sheet` | TutorSheet / mobile More sheet slide |

---

## 2. NAMED FRAMER-MOTION VARIANTS

All defined in `motion.ts`, all referenced by name from consumers. Each variant pairs with `reduce()` (see §5).

### 2.1 fadeInUp / staggerContainer / staggerItem

```ts
export const fadeInUp: Variants = {
  initial: { opacity: 0, y: 12 },
  enter:   { opacity: 1, y: 0, transition: { duration: DURATION.slow, ease: EASE.standard } },
  exit:    { opacity: 0, y: -6, transition: { duration: DURATION.base, ease: EASE.exit } },
};

export const staggerContainer: Variants = {
  initial: {},
  enter: { transition: { staggerChildren: STAGGER, when: 'beforeChildren' } },
  exit:  { transition: { staggerChildren: STAGGER_TIGHT, staggerDirection: -1 } },
};

export const staggerItem: Variants = fadeInUp; // same physics, parent owns the stagger
```

> Replaces the existing `listContainer`/`listItem`. Keep `listContainer`/`listItem` as aliases (`export const listItem = staggerItem`) so the 3 current consumers (`tutor-chat.tsx`, etc.) don't break.

### 2.2 pageEnter / beatTransition (chunk + route + phase swap)

```ts
export const pageEnter: Variants = {
  initial: { opacity: 0, y: 10 },
  enter: {
    opacity: 1, y: 0,
    transition: { duration: DURATION.slow, ease: EASE.standard, when: 'beforeChildren', staggerChildren: STAGGER },
  },
  exit: { opacity: 0, y: -8, transition: { duration: DURATION.base, ease: EASE.exit } },
};

/** The lesson chunk / exam phase / onboarding step swap. Alias of pageEnter. */
export const beatTransition: Variants = pageEnter;
export const chunkTransition = pageEnter; // back-compat alias for lesson-runner
```

### 2.3 sheetSlide (left/right/bottom) — the missing exit + slide (fixes 10.B #2,#3)

```ts
type Side = 'right' | 'left' | 'bottom';
const SHEET_FROM: Record<Side, object> = {
  right:  { x: '100%' }, left: { x: '-100%' }, bottom: { y: '100%' },
};
export const sheetSlide = (side: Side): Variants => ({
  initial: SHEET_FROM[side],
  enter:   { x: 0, y: 0, transition: SPRING.sheet },
  exit:    { ...SHEET_FROM[side], transition: { duration: DURATION.base, ease: EASE.exit } },
});

export const sheetOverlay: Variants = {
  initial: { opacity: 0 },
  enter:   { opacity: 1, transition: { duration: DURATION.base, ease: EASE.standard } },
  exit:    { opacity: 0, transition: { duration: DURATION.base, ease: EASE.exit } },
};
```

### 2.4 optionSelect (now WIRED — 10.B #1 / 10.D #1)

```ts
// already defined; the spec's change is that OptionButton MUST consume it.
export const optionSelect: Variants = {
  idle:     { scale: 1 },
  selected: { scale: 1, transition: { duration: DURATION.base, ease: EASE.standard } },
  tap:      { scale: 0.99, transition: { duration: DURATION.fast, ease: EASE.standard } },
};
```

### 2.5 answerReveal + checkDraw (feedback)

```ts
export const answerReveal: Variants = {
  initial: { opacity: 0, y: 4 },
  correct: { opacity: 1, y: 0, transition: SPRING.default },                       // satisfying lock-in
  wrong:   { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE.standard } }, // calm — no shake
};
export const feedback = answerReveal; // back-compat alias

export const checkDraw: Variants = {
  hidden: { pathLength: 0, opacity: 0 },
  drawn:  { pathLength: 1, opacity: 1,
            transition: { pathLength: { duration: 0.24, ease: EASE.standard }, opacity: { duration: 0.08 } } },
};
```

No error shake / no red flash is intentional (the design system forbids it; `motion.ts:96`). "Error/shake" in the deliverable list is therefore explicitly specified as **a calm settle, not a shake** — `answerReveal.wrong`.

### 2.6 masteryFill (gauge/ring) + milestonePop

The gauge is `useSpring`-driven, not a variant; its "variant" is the spring config + the count-up contract:

```ts
// In GaugeDial / ProgressRing:
const spring = useSpring(target, { ...SPRING.default, restDelta: 0.1 });
// Count-up readout is phase-locked by matching duration to the spring's settle:
const display = useCountUp(pct, 420);  // was 600 — see 10.C #5 fix below

export const milestonePop: Variants = {
  initial: { opacity: 0, scale: 0.8, y: 8 },
  enter:   { opacity: 1, scale: 1, y: 0, transition: SPRING.default },
};
```

### 2.7 shimmer (skeleton) — stays CSS, documented as a token

Keep the Tailwind keyframe (`shimmer 1.6s infinite`, `tailwind.config.ts:138-145`). It is a continuous loading affordance, NOT a Framer state transition — Framer is the wrong tool. The global reduced-motion rule already neutralizes it. No change except documenting `DURATION.draw` (1.6s) as its source.

---

## 3. PER-SURFACE MICRO-INTERACTIONS

| Surface | Variant / transition | Trigger | Meaning |
|---|---|---|---|
| **Marketing hero** | `staggerContainer` on wrapper + `fadeInUp` on each line, gated by `useHasMounted` | mount | Content assembles top-down; deference (chrome stays still, content arrives). |
| **Onboarding step swap** | `beatTransition` via `<AnimatePresence mode="wait">` (already in `onboarding-flow.tsx:157`); fix `step-shell.tsx:93` rail to `ease: EASE.standard` | phase change | Calm forward momentum through the funnel; one curve everywhere. |
| **Onboarding reveal (StepShell children)** | `staggerContainer` + `staggerItem` (rename of `stepVariants`/`itemVariants`, same physics) | step mount | Goal-gradient: each answer/field lands in sequence. |
| **Calibrate question swap** | horizontal slide `{ x: 24→0 }` in / `{ x: -24 }` out, `transition: { duration: DURATION.base, ease: EASE.standard }` (replace the `[0.2,0.6,0.2,1]` at `calibrate-step.tsx:119`) | next question | Spatial "advancing through the diagnostic." |
| **Lesson beat transitions** | `beatTransition` via `<AnimatePresence mode="wait">` (already wired `lesson-runner.tsx:271`); ALSO wrap the `!hasContent` empty branch (10.B #5) and the "objective complete" terminal inside the same AnimatePresence with a distinct `key` | phase/chunk change | No hard snap between orient→teach→practice→done OR into empty/terminal states. |
| **Answer feedback (practice)** | `answerReveal` (`correct`/`wrong`) + `AnswerCheckmark` drawing via `checkDraw` | answer checked | Correct = spring lock-in + emerald check draws; wrong = calm fade, no shake. |
| **Option select** | `OptionButton` consumes `optionSelect`: `animate={visual==='selected'?'selected':'idle'}`, `whileTap="tap"`, `variants={reduced?reduce(optionSelect):optionSelect}`. Keep CSS color/border wash (it's a token wash, fine). | tap / select / reveal | The "lock-in settle" the system designed (currently dead code at `motion.ts:88`). |
| **Mastery gauge / ring** | `useSpring({ ...SPRING.default, restDelta: 0.1 })` + `useCountUp(pct, 420)` | mount / value change | The signature instrument sweeps with the SAME spring as the rest of the app (no longer sluggish 120/16). |
| **Practice loop** | `fadeInUp` on each new question card via `AnimatePresence mode="wait"` keyed by question id | next question | Retrieval-practice rhythm; one question at a time. |
| **Exam timer** | NO entrance motion on the countdown digits (mono, `tabular-nums`). Under ≤60s remaining, a single `animate={{ opacity: [1, 0.55, 1] }}` 1s loop on the timer label only. Gauge/numbers must not bounce mid-exam. | per-second tick | Urgency without distraction; tabular figures prevent layout jitter. |
| **Exam phase swaps** | wrap `loading / active / submitting / done` (`exam-runner.tsx:195-218`) in `<AnimatePresence mode="wait">` with `beatTransition` (10.B #4); review cards use `staggerContainer`+`staggerItem` and MUST add `ease: EASE.standard` (currently omitted at `exam-runner.tsx:260`) | submit / phase | Landing on pass/fail result is a smooth settle, not a hard swap. |
| **Tutor sheet ("Ask the Chief")** | render `SheetContent` through `<AnimatePresence>` + `motion.div variants={sheetSlide('right')}` + overlay `sheetOverlay` (10.B #2,#3) | open / close | Actually slides in from the right and slides OUT on close (today it hard-cuts both ways). |
| **Tutor chat messages** | `fadeInUp` with `DURATION.base` (existing `messageMotion`), container `staggerContainer` | message append | New turn rises in; conversation feels live. |
| **Dashboard** | `staggerContainer` on the card grid + `staggerItem` per card; gauges animate on first in-view via `whileInView` (once) | route mount / scroll-in | Surface "feels alive, not static" (the system's stated goal). |
| **Nav (desktop + bottom)** | `layoutId={NAV_INDICATOR_LAYOUT_ID}` pill, `transition={SPRING.nav}` (already correct `nav-bar.tsx:58-61`) | route change | The indigo indicator glides between items — spatial continuity. |
| **Streak / milestone** | `milestonePop` (`SPRING.default`) | streak preserved / badge earned | Ethical variable reward — a satisfying pop, never shame. |
| **Button (CTA)** | `whileTap={pressTap}` (scale .97) + `whileHover={liftHover}` (y **−2**, was −1 — 10.E #1) | pointer | Perceptible affordance; press confirms the tap. |
| **Accordion / Tooltip / Popover / Select / Dropdown** | keep Radix + CSS `animate-fade`, ADD `data-[state=closed]:` exit utility (see §4) | open/close | Consistent fade; now with a graceful close. |

---

## 4. REPLACE EVERY RAW CSS TRANSITION FROM SURFACE 10.D

| # | Location | Current (raw CSS) | Replace with |
|---|---|---|---|
| 1 | `option-button.tsx:22,69` | `transition-[color,background-color,border-color,box-shadow] duration-med` + only `whileTap:{scale:0.99}` | Keep the COLOR wash as CSS (it's a token color transition, correct use). ADD the Framer `optionSelect` variant for the scale/settle: `animate`, `whileTap="tap"`, `variants`. This wires the dead `optionSelect` and gives the lock-in. |
| 2 | `progress-bar.tsx:30` | `transition-[width] duration-slow ease-standard` (CSS) while the sibling `ProgressRing` springs | Drive width with a Framer spring so both progress indicators share physics: `<motion.div style={{ width }} … >` where `const width = useSpring useMotionValue` mapped to `${pct}%`, `transition: SPRING.default`. (If a spring on `width` is undesired for layout reasons, the acceptable alternative is to make the RING use CSS too — but the spec's call is: unify on the spring.) |
| 3 | `dialog.tsx:28,48,49,50,64` | `data-[state=open]:animate-fade` only — enter-only, no exit, side variants `left`/`right` have NO animation | Two-part fix. **(a) Tailwind-only path:** add `slide-in-right/out-right`, `slide-in-left/out-left`, `slide-in-bottom/out-bottom` keyframes to `tailwind.config.ts` and apply `data-[state=open]:animate-slide-in-{side} data-[state=closed]:animate-slide-out-{side}` to each `sideClasses` entry; add `data-[state=closed]:animate-fade-out` to the overlay (L28) and center content (L64). **(b) Preferred (TutorSheet) path:** render `SheetContent`'s inner panel as `motion.div` with `sheetSlide(side)` inside `<AnimatePresence>` and the overlay with `sheetOverlay`. Use (b) for TutorSheet, (a) for the generic Dialog. |
| 4 | `reveal-step.tsx:290` + `class-date-step.tsx:101` | ad-hoc `transition-[border-color,background-color]` on "selectable card" tiles (same pattern as OptionButton, hand-rolled 3×) | Extract ONE `SelectableCard` motion treatment that consumes `optionSelect` (scale settle) + keeps the CSS color/border wash. All three selection surfaces (option, pace card, class tile) share it. |

Additionally (off-system easings, 10.C #2 — these are inline tweens that should reference the token, not "CSS" but same root cause):
- `step-shell.tsx:93` `ease: [0.2,0.6,0.2,1]` → `ease: EASE.standard`
- `calibrate-step.tsx:119` `ease: [0.2,0.6,0.2,1]` → `ease: EASE.standard`
- `class-date-step.tsx:124` `ease: [0.2,0.6,0.2,1]` → `ease: EASE.standard`
- `analyzing-step.tsx:62` `{stiffness:200,damping:22}` → `SPRING.default`
- `path-viz.tsx:77` `[0.4,0,0.2,1]` → `EASE.draw`; `path-viz.tsx:90` `{stiffness:260,damping:18}` → `SPRING.default` (or `milestonePop`)
- `exam-runner.tsx:260` `{duration:0.22}` → `{ duration: DURATION.base, ease: EASE.standard }`
- `use-count-up.ts:14` default `600` → `420` so the readout settles with the 260/24 spring (10.C #5 phase-lock)

---

## 5. prefers-reduced-motion STRATEGY

Two layers, both already present — keep both, and make the JS layer the authority for Framer.

**Layer 1 — CSS kill-switch (`globals.css:189-198`):** neutralizes CSS `animation`/`transition` (skeleton shimmer, dot bob, fade keyframes, the dialog `animate-*` utilities). Leave as-is.

**Layer 2 — JS gate (the authority for Framer Motion).** Critical correction to the recon brief: the CSS rule does NOT stop Framer's JS-driven `useSpring`/tween/`AnimatePresence`. Every Framer consumer MUST gate via `useReducedMotionSafe()` (the single impl at `src/lib/motion/use-reduced-motion-safe.ts`). The exact pattern:

```ts
const reduced = useReducedMotionSafe();
// variant set: strip transitions → resolve to final state instantly
const v = reduced ? reduce(beatTransition) : beatTransition;
// presence/initial gate so SSR + reduced motion paint the final state
<motion.div variants={v} initial={reduced ? false : 'initial'} animate="enter" exit={reduced ? undefined : 'exit'} />
```

`reduce(variants)` (already in `motion.ts:54`) swaps every nested `transition` for `INSTANT`. For springs (`useSpring`), gate the `useMotionValue` initial to the final value (the gauge already does: `useMotionValue(animated ? 0 : pct)`); for `useCountUp`, it already jumps to the final value when reduced.

### Degradation policy (per animation class)

| Class | Reduced-motion behavior |
|---|---|
| Page / chunk / step / exam-phase swaps (`beatTransition`) | **Opacity-only** (y → 0 instantly via `reduce()`); content still cross-fades subtly, no movement. Acceptable because opacity-only is vestibular-safe. |
| List / stagger (`staggerItem`) | **Disabled** — items appear at final position, no fade-up, no stagger (`reduce()` + `initial={false}`). |
| Sheet slide (`sheetSlide`) | **Disabled slide → opacity-only**: panel appears/disappears via `sheetOverlay` opacity; no x/y travel. |
| Option select / button press/hover | **Disabled** — no scale, no lift (already: `reduced ? {} : motionProps` in both files). CSS color wash remains (and is itself near-instant under Layer 1). |
| Answer reveal + checkmark draw | **Opacity-only** — feedback appears; checkmark renders fully drawn (`answer-checkmark.tsx:47` already does `pathLength:1` when reduced). No spring overshoot. |
| Gauge / ring sweep + count-up | **Disabled** — render final arc/needle + final number instantly (`animate={false}`, `useMotionValue(pct)`, `useCountUp` jumps). The instrument is fully readable, just static. |
| Nav indicator (`layoutId`) | **Disabled slide** — drop `layoutId` when reduced so the pill simply appears under the active item (already: `layoutId={reduced ? undefined : …}` at `nav-bar.tsx:58`). |
| PathViz route draw | **Disabled** — `pathLength:1` from the start, markers at scale 1 (already gated at `path-viz.tsx:74,87`). |
| AnalyzingStep beat | **Disabled + skip the theatrical timers** — already returns a static gauge and calls `onDone()` immediately when reduced (`analyzing-step.tsx:28-30`). Keep. |
| Skeleton shimmer / typing-dot bob | **Disabled** by Layer 1 CSS (static block / static dots). No JS change. |
| Exam timer ≤60s pulse | **Disabled** — no opacity loop; rely on the numeric value alone. |

This gives a coherent rule: **movement (x/y/scale/spring) is removed; opacity-only cross-fades are retained for orientation; instruments and content always render their final, fully-legible state with zero layout shift.**

---

## Implementation order (lowest-risk → highest-value)

1. **Token consolidation** in `motion.ts` (§1) + onboarding `motion.ts` re-exports — fixes 10.C #2 easings and #1/#3/#4 springs in one pass (2 HIGH findings resolved by import changes).
2. **Gauge/ring spring** → `{ ...SPRING.default, restDelta: 0.1 }` + `useCountUp(pct, 420)` (HIGH, 10.C #1/#5).
3. **Wire `optionSelect`** into `OptionButton` (MED, 10.B #1 / 10.D #1) and extract `SelectableCard` (10.D #4).
4. **Sheet slide + exit** via `sheetSlide`/`sheetOverlay` + Tailwind side keyframes (MED, 10.B #2,#3 / 10.D #3).
5. **Exam-runner AnimatePresence** wrap + review-card ease (MED, 10.B #4 / 10.C-adjacent).
6. **Lesson empty/terminal** inside AnimatePresence (10.B #5); **button hover** y −2 (10.E #1); **ProgressBar** spring (10.D #2).

Every step references the §1 tokens — after this, grepping the codebase for a raw `[0.2, 0.6` , `stiffness: 120`, `stiffness: 200`, or `damping: 18` should return zero matches outside `motion.ts`.