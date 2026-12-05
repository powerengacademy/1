# Power Eng Academy — Master Build Brief
### powerengacademy.com · Canada's AI-native power-engineering academy
**Source of truth for Claude Code. Read this in full before writing any code.**

---

## 0. How to use this document

1. Save this file at your repo root as `CLAUDE.md` (Claude Code auto-reads it) **and** keep a copy as `docs/BUILD_BRIEF.md`.
2. Keep the existing prototype (`steam-platform.html`) in the repo as `/reference/prototype.html` — it is the **visual and interaction reference** for the design language and feature behaviors. Tell agents to study it.
3. Work the **phased prompt series in §10** — paste one phase at a time, review between phases. Do **not** paste all phases at once.
4. The agent strategy (§9): a single orchestrator lays the **foundation and contracts first**, then dispatches **parallel subagents** per independent module. Use as many parallel agents as are productive *within a phase*, never across unstable boundaries.
5. **Where you (human) are required:** providing Supabase / Stripe / Anthropic API keys; **verifying all safety-critical content** (an AI must never ship unverified power-engineering safety facts); and approving brand/legal copy. These are flagged throughout.

**PowerShell notes:** ensure Node ≥ 20 and Git are installed (`node -v`, `git --version`). Run Claude Code from the project folder. Store secrets in `.env.local` (gitignored); never commit keys. When an agent needs a key it doesn't have, it should stop and ask you.

---

## 1. Vision & positioning

> **Strategic update 2026-12-05 (founder decision): question bank first, course as the upsell.**
> The front-door product is now the **Question Bank** (verified bank + adaptive practice + SOPEEC-weighted
> mocks + an honest, memorization-proof "Cold Read" readiness score). The guided course + AI instructor
> (the Academy) is the high-ticket upsell for the few who need it. Where this brief says otherwise
> (pricing, funnel, flow engine, "crown jewel" priority), **`docs/BUSINESS_PLAN.md` and
> `docs/ANTI_GAMING_DIRECTION.md` win.** The pedagogy, safety, and quality rules below are unchanged.

**Power Eng Academy is the definitive place Canadians learn power engineering — from a first 5th-class ticket to chief engineer — taught by an AI instructor designed to be the best teacher in the world, inside an experience engineered with Apple-grade interface psychology.**

This is **not** "another quiz site." It is positioned as an **academic pioneer**: Canada's first AI-native power-engineering academy. The incumbent, powerengineering101.com, owns SEO and accreditation but ships a 2016-era WordPress course with quizzes that *email* a score on a 6-month meter. We win by being a genuinely superior *learning institution* and *brand*, not by cloning their accredited-course business. Beachhead: the modern, self-directed, mobile-first candidate and the 3rd→1st class climbers (where accreditation matters least and their content is thinnest). Then expand toward accreditation.

**North-star metric:** verified **pass rate** of our students. Everything serves it; it is also the most powerful marketing asset in this category.

---

## 2. Brand & ownership strategy

