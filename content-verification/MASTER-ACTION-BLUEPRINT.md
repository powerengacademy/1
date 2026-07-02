# MASTER ACTION BLUEPRINT — from review verdicts to market supremacy

_Created 2026-07-01 from the 17-agent market/product/launch review (6 market researchers + 5 product auditors + dual synthesis + 3 adversarial skeptics + completeness critic), grounded against the live site, the production DB, and this repo. Supplemented by a 5-agent evidence workflow (fullsteamahead teardown, SEO ground truth, CSA B56, unit economics, legal/IP/tax)._

**This document is the execution source of truth.** It supersedes nothing — it *sequences* everything: `LAUNCH-READINESS-AND-WAKEUP-CHECKLIST.md` (founder keys), `docs/GO-LIVE.md` (live flip), `FEATURE-ROADMAP.md` (product vision), `MASTER-REDESIGN-BLUEPRINT.md` (design) all remain valid and are referenced by phase. Update the **Build-status ledger** (bottom) as items land.

---

## The operating principle: make every claim true, then make every claim loud

The review's adversarial skeptics returned three verdicts. This blueprint exists to overturn all three:

| Claim | Verdict (2026-07-01) | What overturns it |
|---|---|---|
| "Best product a Canadian candidate can buy today" | **REFUTED** — cannot be purchased (Stripe unset); serves only 4th/3rd class | Phase 1 (open the store) + Phase 6 (breadth later) |
| "Launch-ready modulo a 30-min checklist" | **PARTIALLY HOLDS** — checklist is TEST-mode-only; honesty gaps are P0 | Phase 0 + Phase 1 |
| "New standard for digital education" | **REFUTED** — 6.5/10 vs Duolingo/UWorld/Brilliant rubric; marquee claims not code-backed | Phases 2, 3, 6 (credible path to 8.5–9) |

The single organizing insight from the review: **our moat is honesty, and today the honesty brand ships claims its own code and database contradict.** Every phase below either makes a claim true, makes the product buyable, or makes it findable. Nothing else made the cut.

**Effort key:** S = hours · M = 1–3 days · L = 1–2 weeks. **Owner:** FOUNDER (needs keys/identity/decisions) · CODE (agent-buildable) · BOTH.

---

## PHASE 0 — TRUTH RECONCILIATION _(before ANY traffic · ~2 dev-days CODE + 3 FOUNDER decisions · blocks launch)_

> Why first: a near-twin-name competitor exists whose cheapest attack is a screenshot. Every item here is a place where marketing says X and the code/DB says not-X. These are Competition Act s.74.01 exposure AND brand-fatal for an honesty-positioned product. None need new features — only rendering truths we already compute, or rewording claims to match reality.

