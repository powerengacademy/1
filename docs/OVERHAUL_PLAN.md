# Power Eng Academy — Platform Overhaul: Synthesis, Architecture & Decision Log

> **Status:** living document. Written 2026-06-27 at the start of the full-platform optimization pass (branch `opus-platform-overhaul`). This is deliverable #1 (synthesis) + the architecture + the running founder-decision log + the resume checkpoint. Updated as work lands.
>
> **Baseline at start (verified green):** `tsc` clean · `next lint` clean · **445 unit tests pass** (1 skipped, 59 files) · branch `opus-platform-overhaul` off `main`.

---

## PART 1 — ONE-PAGE SYNTHESIS

### What exists (and is genuinely good — preserve it)
- **A real, contracts-first Next.js 14 app.** Shared Zod/TS types in `src/contracts/` are the single source of truth; strict module boundaries (catalog, learning, practice, dashboard, payments, tutor, onboarding, marketing, academy). ESLint forbids cross-layer imports.
- **Engine cores are real, pure, deterministic, and unit-tested:** adaptive selection (ZPD by topic mastery), mastery EMA, SM-2 SRS, exam grading (65% pass mark, answers stripped pre-submit), the readiness gate (exam-ready = *every objective ≥65% AND ≥2 timed mocks ≥70%* — honestly gated), the next-best-action resolver (6-priority, always returns an action).
- **The pedagogy spine is one designed-once template** (`lesson-flow.ts`) rendered by one runner (`lesson-runner.tsx`): ORIENT → segmented beats → worked-example-before-calc → faded practice → concept-tagged checks → consolidation/misconception → elaborated feedback → varied retrieval. Content rendered verbatim (accuracy-safe). KaTeX in bodies, plain-text in question stems.
- **Security is most of the way there:** RLS enabled on **all 28 tables**; paywall enforced **server-side at two layers** (app `access.ts` gates + DB `has_course_access()` in `lessons_read`/`questions_read` RLS) and re-checked on grade routes (402). Service-role is server-only. Content gate is **closed by default** — `VERCEL_ENV==='production'` hard-ignores draft content, so unverified content structurally cannot reach a real student.
- **The tutor cap IS enforced server-side per tier** (the PHASE_3-8 doc claiming it isn't is stale). Offline deterministic coach fallback exists.
- **Motivation system (Phase 3) shipped and wired:** FirstBeginMoment, MotivatorCard, ReturnGreeting, StudyLog (momentum, no streaks/shame). Reduced-motion-safe throughout.
- **Honesty moat is largely holding in shipped code:** no `$850/paper` (a `seo.test.ts` assertion enforces its absence), pass rate shows literal `—`, "Ask the Chief" persona not "AI tutor". Only two known live violations: `definitive` (×2) and `personal instructor` on the homepage.
- **Content:** 227 published lessons / ~2,927 original questions (3,487 served rows), restructured to the 8-element template, 1 wrong key in 1,830 found & fixed, SME-reviewed (1st-class chief). **118/227 lessons have the cycle-1 distractor-parity fix; 109 still carry the length-tell** (known, intentional, founder's content loop — *not mine to touch*).

### What's weak / stale / missing (what I'll change)
- **Pricing model is mid-pivot.** Shipped = $149/mo All-Access everywhere; target (your brief + `PRICING_AND_LAUNCH_STRATEGY.md`) = **per-paper Paper Pass headline**. Requires a new **PaperCode data dimension** (today the model is only `ClassLevel` '3rd'/'4th'), reconciled pricing constants, a rewritten funnel (class cards → paper cards), reconciled tutor caps, and new Stripe SKUs (founder-gated).
- **No free waitlist flow** with Founder-Rate lock + build-in-public anticipation (only generic email capture exists).
- **No programmatic SEO pages** (per-class/per-paper/per-topic), only 2 blog posts; founder page is a placeholder.
- **Analytics is a dead seam:** `track()` exists but is called **nowhere**; only `client_error` fires. No founder/admin metrics surface. Token metering is a stub (writes 0/0).
- **Vocabulary inconsistency** (the audit's named risk): the same hierarchy level is called Paper/Chapter/section/objective/unit/topic across files. Canonical decided: **Class > Paper > Chapter > Objective > Lesson**; `/curriculum` + the dashboard layer still say "topic".
- **Readiness shown 4 different ways** to one learner (`/onboarding/plan`, `/academy`, `/dashboard` vs 80 no-mock-req, `/learn` the real gate). `/dashboard` progress is diluted by section-parent rows (ALIGNMENT_SPEC §1).
- **Course map**: `/learn` accordion + orphaned `/curriculum` overlap; no Khan/Duolingo CourseMap, no true resume cursor, breadcrumbs only on deep pages.
- **Funnel breaks:** mobile "Start free" bypasses the funnel; reveal/plan paywall trapped in `max-w-sm` so the 3-card grid can never render; Button `loading` shows no spinner.
- **Anon RLS gap:** logged-out users 404 on every lesson body/question (no `anon` policy + no free/preview flag) → SEO + first-lesson-free not enforced at the data layer.
- **No reader/flashcard learning modes; no Practice-Exam-Subscription SKU; no exam navigator on mock/chapter; no per-distractor "why wrong" on practice.**
- **Two visual specs coexist** (V1 warm-paper/brass vs V2 indigo/bright). **V2 is current** (shipped vivid-indigo `#4F46E5`); V1 `UI_DESIGN_SPEC.md` is stale.

### The core product truth I'm building toward
Make the credential feel **achievable** at first sight (the course map + a readiness number at zero that begs to move), make the learning feel **easy** (invisible science), make the experience **pull forward** (ethical dopamine: goal-gradient readiness, quantified-mastery wins, progress-is-permanent). Every claim provable. The honesty moat is the moat.

---

## PART 2 — RECONCILED CONFLICTS (authority order)

When docs disagree, this is the resolution order I'm binding to:

1. **This brief (2026-06-27) + `PRICING_AND_LAUNCH_STRATEGY.md`** → newest strategy. **Paper Pass is the headline.** $149/mo demoted to a bridge.
2. **`PROJECT_STATE.md` + `ALIGNMENT_SPEC.md` (2026-06-24)** → governance + app-layer diagnosis. Binding on *process* (content freeze, serial-not-swarm for the coupled engine, snapshot-before-content-writes, diagnose-before-changing).
3. **`MARKETING_FUNNEL_BLUEPRINT.md` + `PHASE_3-8_UX_SPEC.md` + `PHASE_8_IMPLEMENTATION_BRIEF.md`** → UX/funnel/IA execution detail. Authoritative on *structure/copy/motion*, **except** their $149-centric pricing and "150/day AI tutor" framing, which §1 supersedes.
4. **`VISUAL_DIRECTION_V2.md`** supersedes `UI_DESIGN_SPEC.md` (V1) on palette/type/motion.
5. **`CLAUDE.md` / `BUILD_BRIEF.md` / `README.md` / `docs/ARCHITECTURE.md`** → original mandate; **superseded** wherever they show old prices ($39/$349), superlatives ("definitive", "best teacher", "AI instructor"), or "$850/paper". Honor their architecture/contracts rules only.

### Honesty rules (non-negotiable, applied to all shipped copy)
- Never "AI tutor" / "chatbot" / "AI-powered" / "personal/human instructor". Describe the tutor by *behavior* ("knows which lesson you're on, knows your weak spots"). Persona = "the Chief" / "Ask the Chief". (Your brief uses "AI tutor" descriptively — I keep the established shipped-copy rule, which your honesty-moat clause reinforces.)
- No superlatives without cited proof (no first/best/definitive/world-class/revolutionary). **Kill `definitive` and `personal instructor` on the homepage.**
- Anchors: **"$1,400–1,500 in PanGlobal books for a full 4th class — before a single hour of teaching"** (and $600+/paper, ~$2,400 for 3rd materials); re-exam **$113.10** (ABSA, checkable); raise **$8,000–15,000+/yr**; incumbent PE101 **$675 (4th) / $875 (3rd)**. Never `$850/paper`.
- No fake scarcity / countdowns / "spots left" / decoy tiers. Founder Rate is real urgency (locks for life, rises on a named date at launch). "Illustrative sample" chip on any ungrounded gauge. Pass rate stays `—` until earned.
- Numbers come from constants/data, never hardcoded in copy.

---

## PART 3 — FOUNDER-LEVEL DECISIONS I'M MAKING (review these)

Per the brief ("make the best choice, implement it, note it clearly"):

- **D1 — Adopt Paper Pass as the headline now**, including on the waitlist pricing page (it's what waitlisters lock the Founder Rate against). $149/mo kept only as a demoted bridge tier. *(Directly from the brief; flagged because it touches contracts + tests.)*
- **D2 — Build a real PaperCode dimension** (4A, 4B, 3A1, 3A2, 3B1, 3B2) as additive catalog/pricing metadata, with honest **class-level fallback** for any per-paper datum that doesn't exist yet (never hardcode "156 objectives"). This is the prerequisite the funnel blueprint flags.
- **D3 — Fully wire per-paper Stripe checkout (REVISED 2026-06-27 per founder).** Build the complete free→paid launch flow end-to-end: account creation → free First Shift → Paper Pass / Class Pass / Career Pass purchase. Checkout resolves Stripe prices by **lookup_key** at request time, so the founder's only remaining payment action is **creating Stripe Prices with the exact lookup_keys this code defines + supplying the env secrets** (see `docs/STRIPE_SETUP.md`, to be written). No waitlist.
- **D4 — Bypass the waitlist (REVISED 2026-06-27 per founder).** No "join the waitlist" holding page. Target is a launch-ready product. Founder Rate can still ship as a real, honest discount on the live pricing (locks for early users, rises on a named date). The $49 Charter Deposit + Lifetime Career Pass remain founder-gated/optional.
- **D5 — Keep the per-tier tutor caps** (Free 10 / Practice 0 / Paper Pass 60 / Career 400 / Corporate 600). The blueprint's "150/day" is reconciled away. "Adaptive tutor", never "AI tutor".
- **D5b — $149/mo = the Practice Exam Subscription (founder-confirmed 2026-06-27).** A distinct product #2 (a new `practice` tier): full question bank + practice exams + exam simulator + readiness, but NO guided lessons (RLS) and NO tutor (cap 0). Upsells into a Paper Pass. There is **no** full-platform monthly bridge — the full platform is sold only via Paper/Class/Career Pass.
- **D6 — Marketing question count = 2,927** ("original questions, independently audited, zero wrong keys") per the brief's blessed FACTS. *Flag:* served rows are 3,487 and `price-step.tsx` hardcodes 2,927 — I'll centralize the number in one constant and surface the 2,927-vs-3,487 reconciliation for your confirmation.
- **D7 — V2 (indigo) is the design source of truth.** I'll add a "superseded" banner to `UI_DESIGN_SPEC.md` rather than delete it.
- **D8 — Sequencing:** Domain 1 (marketing + waitlist, launch-critical) and the Domain 5 launch-mandatory security items first; the coupled engine alignment (Domain 3 progress→checkpoints→adaptive) done **serially, not swarmed**, per `PROJECT_STATE`.

---

## PART 4 — ARCHITECTURE & SEQUENCED PLAN

**Method:** read-only fan-out (workflows) for understanding/review; **serial, diagnose-first edits** for coupled code; parallel agents only for genuinely independent, file-disjoint work. Git checkpoint + green build/lint/tsc/test at every increment. **No content-table writes** (content is frozen); if ever needed → git checkpoint + Supabase snapshot first.

### Stage A — Foundation: the paper dimension + pricing contracts *(do first; everything in Domain 1 rides on it)*
1. PaperCode type + per-paper labels/metadata (additive in `src/contracts` + `catalog/labels.ts` + `data/funnel-questions.ts`).
2. Paper Pass pricing constants + price keys (`constants.ts` `PRICES_CAD`, `payments/pricing.ts`); reconcile bundles; demote $149. Update affected unit tests + `seo.test.ts`.
3. Centralize marketing FACTS (counts, anchors, caps) in one module so copy never hardcodes.

### Stage B — Domain 1: Marketing site + funnel + live signup→purchase + SEO *(launch-critical)*
Hero (achievable-in-3s), full homepage narrative, Canadian-advantage block, founder story scaffold, Paper Pass price reveal (3 cards, Hick's), the 8-step paper-first funnel (fix the mobile bypass, the `max-w-sm` trap, the Button spinner, split reveal into path+pace, exam-date capture), **the live free→paid launch flow** (account creation → free First Shift → Stripe checkout for Paper/Class/Career Pass, lookup_key-resolved), programmatic SEO (per-class/paper/topic) + structured data + sitemap + MDX blog architecture + canonical fix. **No waitlist.**

### Stage C — Domain 5: Security, fraud prevention & foundations *(launch-mandatory)*
Anon free/SEO lesson policy (free/preview flag + scoped anon RLS), reconcile the two paywall layers (past_due / pass-guarantee), ToS/Privacy/PIPEDA pages with "access until you pass" terms, perf (skeletons), a11y (AA contrast on `--ink-3`, `(auth)` skip link, KaTeX overflow).

**C-Analytics (founder-requested — "user analytics built in"):** the `track()` seam exists but fires nothing today. Build a typed event taxonomy (`src/lib/analytics/events.ts`) + client + **server-side capture**, then instrument every meaningful event as surfaces are built: funnel step views, paper selected, diagnostic done, signup, checkout start/success/cancel (server, via webhook), lesson start/complete, mastery pass, exam start/submit, tutor message, day-2/7 return. Build a **founder metrics dashboard** (admin-gated route) computed from owned DB tables (the north-star verified pass rate from `pass_reports`, funnel conversion, signups, active users, lesson/exam completion, tutor usage + cost) — self-contained, not dependent on PostHog being configured.

**C-Fraud (founder-requested — "prevent stealing data and sharing accounts"):**
- *Account sharing:* new `user_sessions` (user_id, device hash, ip, ua, created/last_seen, revoked) + `account_flags` tables. Record a session on login; `enforceConcurrentSessions()` counts distinct active devices in a rolling window; **default posture = soft cap (~3 devices) → warn + flag; hard cap at egregious (many devices/IPs) → require re-auth**; flag impossible-travel / many-distinct-IPs. Cap + posture are config knobs (founder-tunable). The per-user learner model degrading under sharing is the honest natural deterrent.
- *Data theft / scraping:* **rate limiting** — a Postgres-backed fixed-window limiter (`src/lib/security/rate-limit.ts`, no new infra) applied to `/api/tutor` (burst, on top of the daily cap), the grade routes, auth endpoints, and content reads → `429`. **Access-volume anomaly:** log content fetch volume per user/hour; flag abnormal pulls (scraping) to `account_flags`. Keep answer keys **server-only** (already enforced via `PublicQuestion`); never expose the full bank in one response (practice serves one adaptive Q; exams serve a bounded assembled set). Per-paper entitlement (A2) bounds what any account can reach at all.
- *Admin review:* flagged accounts surface in the founder dashboard for action.

### Stage D — Domain 2: First-login + navigation *(achievability moment)*
Vocabulary unification (Class>Paper>Chapter>Objective>Lesson everywhere), CourseMap (MAP+CLIMB), true resume cursor, 4-level breadcrumbs, fix post-auth landing, single readiness number everywhere, retire/repurpose `/curriculum`.

### Stage E — Domain 3: Learning experience + dopamine *(SERIAL — coupled engine)*
Fix `/dashboard` progress dilution + unify readiness to the real gate (ALIGNMENT_SPEC §1); decide `/exam` mastery feed; exam map / mastery grid / readiness trajectory; ethical dopamine mechanics; learning modes (reader, flashcard, Practice-Exam product); per-distractor rationale; exam navigator + flag-for-review. **One serial pass; no swarm on progress→checkpoints→adaptive.**

### Stage F — Domain 4: Teaching structure & delivery
Template-adherence verification, multi-angle coverage audit (flag thin/single-angle objectives for founder — never fabricate), SRS/readiness validity checks, surface practice exams/resources. Structure/sequence/delivery only.

### Stage G — Motion/animation system pass + final report
Consolidate `motion.ts`, align gauge/ring springs, sheet slide/exit, reduced-motion audit. Then deliverables 3+4 (final report + incomplete list).

---

## PART 5 — PROGRESS / RESUME LOG

- **2026-06-27** — Understanding workflow complete (12 agents). Baseline green recorded. Synthesis + plan written (this doc). Founder decisions D1–D8 logged.
- **2026-06-27** — Founder redirect: **bypass waitlist, build for full launch, founder supplies Stripe codes only.** Revised D3/D4.
- **2026-06-27** — **Stage A1 shipped (green: 449 tests, tsc, lint).** Additive pricing/paper foundation: `PaperCode`/`PAPER_META`/`PAPER_TO_CLASS`/`PAPERS_BY_CLASS` in contracts; Paper Pass + Class Pass + Career Pass prices in `PRICES_CAD`; `PAPER_PASS_4TH/3RD` price keys + `paperPassPrice`/`paperPassPriceKey` helpers; rebuilt `PRICING_PLANS` ladder (Free / Paper Pass hero / Class Pass / Career Pass / Teams); checkout allowlist + tests updated; `docs/STRIPE_SETUP.md` written (founder Stripe contract).
- **2026-06-27** — **Stage A2 shipped (green: 458 tests, tsc, lint).** Per-paper entitlement, end to end: migration `0016` (`enrollments.paper_id` nullable, paper-aware unique indexes, `paper_id_for_topic` + `has_topic_access` predicate; `lessons_read`/`questions_read` repointed at it — **also reconciles the past_due/pass-guarantee divergence between the two paywall layers from ALIGNMENT_SPEC §6**); `Entitlement.paperId` + paper-aware `resolveAccess(set, courseId, paperId?)` + `loadAccessForPaper`; entitlements/data/webhook-logic/fulfillment (paper-scoped idempotent grant) + checkout (`paperCode`→`paperId` resolution) wired; `database.types.ts` updated; +9 tests incl. the core guarantee (a Paper Pass never unlocks another paper).
  - **Follow-ups noted:** (a) founder/CI must run `supabase db push` to apply `0016`–`0018` to the live DB (then `npm run db:types` to regenerate — the hand-edits match); (b) per-paper mock-page gating (`/learn/mock/[paperId]`) should call `loadAccessForPaper` — wire when touching the exam/learning module (content RLS already bounds the questions regardless).
- **2026-06-27** — Zoom-out audit → founder confirmed **$149/mo = Practice Exam Subscription** (product #2). **Stage A3 shipped (green: tsc, lint, 459 tests, AND `next build` ✓).** New `practice` tier end to end: enum migration `0017` + RLS `0018` (`has_practice_subscription`; `questions_read` admits practice, `lessons_read` does not); `PRACTICE_MONTHLY` price key replaces `all_access_monthly`; practice-aware `resolveAccess`/`hasAnyAccess`; tutor route denies practice (403 upgrade); `PRICING_PLANS` Practice card; `TUTOR_FAIR_USE.practice=0`. **Also: rebuilt `/pricing` to the Paper Pass model** (killed "personal instructor" + "definitive" + "$149 All-Access" copy; honest anchors; PlanCard ladder; Practice section) and fixed homepage metadata + ladder. First real Stage B surface. **Next: Stage B proper — hero/homepage narrative, the paper-first funnel rebuild, SEO programmatic pages + blog, with analytics instrumented inline.**

### Founder action items surfaced (the true launch gate — cannot be delegated)
- [ ] **Stripe (the one thing you said you'd provide):** create Stripe Prices with the exact lookup_keys defined in `src/contracts/constants.ts` (documented in `docs/STRIPE_SETUP.md`), and supply `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_*` keys in env. Everything else for payments is wired.
- [ ] Confirm 2,927 vs 3,487 question count for marketing copy (D6).
- [ ] Per-fact human verification of safety-critical content (the 109 remaining cycle-1 lessons + enriched/net-new content authored after the SME review).
- [ ] Decide: $49 Charter Deposit, Lifetime Career Pass, exact Founder-Rate %, "rises on [date]" trigger.
- [ ] Provide live keys when needed: Anthropic (tutor), Stripe, analytics (PostHog/Plausible), email (Resend/Postmark).
- [ ] Approve brand/legal copy (ToS, Privacy, "access until you pass" terms, "not affiliated" disclaimers).