**Brand:** *Power Eng Academy* (institution) at **powerengacademy.com**. Voice: an academy run by a master chief engineer — authoritative, rigorous, plain-spoken, plant-floor real, never corporate. The AI instructor is a **named persona** within the brand (suggest a name like "The Chief" / "Chief Instructor"; final call is the founder's). "STEAM" from the prototype can become the name of the *learning method/engine* or be retired — founder's call.

**The "academic pioneer in Canada" narrative** (thread it everywhere): first AI-native academy for the trade; outcomes-driven (published pass rates); built by a working, certified power engineer; **bilingual-ready (English now, French next)** for national and academic credibility; partnerships with trade schools and unions on the roadmap; thought-leadership content.

**Owning the brand (build these as first-class surfaces, not afterthoughts):**
- **Conversion-engineered funnels** with ethical pricing psychology (anchoring vs. the $850/paper incumbent, transparent published prices, a clear free→paid ladder, goal-gradient onboarding).
- **SEO to out-rank powerengineering101.com:** SSR/SSG for everything indexable; **programmatic per-class and per-topic pages**; schema.org `Course`/`FAQPage`/`Organization` structured data; sitemap + robots; fast Core Web Vitals; an **MDX blog engine** targeting their keyword set (salary guides, exam breakdowns, "how to study for SOPEEC").
- **Founder build-in-public surface** — a living page/feed of the working engineer building the academy while passing his own 3rd class. Highest-trust, lowest-cost channel.
- **Social proof + trust:** testimonials, pass-rate counters, employer logos (as earned), "not affiliated with any provincial authority" transparency.
- **Referral system** + **lifecycle email** (welcome, activation, win-back, exam-countdown nudges).
- **Trademark/identity:** consistent wordmark, logo, color, type; reserve handles; note trademark search as a founder task.

---

## 3. HMI & design psychology (Apple-grade, flow-optimized)

**Foundation — Apple HIG: Clarity, Deference, Depth.** Content is the hero; chrome defers; depth and motion communicate hierarchy and causality. Aesthetic integrity, consistency, direct manipulation, immediate feedback.

**Cognitive & behavioral principles to encode (cite these in component decisions):**
- **Hick's Law** — minimize choices per screen; *one primary action per screen.* The app is **flow-optimized**: it always surfaces the single **next best action** (diagnostic → weakest topic → drill → due reviews → exam sim → "exam-ready").
- **Fitts's Law** — large, thumb-zone-reachable targets on mobile; primary actions bottom-anchored.
- **Cognitive Load Theory** — chunking, progressive disclosure, worked examples, scaffolding then fading. Never wall-of-text.
- **Zeigarnik effect & goal-gradient** — visible progress (mastery gauges, rings, streaks), "X% to exam-ready," acceleration cues near goals.
- **Flow state** — clear goals + immediate feedback + challenge matched to skill (the adaptive tutor keeps the learner in the **zone of proximal development**).
- **Variable reward, ethically** — the needle moving, mastery climbing, streak preserved — motivation without dark patterns. No manipulative loss-aversion; streaks encourage, never shame.
- **Learning science as UX** — spaced repetition, the **testing effect**, retrieval practice, interleaving, dual coding, metacognitive prompts.

**Quality bar:** 60fps motion with full `prefers-reduced-motion` support; **WCAG 2.1 AA** (focus states, contrast, semantics, keyboard); responsive mobile-first (the prototype's control-panel aesthetic, elevated to "academy meets instrument panel"); haptics where supported. The **signature element** is the analog pressure-gauge mastery dial from the prototype — keep it.

---

## 4. The world's best AI instructor (the crown jewel)

The bar: outperform a $200/hr human tutor on availability, patience, personalization, and consistency, while matching a master chief engineer on domain wisdom and safety judgment.

**Pedagogical architecture (implement explicitly, not just "a chatbot"):**
- **Mastery learning** (Bloom's 2-sigma aspiration): advance only on demonstrated mastery; loop until solid.
- **Retrieval practice + worked-example effect + scaffolding/fading:** teach a small chunk, model it, then make the learner retrieve; reduce support as competence grows.
- **Socratic questioning & formative assessment:** diagnose misconceptions, ask one focused question per turn, treat misses as information.
- **ZPD difficulty calibration:** read the learner's responses; push when strong, rebuild when shaky.
- **Metacognition & growth mindset:** coach *how* to study; name real progress; build self-efficacy.
- **Plant-floor anchoring:** every concept tied to the gauge they'll watch, the alarm they'll chase, the safety consequence — the academy's signature.

**System components:**
1. **Per-user learner model** (persisted): per-topic mastery, error patterns, recurring misconceptions, pace, affect signals. Updates every session; drives personalization.
2. **RAG** over a **curated, human-verified knowledge base** (pgvector). The tutor grounds answers in verified content and **cites the SOPEEC syllabus**.
3. **Tutor orchestration:** server-side Anthropic Claude API, **streaming**, keys server-only, **usage-metered** with per-tier fair-use caps. Topic-targeted sessions.
4. **Hard guardrails:** never fabricate safety-critical facts; when unsure of an exact figure/code clause, say so and defer to verified content; refuse to teach unsafe procedures. Safety accuracy is non-negotiable.
5. **Offline fallback coach:** when the live API is unreachable, fall back to a deterministic coach that drills from the verified question bank with explanations (the prototype already demonstrates this pattern).
6. **Evaluation harness:** a rubric-scored suite of test conversations measuring teaching quality, factual accuracy, adaptivity, and safety adherence. Run it in CI; treat regressions as bugs.

---

## 5. Full feature set (A → Z)

1. **Onboarding & diagnostic** — placement quiz, goals, target class, **exam date**, baseline learner model.
2. **Personalized study plan** — "path to exam-ready," daily targets, countdown.
3. **AI instructor** — teach/drill/explain/adapt, topic-targeted, plant-floor framing (§4).
4. **Adaptive practice engine** — endless practice, difficulty-adaptive, instant explanations, weak-area targeting.
5. **Timed exam simulator** — real format, countdown, question navigator, **no feedback until submit**, **65% SOPEEC pass mark**, pass/fail + by-topic analytics + answer review.
6. **Spaced-repetition review** — SM-2 scheduling per question; "due today" queue; review sessions.
7. **Mastery dashboard** — gauges, streaks, progress-over-time, weakest-topic shortcuts, exam countdown.
8. **Course catalog** — 5th, 4th, 3rd, 2nd, 1st + specialty tickets (refrigeration, compressor, special boiler, etc.), each with the real **SOPEEC syllabus tree** and exam weightings.
9. **Lessons** — structured, chunked content per topic (consumed by both the learner and the tutor's RAG).
10. **Notes / flashcards / saved questions.**
11. **Gamification (tasteful)** — streaks, milestones, mastery badges.
12. **Accounts & profiles** — auth, progress sync across devices.
13. **Payments** — Free / Level Pass (one-time, per class) / **All-Access** ($149/mo monthly or $99/mo billed as $1,188/year) / Corporate seats. Access-until-you-pass guarantee tracking.
14. **Pass-rate analytics** — students self-report real exam outcomes → the north-star metric + marketing proof.
15. **Marketing & brand surfaces** — §2 (landing, SEO engine, blog, founder story, referral, email).
16. **B2B / employer dashboard** — team seats, progress reporting, centralized billing.
17. **Admin** — content authoring/verification, users, revenue, learning-outcome analytics.
18. **Accessibility + bilingual-ready** (EN now, FR next).
19. **Legal/compliance** — PIPEDA, ToS, privacy, "not affiliated" disclaimers, accreditation roadmap.

---

## 6. Information architecture & the optimized flow

Top-level: **Home (brand/convert) · Courses · Pricing · Dashboard · Tutor · Practice · Exam Sim · Review · Blog · Account.**

**The flow engine (core differentiator):** a single function that, given the learner's state, returns the **next best action** and routes them there. Logic: no diagnostic → take it; reviews due → review; an exam date approaching with weak topics → drill the weakest; mastery high & exam soon → exam sim; otherwise → next unmastered topic with the instructor. The dashboard's primary button is always this action. Reduce decisions; maximize momentum (Hick's + goal-gradient).

---

## 7. Technical architecture & stack

- **Frontend:** Next.js 14 (App Router) + **TypeScript** + Tailwind. SSR/SSG/ISR for SEO. Framer Motion for motion; Radix/shadcn for accessible primitives; a custom **design-system package** encoding §3.
- **Backend:** Next.js server actions / route handlers.
- **Database + Auth + Storage:** **Supabase** (Postgres + Auth + Storage + Row-Level Security + **pgvector** for RAG). One DB for app data and embeddings.
- **Payments:** **Stripe** — Checkout + Billing + verified webhooks.
- **AI:** server-side **Anthropic Claude API** service (streaming, keys server-only, metered, cached). RAG via pgvector. Pick the appropriate current model in code/config (don't hardcode an outdated one).
- **Email:** Resend or Postmark (transactional) + a lifecycle/list tool.
- **Analytics:** PostHog (product) + Plausible (privacy-friendly web) + custom learning analytics tables.
- **SEO:** ISR pages, schema.org structured data, sitemap/robots, MDX blog, programmatic topic/class routes.
- **Testing:** Vitest (unit) + Playwright (E2E) + the tutor eval harness. **CI:** GitHub Actions.
- **Hosting:** Vercel (app) + Supabase (data) + Stripe.
- **Structure:** a single Next app with strict module boundaries, or a lightweight monorepo (`apps/web`, `packages/ui`, `packages/db`, `packages/tutor`). Document boundaries in `docs/ARCHITECTURE.md`.

---

## 8. Data model (high level — finalize in the schema)

`users`, `profiles` (goals, target_class, exam_date, locale) · `courses`, `papers`, `topics` (syllabus tree + weightings) · `lessons` · `questions` (stem, options, answer, explanation, topic_id, difficulty, tags, **verified** flag) · `attempts` · `srs_cards` (ease, interval, due, reps) · `mastery` (user, topic, score) · `tutor_sessions` + `learner_models` · `enrollments`, `subscriptions` (Stripe) · `exam_attempts` · `study_days` · `pass_reports` (real exam outcomes) · `referrals`, `email_subscribers` · `question_drafts` + `review_status` (authoring pipeline) · `organizations`, `seats`, `members` (B2B) · `kb_chunks` + embeddings (RAG). Enforce **RLS** so users only access their own data.

---

## 9. Agent decomposition & parallelization plan

**Principle:** foundation and contracts first (one orchestrator), then maximum parallelism on independent modules against stable contracts, then integration, then polish.

- **Orchestrator/Architect** — owns the spec, scaffold, schema, shared types/Zod contracts, design tokens, `docs/ARCHITECTURE.md`, and all merges/integration.
- **Parallel module agents (wave):** **A** Design System & HMI · **B** Auth/Accounts/Onboarding+Diagnostic · **C** Catalog/Syllabus/Lessons · **D** Practice + Exam Sim + SRS · **E** Dashboard + Analytics + Study Plan + Flow Engine · **F** Payments/Stripe + B2B seats · **G** Marketing/Brand/SEO + Blog + Referral + Email.
- **Focused specialist agents (sequenced):** **AI Instructor** (the crown jewel — own phase) · **Content Pipeline + Seed Bank** (with verification) · **QA/Testing/Accessibility/Perf** · **Infra/Deploy**.

Dependencies: A (design system) and the schema/contracts must exist before B–G parallelize. The tutor (D-AI) depends on the content pipeline's KB and the contracts. Test/deploy come last.

---

## 10. The prompt series for Claude Code

> Paste **one phase at a time.** Review and commit between phases. Provide keys when an agent asks. Standing instruction for every phase: *"Default to dispatching parallel subagents for independent work, but never break the contracts in `docs/ARCHITECTURE.md`; if a contract must change, update it centrally and notify dependent work first."*

### Phase 1 — Foundation & contracts (orchestrator only)
```
You are the lead architect for Power Eng Academy (powerengacademy.com), an AI-native power-engineering academy. Read CLAUDE.md in full and treat it as the source of truth; study /reference/prototype.html for the visual and interaction language.

Phase 1 — build ONLY the foundation and contracts, no features yet:
- Scaffold Next.js 14 (App Router) + TypeScript + Tailwind, structured per §7 (single app with strict module boundaries or a light monorepo).
- Implement the full database schema in Supabase/Postgres (with pgvector and RLS) per §8.
- Define shared TypeScript types + Zod schemas as the contracts between all modules.
- Build the design-token system and base accessible component primitives per §3 (including the pressure-gauge mastery dial from the prototype).
- Set up .env.example, auth scaffolding, analytics stubs, and a GitHub Actions CI workflow.
- Write /docs/ARCHITECTURE.md documenting module boundaries and the exact interface contracts each parallel agent must honor.
Stop and ask me for any keys you need. When done, list the contracts so parallel agents can work without collisions.
```

### Phase 2 — Parallel module build (max agents)
```
Phase 2 — build the feature modules IN PARALLEL. Dispatch as many parallel subagents as are productive — one per workstream — each honoring /docs/ARCHITECTURE.md and the shared types. Each agent writes unit tests and logs integration notes.
- Agent A: complete the design system & HMI component library (motion, accessibility, navigation with thumb-zone optimization, the flow-engine UI shell).
- Agent B: auth, accounts, profiles, onboarding + diagnostic placement flow.
- Agent C: course catalog, the SOPEEC syllabus tree, lesson rendering.
- Agent D: adaptive practice engine + timed exam simulator (65% pass mark, navigator, no feedback until submit) + spaced-repetition (SM-2) review.
- Agent E: mastery dashboard + learning analytics + streaks + study plan + the "next best action" flow engine.
- Agent F: Stripe payments (Checkout + Billing + webhooks) for Free / Level Pass / All-Access / Corporate.
- Agent G: marketing & brand surfaces — conversion-optimized landing, programmatic per-class/per-topic SEO pages, MDX blog, founder build-in-public page, referral, email capture.
Flag any contract change to the orchestrator before making it. Keep everything type-safe and accessible (WCAG AA).
```

### Phase 3 — The AI instructor (focused, world-class)
```
Phase 3 — build the AI instructor; this is the most important part and must be world-class (§4). Implement a server-side tutor service on the Anthropic Claude API (streaming, keys server-only, usage-metered):
1) a persistent per-user learner model (per-topic mastery, misconceptions, error patterns, pace, affect);
2) RAG over a curated, human-verified knowledge base using pgvector;
3) orchestration implementing mastery learning, retrieval practice, worked examples, scaffolding-and-fading, Socratic questioning, ZPD difficulty calibration, and growth-mindset coaching — every concept anchored to plant-floor operations and safety;
4) hard guardrails: never fabricate safety-critical facts, cite the SOPEEC syllabus, defer to verified content, refuse unsafe procedures;
5) an evaluation harness of rubric-scored test conversations measuring teaching quality, accuracy, adaptivity, and safety adherence — run it in CI;
6) a topic-targeted chat UI with the deterministic offline-coach fallback when the API is unreachable.
Pick the appropriate current Claude model via config, not a hardcoded old string.
```

### Phase 4 — Content pipeline + seed question bank
```
Phase 4 — build the content authoring pipeline and seed the bank. Create an admin tool to author/import/verify questions and lessons with status draft → AI-drafted → human-verified. Generate a large seed of ORIGINAL, SOPEEC-aligned questions across all classes/topics with explanations and difficulty tags — but mark every item "needs human verification" and build the review workflow. NOTHING safety-critical ships unverified. Wire the verified bank into the practice engine, exam simulator, SRS, and the tutor's RAG. Do not copy any third party's questions or textbook text.
```

### Phase 5 — Brand, SEO & Apple-grade HMI polish
```
Phase 5 — make it sell and feel world-class.
BRAND/GROWTH: implement the full Power Eng Academy identity and the "academic pioneer in Canada" narrative; conversion funnels with ethical pricing psychology (anchor against $850/paper incumbent, transparent pricing, goal-gradient onboarding); SEO to out-rank powerengineering101.com — programmatic class/topic pages, schema.org Course/FAQ/Organization, sitemap/robots, fast ISR, MDX blog; referral + lifecycle email; the founder build-in-public surface; social proof + pass-rate counters + "not affiliated" transparency.
HMI: do a full Apple-HIG pass — clarity/deference/depth, one primary action per screen, Hick's/Fitts's/Zeigarnik/goal-gradient applied, 60fps motion with prefers-reduced-motion, WCAG AA throughout, and the flow engine surfacing the single next best action everywhere.
```

### Phase 6 — QA, performance, security & deploy
```
Phase 6 — harden and ship. Full Vitest unit coverage + Playwright E2E of critical flows (onboarding, purchase, tutor, exam sim, review). Lighthouse/perf budget (LCP/CLS), accessibility audit, security review (RLS, server-only keys, Stripe webhook verification, AI rate limits/usage caps). Deploy to Vercel + Supabase with env/secrets and Stripe webhooks; wire PostHog + Plausible. Produce a runbook and a launch checklist. Report what still needs the founder (keys, content verification, legal copy).
```

---

## 11. Milestones, checkpoints & where you must act

- **After Phase 1:** review the schema + contracts; provide Supabase keys.
- **During Phases 2–3:** provide Anthropic + Stripe keys when asked.
- **After Phase 4:** **you must verify safety-critical content** before it goes live. This cannot be delegated to the AI.
- **After Phase 5:** approve brand and legal copy; confirm "not affiliated" disclaimers.
- **Before launch (Phase 6):** confirm business registration, GST, ToS/Privacy, and the pass-guarantee terms (see the separate business plan).

---

## 12. Definition of done (quality bar)

Type-safe end to end · WCAG 2.1 AA · Core Web Vitals green · the AI instructor passes its eval harness on quality + **safety accuracy** · payments tested with Stripe test mode · RLS verified (users see only their data) · SEO pages render server-side with valid structured data · the flow engine always returns a sensible next action · nothing safety-critical ships unverified.

---

## 13. Risks & guardrails

- **Safety accuracy is paramount** — verified content only for anything an operator could act on; the tutor must defer, not guess.
- **AI cost** — meter token usage per user; cap on lower tiers.
- **Coherence vs. parallelism** — contracts first; the orchestrator owns integration.
- **Scope** — ship the beachhead (one or two classes deeply: recommend 4th + 3rd) before breadth; don't boil the ocean in v1.
- **IP** — 100% original content; never reproduce competitor questions or copyrighted textbook material.
- **Honesty in marketing** — no inflated claims; publish real pass rates once you have them; stay clearly independent of provincial authorities.

*This brief pairs with the separate `STEAM-business-and-marketing-plan.md` (market analysis, pricing economics, go-to-market, legal, and the founder action checklist). Build the product from this; run the business from that.*

---

## 14. Repo hygiene (where files go)

- **Never write scratch files to the repo root.** One-off scripts, DB dumps, screenshots, audit output and logs go in `workbench/scratch/` (gitignored). See `workbench/README.md`.
- Docs go in `docs/` (indexed in `docs/README.md`). Reusable scripts go in `scripts/`; local QA harnesses go in `scripts/qa/`.
- Copyrighted source material stays in `course-content/` or `workbench/`, both gitignored.