### 0.1 The verification claim _(CODE S + FOUNDER decision · P0)_
- **Reality:** `verified_by` is NULL on all 3,528 question rows; `human_verified` was batch-stamped at import; the audit trail is AI-audit + a 45-question human spot check. The founder holds a 4th-class ticket and is studying for his 3rd — not a 1st-class chief.
- **Live claims:** "Every question independently audited by a third party … whole bank signed off by a 1st-class chief power engineer" — `src/app/(marketing)/page.tsx:385`, `src/app/(marketing)/science/page.tsx:20,69,150` (review-verified strings). Our own ToS §7.6 disclaims exactly this kind of representation.
- **Fix:** replace everywhere with the strongest *literally true* statement, e.g.: "Every question carries a written explanation. The full bank went through a documented audit-and-remediation pipeline (`content-verification/` changelog, snapshots, 130 flagged items corrected), and every error report is fixed in public." Wire the **Question Bounty** provenance stamp (FEATURE-ROADMAP #26) so verification becomes a *visible process*, not a static claim.
- **FOUNDER DECISION #1:** choose the canonical verification sentence (options drafted in §Decision Register). If a named third-party audit is wanted later, commission one — do not claim it before it exists.
- **Acceptance:** zero occurrences of "independently audited"/"third party"/"1st-class chief sign-off" that the DB cannot substantiate; `/science` "Three gates" section matches the actual pipeline.

### 0.2 The personalization reveal — render the truth we already compute _(CODE S–M · P0)_
- **Reality:** shipped comments read "Diagnostic scores DO NOT affect the path … it creates investment" (`src/modules/onboarding/components/onboarding-flow.tsx:37`, `analyzing-step.tsx:17`) while funnel copy promises "every answer tunes your path". The diagnostic's real readiness/strong/weak IS computed (`reveal-client.ts:99-145`) and then ignored by RevealStep.
- **Fix (an afternoon, per the audit):** render the computed baseline at the reveal — strongest topic, weakest topic, starting readiness, and make the first recommended lesson actually derive from the weakest diagnosed area. Where the path genuinely doesn't personalize, say what the diagnostic IS for ("your baseline — the gauge starts here"). Delete the theatre comments.
- **Acceptance:** the reveal screen displays diagnostic-derived data; copy promises only what happens; no "creates investment" comments in the tree.

### 0.3 Free-tier tutor: gate and copy must agree _(CODE S + FOUNDER decision · P0)_
- **Reality:** marketing positions "10 tutor messages/day" on Free, but `src/app/api/tutor/route.ts:67-84` returns 402 for free accounts before the cap is consulted. (Mitigation noted by the skeptic: the live pricing card correctly excludes the tutor from Free — the inconsistency is between surfaces.)
- **FOUNDER DECISION #2:** (a) enable a real free taste (10/day; unit-economics research shows the marginal cost — see §7.4) — recommended, it also answers the copycat's 20/day; or (b) remove every "free tutor" mention. Either is honest; pick one.
- **Acceptance:** the API behavior and every marketing surface state the same thing.

### 0.4 Pricing honesty: the access window _(CODE S + FOUNDER decision · P0)_
- **Reality (sharpened by the unit-economics evidence):** the LIVE pricing page promises "No six-month meter… stays live while you study; sleeps after ~18 months inactivity" while ToS §11.7 AND the shipped `ACCESS` constants implement exactly a six-month default window with a nine-month hard cap, reopening ONLY on a failed exam result. An active month-10 studier who hasn't sat the exam yet is contractually cut off with no remedy — the marketing is a misrepresentation risk against our own ToS (Competition Act s.74.01).
- **FOUNDER DECISION #3:** reconcile in ONE direction. Recommended (and cheapest — the tail-cost model in §7.4/Appendix A4 prices the whole guarantee at ~CA$7–11 per sale): **make the ToS and code match the marketing** — access live while studying, ~18-month inactivity sunset, reopen on fail OR on demonstrated active study (auto-extend while ≥N study events/month). Alternative: keep 6/9 months and strip "no meter" from every surface — legal either way, but weaker positioning.
- **Acceptance:** ToS §11.7, the `ACCESS` constants, /pricing, the funnel price step, and the Guarantee Ledger (`/account`) all state the identical window; the disclosure appears at point of sale, not only in ToS.

### 0.5 One pacing model _(CODE S · P1)_
- 80h `curriculum.studyHours` vs 180h `FULL_PREP_HOURS` can render green "~13 weeks" directly above amber "at least ~3.5 months" on one reveal screen (`reveal-step.tsx:87-102`). Pick the defensible number (the conservative one), derive both readouts from it.

### 0.6 Identity + support surfaces _(BOTH S · P1)_
- `/about` 404s while the brand claims "a real, named founder" → build /about: name, ticket class (accurately), photo, why he built it, the build-log link. **FOUNDER supplies:** name/photo/consent, 1 hour.
- `/help` is login-walled to prospects → un-gate it (FAQ is marketing surface).
- Blog "1st-class chief" claim → reconcile with reality (same as 0.1).

### 0.7 Misc claim/copy sweep _(CODE S · P1)_
- Mocks hardcode 100 questions while `papers.question_count` is NULL — **FOUNDER DECISION #4:** confirm the real SOPEEC per-paper count (public in ABSA/SOPEEC exam guidance; the evidence workflow checks) and encode per-paper blueprints (ties to 6.6).
- Sweep for any remaining superlatives the code can't back (grep list in ledger).

**PHASE 0 EXIT CRITERIA:** a hostile reader with DB access and the repo cannot find one marketing sentence the system contradicts. This is the precondition for every later phase — traffic amplifies whatever is true AND whatever is false.

---

## PHASE 1 — OPEN THE STORE _(FOUNDER ~1 focused hour of dashboards + CODE verification pass · launch day)_

> The wakeup checklist (`LAUNCH-READINESS-AND-WAKEUP-CHECKLIST.md`) remains the step-by-step; this phase adds the two things the skeptic proved it omits: the env var that is actively WRONG, and the LIVE-mode flip (`docs/GO-LIVE.md` §5/§7).

| # | Action | Owner | Time | Notes |
|---|---|---|---|---|
| 1.1 | **Set `NEXT_PUBLIC_SITE_URL=https://powerengacademy.com` in Vercel prod + redeploy — DO THIS TODAY, independent of launch.** | FOUNDER | 2 min | Currently `powerengineerpro.ca` (NXDOMAIN): poisons every canonical, robots.txt Host/Sitemap, 16 sitemap URLs, 15 JSON-LD @ids, og:url, AND auth magic-link/reset redirects (`src/modules/auth/actions.ts:53-60`). Verified live on robots.txt 2026-07-01. |
| 1.2 | Rotate the exposed Resend key; set `RESEND_API_KEY`, `EMAIL_FROM` | FOUNDER | 5 min | Key pasted in chat historically = compromised. |
| 1.3 | Set `ANTHROPIC_API_KEY`, `CRON_SECRET`; confirm `SUPABASE_SERVICE_ROLE_KEY` | FOUNDER | 5 min | Without the Anthropic key the Chief silently serves a 3-question demo (`service.ts:42`) — after Phase 2 also add a loud admin alarm for this state (CODE). |
| 1.4 | Stripe **TEST**: 7 Prices by exact `lookup_key` + webhook + secrets; run the 4242 purchase AND refund-revocation test | FOUNDER | 20 min | Checklist step 3 verbatim. |
| 1.5 | Stripe **LIVE** flip per `docs/GO-LIVE.md` §5: live keys, live Prices (same lookup_keys), live webhook; **one real purchase + refund** | FOUNDER | 20 min | The step the checklist omits. A store that can't take real money isn't launched. |
| 1.6 | Supabase Auth hardening: leaked-password protection ON (confirmed OFF today), GoTrue rate limits, SMTP via Resend | FOUNDER | 10 min | Shared relay ≈ 2 emails/hour WILL choke launch signups. |
| 1.7 | Cloudflare 301s for alt domains; buy powerengineeracademy.ca | FOUNDER | 10 min | Also: watch `powerengineerpro.ca` expiry — if it lapses, the copycat could register the residual-link domain. Consider keeping it renewed + 301'd (cheap insurance). |
| 1.8 | Post-flip smoke: purchase→access→/learn; refund→revoke; magic link lands on powerengacademy.com; robots/sitemap/canonicals correct; GSC property added + sitemap submitted | BOTH | 30 min | Adds Google Search Console — index recovery baseline for Phase 4 (the SEO researcher documents today's index state). |
| 1.9 | Tokenized `/unsubscribe` route before enabling the weekly-report cron (CASL) | CODE | S | Already flagged in checklist; cron stays off until then. |
| 1.10 | **Stripe Tax + incorporation (evidence A5 — these are launch-path, not later):** enable `automatic_tax` in `src/modules/payments/checkout.ts` (the ToS §11.2 already PROMISES place-of-supply tax collection; the code doesn't do it) + collect billing address; register for **SK PST before the first Saskatchewan sale ($0 threshold — SK is our second-biggest market)**; GST/HST at $30k trailing; **incorporate (Alberta or federal)** — `legal.ts` still says "Until incorporation…", meaning personal liability on a safety-adjacent AI product | FOUNDER + CODE S | CPA confirms the registration calendar (7.2). |

**PHASE 1 EXIT CRITERIA:** a stranger can pay real money, get access, get emails, and Google is being told the truth about our domain. **Launch = Phase 0 + Phase 1 + the Phase 8-V visual-direction sign-off and rollout complete** — founder decision 2026-07-01: he will not sell on the current look, so the visual overhaul gates launch. (Do 1.1 SITE_URL today regardless — the SEO damage compounds daily and is independent of the overhaul.)

---

## PHASE 2 — MAKE THE CHIEF REAL _(CODE L, 1–2 weeks · the largest code-vs-claim gap · start immediately after launch)_

> "The Chief" is the only feature that justifies $399–$1,499 against $19/mo rivals — and today RAG is dead code, the learner model is never written, and assessments are computed then discarded. This phase turns the marketed instructor into the actual instructor. **IP rule (absolute): ingest ONLY our own verified lessons/explanations — never PanGlobal/textbook text** (see §7.1; the one historical kill-shot in this niche was copyright pressure).

| # | Item | Detail |
|---|---|---|
| 2.1 | **Seed `kb_chunks` with embeddings from our 227 verified lessons + 3,528 explanations** | pgvector infra from migrations 0007/0011 sits unused. Chunking: lesson sections + per-question explanation units, tagged paper/topic/objective. Embedding pipeline = a script + admin re-index action. |
| 2.2 | **Wire retrieval into the tutor turn** | `TutorTurnContext` is constructed empty (`api/tutor/route.ts:218`); `retrieveCitations`/`match_kb_chunks` (rag.ts:58-95) never fire. Retrieved chunks ground the system prompt; answers cite lesson/objective ("Chief cites the syllabus" — CLAUDE.md §4). Refuse-or-defer when retrieval is empty on safety-critical asks. |
| 2.3 | **Persist the learner model; stop discarding assessments** | `learner_models`/`tutor_sessions` are empty tables; `void masteryDeltasFor(...)` (`service.ts:170`) throws away formative signal. Write per-topic mastery deltas, misconceptions, pace; feed them into the next-turn context AND into the same mastery store the practice engine uses. |
| 2.4 | **Offline coach = real bank, not a 3-question demo** | Drill from the verified question bank with explanations when the API is down; alarm the admin console when running degraded. |
| 2.5 | **Eval harness in CI** (CLAUDE.md §4.6) | Rubric-scored test conversations: teaching quality, factual accuracy, adaptivity, safety adherence, refusal-on-unverifiable. Regressions = failing build. This is also marketing ammunition: "the Chief is tested like code." |
| 2.6 | **Free-tier taste per Decision #2** | If enabled: 10/day, grounded-only answers; the unit-economics table (§7.4) prices this. |

**EXIT CRITERIA:** the tutor answers with citations to our verified content; a learner's tutor session visibly moves their mastery/readiness; the eval harness gates CI; marketing sentence "grounded in verified content, cites the syllabus" is literally true.

---

## PHASE 3 — HARDEN THE INSTRUMENTS + CONVERSION PLUMBING _(CODE M–L · parallel with Phase 2)_

### 3A. Readiness-gate integrity (the guarantee's foundation)
| # | Item | Detail |
|---|---|---|
| 3.1 | Persist served mock question sets; grade only what was served | `mock-exam/grade/route.ts:59-63` accepts any client-chosen subset today — the 10-mock "exam ready" gate is unlockable by direct API calls. |
| 3.2 | Enforce minimum set size + server-measured duration at grade time | Client-reported duration is currently trusted. |
| 3.3 | Stop silently swallowing `persistExamSubmission` failures | A lost submission must surface, not vanish. |
| 3.4 | Fix client-trusted `recordReview` + the lesson answer-key leak | Same server-authority principle the rest of grading already follows. |
| 3.5 | `readiness_snapshots` trajectory persistence | Feeds the calibration work in 6.3 and the dashboard trend. |

### 3B. Conversion plumbing (every finding is a measured leak)
| # | Item | Detail |
|---|---|---|
| 3.6 | Funnel persistence: sessionStorage + history integration | Back-swipe at step 6 currently destroys everything (`onboarding-flow.tsx:89-99`); the exam runner already has resume — the funnel deserves parity. |
| 3.7 | Wire `captureRevealEmail` at the reveal step | Built, zero call sites (`actions.ts:196`); every pre-account abandon is currently a permanent anonymous loss. |
| 3.8 | Plan-selection analytics event | Free-vs-paid intent is invisible between `price_viewed` and `account_created`. |
| 3.9 | Checkout success → `/learn` first-lesson moment | Buyers currently land on `/account?checkout=success` (settings) — `api/stripe/checkout/route.ts:205`. |
| 3.10 | Post-login return-to-funnel on email collision; checkout-preview copy before Stripe redirect | Review-flagged drop-off points. |
| 3.11 | SEO hygiene batch: og:image; sitemap += /tools + blog posts; pin `siteUrl()` to `SITE.url` in prod (`seo.ts:31`) | Belt-and-suspenders against 1.1 ever regressing. |

**EXIT CRITERIA:** "exam ready" cannot be reached except by doing the work; no funnel step loses state; every abandon leaves an email or an event.

---

## PHASE 4 — BE FINDABLE _(BOTH · weeks 1–6 · the #1 competitive gap)_

> The review's verdict: "the best product nobody can find." The copycat ranks page 1; PE101 owns a decade of SEO; we had a poisoned canonical. Evidence-pending items fold in the SEO researcher's query→who-ranks map.

| # | Item | Owner | Detail |
|---|---|---|---|
| 4.1 | Index recovery: GSC verify → submit sitemap → confirm canonicals post-1.1; monitor weekly | BOTH | Baseline = researcher's index-status finding (see Appendix A). |
| 4.2 | **PanGlobal vacuum cluster** — "PanGlobal shut down: where to get the official books now" + a free ungated textbook-library page linking/attributing the NAIT/SAIT/BCIT CC BY-NC-SA PDFs | CODE | License compliance: link + attribute, keep OUTSIDE the paid product, never ingest into it (§7.1). SOPEEC's own site still links dead panglobal.org — we become the answer to live confusion. |
| 4.3 | Provincial regulator pages: ABSA / TSASK / TSBC / TSSA / MB — "become a 4th class in {province}": pathway, fees, booking, firing time, reciprocity → matched study plan CTA | CODE + FOUNDER verify | ⚠️ SME-verification gate on every fee/regulation claim (FEATURE-ROADMAP #24/#25's standing rule). |
| 4.4 | AEO parity: llms.txt, schema.org Course/FAQPage/Organization audit, server-rendered everything | CODE | The copycat has llms.txt + AI-crawler allowlisting; our SSR beats their SPA — once the domain tells the truth. |
| 4.5 | Content spine (2/wk cadence) — work Appendix A2's ranked page list ①–⑩: textbook library → PanGlobal-gone guide → per-paper free questions → SOPEEC hub → provincial hubs → "failed 4A: your 30-day rewrite plan" → salary guide → B56 cluster (A3) → comparison/alternatives pages | BOTH | Founder voice > generic content. The "what happens if you fail?" comparison (rivals' all-sales-final/money-back fine print vs access-until-pass) and the true-cost calculator ($113.10/paper + prep math) thread through all of it. |
| 4.6 | r/PowerEngineering presence: honest, disclosed-affiliation answers; aim at the open "recommendation slot" (zero incumbents own it) | FOUNDER | Community reccs are the highest-trust channel in this trade; astroturfing would be brand suicide. |

**EXIT CRITERIA:** powerengacademy.com indexed + ranking for brand and ≥3 high-intent queries; the PanGlobal cluster live; provincial pages live for AB/SK/BC/ON.

---

## PHASE 5 — SEIZE THE VACUUM + TRUST OFFENSIVE _(FOUNDER-led · weeks 2–8)_

| # | Item | Detail |
|---|---|---|
| 5.1 | **Approach ABSA/SOPEEC about recognized-learning-resource status** (SOPEEC Coordinator sits at ABSA — Tom Leming per research) | The regulator publicly says no PanGlobal successor exists. Being first in that conversation is a moat no clone copies. Prep pack: verification pipeline docs, syllabus alignment map, pass-report mechanism. Realism: the colleges (who own the IP) are the natural heirs — our ask is "recognized resource", not "successor publisher" (see §7.5 risk). |
| 5.2 | **Public error-report bounty** on the 3,487-question bank (FEATURE-ROADMAP #26) | Correctness is the community's #1 complaint about every paid bank (incl. PE101). Flag→admin queue→visible "reviewed by [name], [date]" stamp → verification becomes a living public process. |
| 5.3 | **Pass Wall machinery ready at launch** (FEATURE-ROADMAP #17) | pass_reports + admin verification already built; the wall turns the honesty clause substantive as reports arrive. Automated post-exam ask in the lifecycle email (#20). |
| 5.4 | **Five real users, week one** | The critic's sharpest point: every UX verdict is N=0. Recruit 5 candidates (r/PowerEngineering, the founder's plant network, SK/AB operator groups) for think-aloud sessions: onboarding→diagnostic→first lesson→mock. $50 gift cards. Findings feed Phase 3/6 priorities. |
| 5.5 | Trademark: file "Power Eng Academy" (CIPO) | Evidence workflow checks clearance (Appendix A); the "Academy" break from "Pro" strengthens the case. Lawyer, this month. |
| 5.6 | **Business-continuity statement** | Skeptical buyers just watched PanGlobal strand its customers. Publish the honest answer on /about + guarantee terms: what happens to access-until-pass if the company folds (e.g., commitment to open-license the bank / refund window / escrow-style wording — founder + counsel choose the mechanism). Nobody in the niche can say this; the honesty brand can. |

---

## PHASE 6 — CLOSE THE GLOBAL-BAR GAPS _(CODE + SME · weeks 4–12 · the path from 6.5 → 8.5–9)_

| # | Item | Gap it closes | Detail |
|---|---|---|---|
| 6.1 | **Per-distractor rationales** | UWorld's defining mechanic — our single biggest content gap | Schema column + render-when-present (already scoped) + generation pipeline: AI-draft per distractor → founder/SME verify → ship verified-only, top-100 most-attempted questions first. Powers "Why you picked that" (#36). |
| 6.2 | **FSRS scheduler upgrade** | SM-2 is a generation behind the free baseline (~20–30% fewer reviews at equal retention) | Implement FSRS beside SM-2 behind a flag; migrate card state; A/B validate retention before full cut-over. |
| 6.3 | **Readiness calibration loop** | UWorld predicts within ±3–5 points; our gauge is uncalibrated | Log readiness-at-exam-date vs reported outcome (pass_reports); publish the calibration curve when N permits; until then show an honest uncertainty band ("Unproven — calibrating", FEATURE-ROADMAP #3's honesty stance). |
| 6.4 | **Adaptive diagnostic** | 6 fixed questions, identical for a 4A and 3B2 candidate | Branch by paper + early responses; 8–12 items adaptive; feeds a genuinely personalized first week (the honest version of the reveal promise). |
| 6.5 | **Entry-tier: one-time CA$129, 30-day, single-paper, tutor ~15/day, NO guarantee — sold as a credited tripwire** — **FOUNDER DECISION #5** | The exploitable Free→$399 chasm (PrepFE proves the slot) | Evidence A4 refined this: a standalone cheap pass re-prices the speed-runner the Paper Pass model captures at full price (30% trade-down ≈ −21% revenue). Ship it as a **credited tripwire**: 100% of the $129 credits toward the same paper's Paper Pass for 45 days — then it needs only ~1.5–1.75× conversion lift to be revenue-neutral, and the guarantee stays the Paper Pass differentiator. Also **Decision #6:** keep/reframe/replace $149/mo Practice (reads awkward against the copycat's CA$49/mo (was $19 launch); options: rename "no-commitment flexibility premium", or replace with 30/60/90-day passes). |
| 6.6 | Bank depth + fidelity | 3A1 = 295 questions (~3 non-overlapping mocks); 188/227 topics at 10–19 questions; blueprints hardcode 100 | Author to floor 25/topic on the money papers; encode real per-paper blueprints (Decision #4); item-statistics difficulty calibration from observed p-values (#51) — also cleans the B-skew (P2). |
| 6.7 | Answer-key rebalance (P2, from review) | 49.2% of keys at B (display-shuffled, so hygiene not exploit) | Re-slot keys during 6.6 authoring passes. |

---

## PHASE 7 — DE-RISK THE BUSINESS _(FOUNDER + counsel + CODE-light · parallel, starts week 1)_

> Filled by the evidence workflow (Appendix A). The review's critic verdict: the commercial case was asserted, not computed, and the legal surface was unexamined in the one niche whose historical kill-shot was an IP claim.

| # | Item | Detail |
|---|---|---|
| 7.1 | **IP/copyright counsel session** (this month) | Agenda from Appendix A5: (a) one-time opinion on whether the bank constitutes an "adaptation" of the CC BY-NC-SA textbooks + an internal **similarity audit** (embedding/n-gram screen of all 3,528 questions vs the free PDFs) with remediation above threshold; (b) **provenance pack NOW** (generation prompts/configs, model IDs, dates, source-material policy, the human audit trail — cheap today, decays fast; also preserves the human-skill copyright claim that makes OUR bank enforceable against copycats); (c) SOPEEC exam-confidentiality: written + enforced policy that user-submitted real-exam content is never solicited or ingested (ToS + bounty rules); (d) trademark: manual CIPO search, clearance on the **powerengineeringacademy.com name collision** (an older site already selling 4th-class practice exams), file on distinctive elements (logo, "the Chief") not just the descriptive wordmark; (e) marketing rule: say "aligned to the SOPEEC syllabus," never "based on the official textbooks"; never repeat the unverified Power Prep-takedown or PE101 word-for-word stories publicly (both unconfirmable — evidence A5). |
| 7.2 | **Tax before revenue** | GST/HST registration + place-of-supply on digital services; SK PST; BC PST; QC QST; configure **Stripe Tax** during 1.5 so day-one sales are compliant. Retroactive liability is cheaper to prevent than fix. |
| 7.3 | **Quebec decision — FOUNDER DECISION #7** | Law 25 (privacy) + Bill 96 (French) for an EN-only product: comply, defer, or geo-exclude at checkout. Evidence in Appendix A; recommendation: geo-exclude at launch (SOPEEC's weight is in the West), revisit with FR-next roadmap (CLAUDE.md already promises bilingual-ready). |
| 7.4 | **Unit-economics table** (Appendix A) | AI cost/user/month at real caps; per-SKU contribution after Stripe fees; guarantee tail at 25%/34% fail rates; funnel math (traffic × conversion → $100k/$250k/$500k). Feeds Decisions #2/#3/#5/#6. The same test the review applied to the copycat's $19/mo ("probably unsustainable") applied to ourselves. |
| 7.5 | **Watch the heirs** | NAIT/SAIT/BCIT own the PanGlobal IP — the vacuum's legal successors. Quarterly check: are they productizing (or licensing to fullsteamahead)? If yes, our counter is speed + UX + the Chief + verified outcomes, not content ownership. Also: full fullsteamahead teardown (Appendix A) → set tripwires (4th-class page appears, pricing drops, funding news). |
| 7.6 | **CSA B56 verdict** (Appendix A) | Evidence workflow verifies what it actually is and whether it moves staffing demand or syllabus shelf-life. Fold the conclusion here + a content piece if material. |
| 7.7 | **Solo-operator reality** | Support: set an explicit SLA on /help ("answers within 24h, founder-operated"); template the top-10 tickets; admin daily digest. Bus factor: document runbooks (deploy, refund, DB restore — partially exists in GO-LIVE.md); password-manager + break-glass access for one trusted person. The continuity statement (5.6) is the public face of this work. |

---

## PHASE 8 — THE 10/10 EXPERIENCE PROGRAM _(BOTH · weeks 2–10 · marketing page, funnel, and in-app UI/UX to a MEASURED 10)_

> Principle: **10/10 is an earned, externally-measured state — never a self-assessment.** The measures that count: real candidates using the product, pixel-evidence audits, hard performance/accessibility numbers, and the founder's own eyes on rendered screenshots. Design-by-panel is retired by founder call. The identity direction is chosen by the FOUNDER from rendered alternatives (8-V below) — until a new direction is signed off, FORGE stands; **no direction change is ever built before sign-off** (build-first overhauls have been reverted every time they were tried). Two standing method rules: **every visual change is verified on rendered screenshots (Playwright harness at 375px + 1440px, real scroll pass), never by re-reading code** — and **no visual restructure ships without founder screenshot sign-off on the direction BEFORE building.**

### 8-V. THE OVERHAUL TRACK _(BLOCKS LAUNCH — founder decision 2026-07-01)_
Founder verdict: the current look "just feels off" (he can't name it — that is the diagnostic starting point, not a blocker), and he will not sell on it. The process — the only overhaul process that has survived founder review:
| Step | What | Owner |
|---|---|---|
| V1 | **Diagnose:** fresh full screenshot set of LIVE prod (all surfaces, 375px + 1440px) → founder markup pass ("this screen, this feeling" — even fragments help); optionally name 2–3 sites/apps anywhere that DO feel 10/10 (the taste board) | FOUNDER (~30 min) |
| V2 | **Direction visuals BEFORE any code:** 3 genuinely distinct art directions rendered as real pixel mockups of the SAME screen — the DASHBOARD (V1 verdict 2026-07-01: founder pasted it as the offender; **the home hero is SIGNED OFF and locked** — "the main hero is good now, I like it"). Each direction must harmonize with the locked hero (same product, one click deeper) and render WITH realistic mid-journey data (the current dashboard's fatal flaw is a 90%-grey zero-state) plus a designed zero-state inset. Directions: (a) FORGE pushed much harder — the hero's heat propagated inward, (b) and (c) further-out. Standalone mockups — zero production changes | CODE (~1 day) |
| — | **V1 diagnosis (recorded):** the unnameable "off" feeling = the gap between the hero's drama and the interior's beige/zero-state flatness. Dashboard confirmed as "a stats printout with no steering wheel" on the founder's own screenshot: identical cream cards, buried dead gauge, no dominant action, pass-report form addressed to a user who won't exist for months | — |
| V3 | **Founder picks or blends → direction sign-off recorded in the ledger.** Nothing builds until this line is signed | FOUNDER |
| V4 | **Rollout surface-by-surface** in priority order (fold → home rest → pricing → funnel → learn → dashboard → practice/exam → tutor → account), each step screenshot-verified with the founder, tests green, every commit revert-cheap. **No big-bang flip, ever** | CODE |

The 8A/8B/8C items below execute WITHIN the chosen direction during V4 (the debt list doesn't change; the skin it's fixed in does).

### 8A. Marketing page: 5 → 7.5 → 10
| Step | Item | Owner |
|---|---|---|
| 8A.1 | Phase 0 truth fixes + 1.1 SITE_URL land (→ ~7.5 per the audit's own projection) | CODE+FOUNDER |
| 8A.2 | **Founder-asset trust block** — the review-identified gap to 10: /about with name, ticket, face; methodology page describing the audit process truthfully (and naming an auditor, once one exists); 2–3 attributable proof points (e.g. a redacted pass letter as reports arrive); cite sources for competitor-cost claims | FOUNDER (assets) + CODE (surfaces) |
| 8A.3 | Creative polish debt: compress the 58MB hero video + poster (mobile already excluded; desktop payload is still absurd); resolve the US Union-Pacific train visible in the hero footage (flagged founder choice — replace clip or accept knowingly); og:image | FOUNDER decision + CODE |
| 8A.4 | Free-tier depth per Decision #2 — a review finding, not just pricing strategy: the demo question + diagnostic + first lesson must *feel* like the product, including a grounded Chief exchange if #2(a) | CODE |
| 8A.5 | **Acceptance gate:** founder screenshot sign-off at 375px + 1440px on every marketing surface; Lighthouse ≥95 mobile on / and /pricing; CWV green in field data; a 5-candidate first-impression test (5 seconds, then 5 minutes) reports the offer and the reason-to-trust unprompted | — |

### 8B. Funnel: 6.5 → 9 → 10
| Step | Item | Owner |
|---|---|---|
| 8B.1 | Phase 3B plumbing (persistence, email capture, plan-intent event, checkout→/learn, return-to-funnel) + 0.2 truthful reveal (→ 8.5–9 per the audit) | CODE |
| 8B.2 | Adaptive diagnostic (6.4) — turns the reveal's promise into genuine personalization; unfreeze the pace slider (7–20 hrs/wk binds at the grind floor) | CODE |
| 8B.3 | Onboarding shell restructure (deferred redesign rank 13 — "rail-less but cast-iron") + thread the selected class from marketing into the funnel (rank 17 remainder) | CODE, screenshot-looped |
| 8B.4 | **Iterate against the 5 real users (5.4):** watch think-alouds of landing→diagnostic→reveal→price→first lesson; fix every stumble ≥2 users hit; repeat with 3 fresh users | BOTH |
| 8B.5 | **Acceptance gate:** funnel completion (start→account) and reveal→price progression measured in analytics with no step losing >30% absent a price decision; zero critical usability findings on the second user round; back/refresh loses nothing anywhere | — |

### 8C. In-app UI/UX: close the known debt → 10
| Step | Item | Owner |
|---|---|---|
| 8C.1 | **Control Room rebuild** (FEATURE-ROADMAP #2) — the pixel audit's sharpest in-app finding: the dashboard is "a stats printout with no steering wheel"; make the gauge + next-best-action + acknowledgeable weak-topic alarms the spine | CODE |
| 8C.2 | **Tutor surface first-class pass** — currently "a thin unfinished skeleton"; after Phase 2 the Chief has citations, learner-model context, and assessment writes to *show*: design the surface around them (cited answers, "what I know about you" link, mastery deltas after exchanges) | CODE |
| 8C.3 | Exam/practice desktop composition dead zones + exam pre-start card alignment/type mixing (pixel-audit remainder) | CODE, screenshot-looped |
| 8C.4 | Remaining MEDIUM copy/spacing items from the 32-item pixel-audit list (work the list; ledger tracks) | CODE |
| 8C.5 | Full a11y + hardening pass: axe clean on every core surface, keyboard-only full-journey walk, reduced-motion audit, focus-visible audit (WCAG 2.2 AA) | CODE |
| 8C.6 | **Acceptance gate:** fresh 14-surface pixel-evidence audit returns zero HIGH findings; axe zero critical; the 5-user round reports the app "feels finished" unprompted (qualitative, but that's the honest bar for the last point) | — |

**EXIT CRITERIA (the "10/10" definition, in writing):** zero HIGH pixel-audit findings · founder screenshot sign-off on every core surface · Lighthouse ≥95 / CWV green · axe clean · two consecutive real-user rounds without a critical stumble · every trust claim backed by a visible artifact. Anything less, we keep iterating and say so honestly.

---

## DEPENDENCIES & SEQUENCE

```
TODAY:        1.1 SITE_URL fix (independent of everything) + 8-V.V1 screenshots → founder markup
WEEK 0:       Phase 0 (code, 1–2 days) ∥ 8-V.V2 direction mockups → V3 founder sign-off
              Phase 1 (founder hour) + 7.2 Stripe Tax config (during 1.5)
WEEK 1–2:     8-V.V4 rollout (gates launch) ∥ Phase 2 (Chief) ∥ Phase 3 ∥ 5.4 (users) ∥ 7.1 (counsel)
LAUNCH:       when Phase 0 + Phase 1 + 8-V are ALL green (founder decision 2026-07-01)
WEEK 1–6:     Phase 4 (findability) ∥ 5.1–5.3, 5.5–5.6
WEEK 4–12:    Phase 6 (global bar) — sequenced by 5.4's user findings + 7.4's economics
QUARTERLY:    7.5 heir-watch, 7.6 CSA monitoring, 6.3 calibration reviews
```

Rule: **nothing in Phases 4–6 ships before Phase 0 is complete** — visibility multiplies whatever is true and whatever is false.

---

## FOUNDER DECISION REGISTER (everything needing your call, one place)

| # | Decision | Options (recommended first) | Blocks |
|---|---|---|---|
| 1 | Canonical verification sentence | "Documented audit-and-remediation pipeline + public error bounty" (true today) · commission a named third-party audit later | 0.1, launch |
| 2 | Free tutor taste | Enable 10/day grounded-only (recommended; costed in §7.4) · remove the claim | 0.3, 2.6 |
| 3 | Canonical guarantee window | 18-month inactivity sunset, booked-exam resurrection (recommended) · keep ToS 6/9-month and disclose it loudly | 0.4, launch |
| 4 | Real SOPEEC per-paper question count + blueprints | Confirm from ABSA/SOPEEC guidance (evidence workflow assists) | 0.7, 6.6 |
| 5 | Entry tier CA$99–129 one-time bounded pass | Ship in week 3–4 (recommended) · hold | 6.5 |
| 6 | $149/mo Practice tier fate | Reframe as flexibility premium · replace with duration passes · keep as-is | 6.5 |
| 7 | Quebec | Geo-exclude at launch, revisit with FR roadmap (recommended) · comply now | 7.3 |
| 8 | Trademark filing + IP counsel booking | This month (strongly recommended); clearance must cover the powerengineeringacademy.com collision | 5.5, 7.1 |
| 9 | Continuity mechanism wording | With counsel (escrow-style commitment vs refund window) | 5.6 |
| 10 | Incorporate (Alberta or federal) | At/before launch (strongly recommended — `legal.ts` still says "Until incorporation"; personal liability today) | 1.10, 7.1 |
| 11 | Ascend or defend: deepen 3rd class + roadmap 2nd before fullsteamahead descends into 4th? | Decide this planning cycle (their library/jobs/articles already farm 4th class; evidence A1) | 6.6, roadmap |
| 12 | **Visual direction pick** (from the 8-V.V2 mockups: FORGE-pushed-harder vs two further-out directions) | BLOCKS LAUNCH — sign-off before any production build; markup pass + optional taste board feed the mockups | 8-V, launch |

---

## HOW WE KNOW EACH VERDICT IS OVERTURNED

- **"Best available today"** → a stranger completes a real purchase (1.5); Phase 0 makes every claim true; 6.1–6.4 close the mechanics gap; the Pass Wall accumulates verified outcomes. Re-run the adversarial review at week 8.
- **"Launch-ready"** → Phase 0+1 exit criteria met; a full journey (pay→learn→mock→refund-path) executed on production with real money.
- **"New standard"** → re-audit against the same UWorld/Duolingo/Brilliant rubric after Phases 2/3/6; target ≥8.5 on onboarding + learning; publish the calibration curve (6.3) — the one artifact even UWorld rivals rarely publish honestly.

---

## APPENDIX A — EVIDENCE (5-agent workflow, 2026-07-01; all claims web-/repo-/registry-verified by the researching agent)

### A1 — Competitor ground truth & threat ranking
1. **fullsteamahead.ca** — threat #1 (strategic). Domain created **2026-01-16**; operated by numbered company **2203923 Alberta Corporation** (inc. 2019, Lloydminster AB); **zero named humans anywhere** (no about, no bylines, no LinkedIn, no reviews, no Reddit footprint). Sells 2nd class ($149/mo launch, reg $199) + 3rd class ($99/mo launch, reg $149), Stripe subscriptions, **"ALL SALES ARE FINAL"** — no refunds ever. **No 4th-class product** in its 37-URL sitemap, but it is *farming the 4th-class funnel*: free CC BY-NC-SA textbook library including all 24 4th-class units (properly attributed), 4th-class career articles, a jobs board. Headline claims unverifiable: "5,900+ questions" (no per-paper breakdown), "83% Pass Rate in Pilot" (no N; ABSA's unaided 3rd-class base rate was 75–85% in 2015–2019 — 83% ≈ studying without them), "71 Yrs Combined Field Experience" (no names). Credibility anomaly: legal pages dated **Feb 17, 2025 — 11 months before the domain existed** (template/AI boilerplate). Execution genuinely good (custom PWA, clean static site, Article JSON-LD, 20% recurring affiliate program) but **SEO authority weak** (no llms.txt, no homepage schema, absent from top-10 on core non-brand queries). **Watch trigger:** quarterly sitemap/library diff for 4th-class product signals — they ship content sprints fast.
2. **powerengineeringpro.com** (copycat) — threat #2 (immediate 4th-class price/SEO pressure, junk quality). WHOIS-verified created **2026-04-29** (IONOS, registrant redacted). **Pricing has moved: CA$49/mo / CA$499/yr** (launch $19 is over). Claims an implausible 15,000+ questions across five classes. Ranks for "SOPEEC practice exam" queries.
3. **PE Practice = powerengineeringpractice.com** (same product) — threat #3 (persistent budget alternative). Live Firebase PWA (the earlier "TLS failure" was a local network filter); pure question banks RPO/5th/4th/3rd/2nd (2,300+ for 2nd class alone); unpublished "bi-weekly" pricing; no AI; anonymous operator; ranks #1 for "power engineering exam prep app" and has provincial/steam-time pages.
4. **ppehq.com** — negligible (sells FE/NPPE prep; merely poaches SOPEEC queries with blog content that nonetheless ranks top-3 — proof keyword difficulty is low).
5. **Our decisive counters** (every rival is anonymous with unverifiable stats): named credentialed founder + audited bank + one-time access-until-pass vs no-refund subscriptions + the open AEO lane (llms.txt + rich schema) none of the four occupy. **Do NOT price-panic**; counter with quality proof. Strategic decision flagged: they will likely descend into 4th class — decide this cycle whether we deepen 3rd/roadmap 2nd before they come down (Decision #11).

### A2 — SEO ground truth (why we're invisible, and the page plan)
- **powerengacademy.com returns ZERO results on site: and brand queries.** Root cause verified live: the homepage `<head>` emits `<link rel="canonical" href="https://powerengineerpro.ca"/>` + og:url to the same dead host; robots.txt Host/Sitemap → powerengineerpro.ca; all 16 sitemap URLs on powerengineerpro.ca (ENOTFOUND). **The repo code is correct** (`SITE.url` fallback in `src/contracts/constants.ts:230`); the bug is solely the Vercel prod env var. Fix → GSC + Bing verify → submit sitemap → request indexing of /, /pricing, /courses, /blog; expect 1–4 weeks to first impressions. Also fix the robots Host-format nit (`src/app/robots.ts:18`, already in MAINTENANCE-BACKLOG:29).
- **SERP landscape (~22 queries):** PE101 dominates SOPEEC/informational; low-quality UGC (Quizlet/Scribd/Stuvia/Brainscape) owns "exam questions/study guide" (highly displaceable); fullsteamahead ranks **#1 for every PanGlobal-shutdown/free-textbook query** via its library page; **SOPEEC's own reference page still sends candidates to dead panglobal.org** (301 → a GoDaddy closure page suggesting second-hand books) — an official information vacuum we can own.
- **Brand collision:** powerengineeringacademy.com (older, different site) sells 4th-class practice bundles and ranks for "free 4th class power engineer practice test" — own the brand SERP (consistent naming, Organization schema) before confusion sets in; include in trademark clearance (7.1).
- **Build order (highest opportunity first):** ① free official-textbook library (counter FSA's, deep-linked to our 227 lessons) ② "PanGlobal is gone — where to get SOPEEC materials in 2026" (quote/screenshot SOPEEC's stale page; PR/backlink magnet) ③–④ per-paper free question pages (4A/4B first; displace Quizlet/Scribd; Quiz/FAQ schema) ⑤ SOPEEC master hub (format, pass marks, booking) ⑥–⑧ provincial hubs AB/ON/BC/SK/MB (booking, fees, rewrite waits, steam time) ⑨ **"Failed your 4A/4B? Your 30-day rewrite plan"** (zero competition, highest emotional intent, natural access-until-pass landing) ⑩ Canadian salary guide (Job Bank data; displace US-skewed results) + the PanGlobal Academic Supplement (steam tables/formula handbook) how-to page (autocomplete-verified, unanswered) + comparison/alternatives pages while no rival has reviews or branded-SERP defense.
- _Caveat: searched from US infra; Canadian SERPs will weight regulators/colleges/.ca higher. No paid volume tool; autocomplete used as demand proxy._

### A3 — CSA B56 verdict: watch-item, not obsolescence event — and an uncontested content lane
- It is real: **CSA B56:25 "Power Engineering — Facility Rating and Staffing"** (1st ed., National Standard of Canada, developed 2023–2025, $175 on the CSA store). Rates facilities in kW + a hazard score, prescribes supervising class and attendance. **Voluntary until a province regulates it — and none has**: Manitoba states "no jurisdiction has adopted"; ABSA says adoption needs the legislative process "much later"; Alberta's in-force list (Oct 2025) omits it; TSSA treats it as a watch item. Directionally two-sided: Ontario's Bill 66 precedent suggests reduced attendance for low-hazard plants (pressure on some 4th/5th-class heating-plant jobs) while formalizing 5th class and raising floors elsewhere. **SOPEEC fed input INTO it** (ABSA's SOPEEC coordinator chaired the committee) — syllabus impact runs through the slow adoption→IPECC/SOPEEC chain: realistic bank exposure **2027+**, and only the plant-classification/legislation slice.
- Actions: quarterly adoption tracker page (authority + email magnet; zero competitors have ANY indexed B56 content — only a thin Skool post); buy the standard before writing the cluster (cite section numbers); tag the B56-sensitive subset of the bank with a metadata flag now so future remediation is a filtered query. **Side-finding:** TSSA minutes record SOPEEC discussing **moving exams online** — a first-mover marketing angle ("practice the way you'll test") worth its own research task.

### A4 — Unit economics (computed from repo config + current API pricing)
- **Tutor stack:** claude-sonnet-4-6 (env default), max_tokens=1024, **no prompt caching**, $3/$15 USD per MTok. Realistic message ≈ **CA$0.028**; realistic active Paper Pass user ≈ **CA$5.33/mo AI**; blended AI COGS ≈ CA$6.50–8.70 per active paid user/mo → **1–2% of a $449 sale**; per-SKU margins after Stripe (2.9%+$0.30) and ~CA$100/mo infra: **87–97%** (Paper 3rd nets ~$435.68 after Stripe, ~CA$403 all-in).
- **The exposure is the caps, not the average:** 60/day at cap = CA$132/mo; the Zod contract allows ~83k input tokens/turn (history stuffing) = **CA$682/mo per abusive user**; the dormant all_access 400/day cap = **CA$877/mo against a $99–149 price (6–9× underwater — reprice before ever selling it)**. Fixes: prompt caching (system block + last history message; ~70–85% input-cost cut, zero product change), server-side payload truncation (~24k chars), a daily ai_usage→CAD rollup with alerts (>CA$20/user/mo; >80% of cap 5 days running). Consider haiku-4-5 (3× cheaper) for the entry-pass tier via the existing ANTHROPIC_MODEL config, eval-harness-verified first.
- **Guarantee tail is cheap:** at 25%/34% real fail rates, expected free-reopen cost ≈ **CA$6.83/CA$10.56 per Paper Pass** (heavy-user tail CA$30–46) — 1.5–10% of ASP, because it's an access commitment, never cash. The Pass Pledge ($113.10 reimbursement) stays margin-positive **as a $49 attach** even at 34% fail ($38.45 expected vs $47.28 net) but is a pure $38/sale giveaway if bundled free — don't bundle until real fail data exists; enforce the diligence gate in code before payout.
- **Funnel math at CA$450 blended ASP:** $100k/yr → 617–1,852 visitors/mo (3%–1% conv.); **$250k → 1,543–4,630/mo (the credible 12–18-month target)**; $500k → 3,086–9,259/mo AND ~1,111 buyers ≈ 7–8% of ALL national sittings — wait for class expansion. Plan traffic against $250k.
- **Entry pass:** 80–92% margin but re-prices the speed-runner (a 30% trade-down cuts revenue ~21%) → ship only as the credited tripwire (see 6.5).

### A5 — Legal / IP / tax risk register (severity-ranked; informational — counsel confirms)
1. **SEV1 · CC BY-NC-SA derivation risk:** if the AI-generated questions derive from the (now-free) textbooks, a paid product risks being an unlicensed commercial adaptation. Defensible for questions about syllabus *concepts* (facts/ideas, merger doctrine) IF provenance + similarity are documented. → counsel opinion + internal similarity audit + provenance pack (7.1). Watch the colleges' license page — a paid commercial license, if ever offered, is the cheapest way to extinguish this risk entirely.
2. **SEV1 · Tax is a code gap, not just paperwork:** ToS §11.2 *promises* place-of-supply tax collection; `src/modules/payments/checkout.ts` creates sessions with **no `automatic_tax`**. Thresholds: **SK PST $0 (first SK sale triggers a duty)**, BC PST $10k software revenue, GST/HST $30k/4 quarters, QST $30k of QC-consumer sales, Manitoba RST extending to software subscriptions 2026. → enable Stripe Tax at 1.10; CPA sets the registration calendar; check the GST/HST "vocational school" exemption characterization (Memo 20-4/Form GST29).
3. **SEV1 · Quebec is currently the worst of both:** the ToS explicitly opts INTO serving Quebec (QST, CPA ss. 54.7/54.14 carve-outs) while the product is EN-only with no Law 25 apparatus (fines: Bill 96 $3–30k/violation/day; Law 25 up to $10M/2%). → Decision #7: geo-exclude at checkout year one (strip QC promises from ToS) or comply-minimum (FR legal/checkout/core pages + named privacy officer + incident register).
4. **SEV1 · Unincorporated:** `legal.ts` reads "Until incorporation…" — personal liability on a safety-adjacent AI product. → incorporate at/before launch; move Stripe/Supabase/domain contracts into the corp (1.10).
5. SEV2: name collision (powerengineeringacademy.com) + descriptive-mark registrability → clearance + file on distinctive elements; AI-generated questions may be unprotectable absent the human audit trail (preserve it — it IS our enforceability against copycats); SOPEEC confidentiality (TSBC-verified: candidates "must not communicate or discuss" exam contents) → never solicit/ingest real-exam content, policy in ToS + bounty rules.
6. SEV3 hygiene regardless: privacy officer named (founder), breach register, DPAs for Supabase/Anthropic/Stripe/Vercel/Resend, CASL consent separation in Resend, checkout pre-purchase disclosures per ToS §12.5 + durable contract copy post-purchase (15-day QC deadline), "access promise" framing (never "guarantee") in all copy, pass rates published only with retained methodology (Competition Act "adequate and proper test"). **Two stories to never repeat publicly (unverifiable per A5 research): the Power Prep takedown and the PE101 word-for-word accusation.**
- Quarterly legal watch: Ontario CPA 2023 proclamation, MB RST expansion, BC PST bulletins, OQLF enforcement, the colleges' textbook-license page.

---

## BUILD-STATUS LEDGER _(update as items land)_

- ☐ 0.1 verification claims · ☐ 0.2 reveal truth · ☐ 0.3 tutor gate/copy · ☐ 0.4 guarantee window · ☐ 0.5 pacing · ☐ 0.6 /about + /help · ☐ 0.7 claim sweep
- ☐ 1.1 SITE_URL · ☐ 1.2–1.3 keys · ☐ 1.4 Stripe TEST · ☐ 1.5 Stripe LIVE + real purchase · ☐ 1.6 auth hardening · ☐ 1.7 redirects · ☐ 1.8 smoke+GSC · ☐ 1.9 /unsubscribe
- ☐ 2.1 kb_chunks · ☐ 2.2 RAG wired · ☐ 2.3 learner model · ☐ 2.4 offline coach · ☐ 2.5 eval harness · ☐ 2.6 free taste
- ☐ 3.1–3.5 gate integrity · ☐ 3.6–3.11 conversion plumbing
- ☐ 4.1 index recovery · ☐ 4.2 PanGlobal cluster · ☐ 4.3 provincial pages · ☐ 4.4 AEO · ☐ 4.5 content spine · ☐ 4.6 community
- ☐ 5.1 ABSA/SOPEEC · ☐ 5.2 bounty · ☐ 5.3 pass wall · ☐ 5.4 five users · ☐ 5.5 trademark · ☐ 5.6 continuity
- ☐ 8-V.V1 screenshot set + founder markup · ☐ 8-V.V2 three direction mockups · ☐ 8-V.V3 DIRECTION SIGN-OFF · ☐ 8-V.V4 rollout complete (per-surface sub-ledger as it starts)
- ☐ 6.1 rationales · ☐ 6.2 FSRS · ☐ 6.3 calibration · ☐ 6.4 adaptive diagnostic · ☐ 6.5 entry tier · ☐ 6.6 bank depth · ☐ 6.7 key rebalance
- ☐ 7.1 IP counsel · ☐ 7.2 tax · ☐ 7.3 Quebec · ☐ 7.4 economics · ☐ 7.5 heir-watch · ☐ 7.6 CSA B56 · ☐ 7.7 solo-ops
