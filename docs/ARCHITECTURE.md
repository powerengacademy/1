# Architecture & Module Contracts

**Power Eng Academy** — the orchestrator's record of how the codebase is structured
and the **exact interface contracts** every parallel module agent must honor.
Pairs with `CLAUDE.md` (the build brief / source of truth) and
`reference/prototype.html` (the visual reference).

> **Standing rule (CLAUDE.md §10):** dispatch parallel work freely, but never
> break a contract below. If a contract must change, change it **centrally** in
> `src/contracts/`, bump this doc, and notify dependents before merging.

---

## 1. Principles

- **Foundation & contracts first, then parallelism.** Phase 1 (this) lays the
  scaffold, schema, shared types/Zod contracts, and design system. Phases 2+
  build features in parallel against stable contracts.
- **Strict module boundaries.** A module imports shared shapes only from
  `@/contracts` and UI from `@/components/ui`. Modules do **not** import each
  other's internals. Cross-module needs become a contract.
- **Type-safe end to end** (CLAUDE.md §12): Zod at every trust boundary
  (network, DB row → domain, form input), TypeScript everywhere.
- **The orchestrator owns integration** and all merges.

## 2. Structure (single app, strict boundaries)

We use **one Next.js app** (not a monorepo) with boundaries enforced by tsconfig
path aliases + ESLint, documented here.

```
src/
  app/                 # routes, layout, globals.css (App Router)
  components/ui/        # design-system primitives (GaugeDial, Button, Card, ...)
  contracts/            # SHARED source of truth: types, Zod schemas, constants
  lib/
    env.ts              # client-safe public env (validated)
    env.server.ts       # server-only secrets (validated, `server-only`)
    supabase/           # client.ts, server.ts, middleware.ts, admin.ts, types
    analytics/          # PostHog + Plausible + unified track()
  modules/              # Phase 2 feature modules (one folder per agent)
  middleware.ts         # Supabase auth session refresh
supabase/migrations/    # Postgres schema 0001..0012 (pgvector + RLS)
docs/ | reference/
```

**Import aliases:** `@/*` → `src/*`. Always `import { X } from '@/contracts'`.

## 3. The contract system (`src/contracts/`)

The single source of truth. Dependency-free (only `zod` + siblings); an ESLint
rule forbids importing app/components/lib/next here. Every export is both a Zod
schema and an inferred TS type (same identifier).

| File | Contains |
| --- | --- |
| `constants.ts` | `PASS_MARK` (0.65), `CLASS_LEVELS`, `MASTERY_THRESHOLD`, `EMBEDDING_DIM`, `SM2`, `PRICE_KEYS`, `TUTOR_FAIR_USE`, `SITE` |
| `enums.ts` | All enums (mirror Postgres enum labels): `ClassLevel`, `Difficulty`, `VerificationStatus`, `SubscriptionTier/Status`, `MemberRole`, `Locale`, `NextActionType`, `TutorAssessment`, … |
| `entities.ts` | Domain models: `Profile`, `Course`, `Paper`, `Topic`, `Lesson`, `Question`, `PublicQuestion`, `QuestionDraft`, `Attempt`, `SrsCard`, `Mastery`, `ExamAttempt`, `TutorSession`, `TutorMessage`, `LearnerModel`, `KbChunk`, `Enrollment`, `Subscription`, `Organization`, `OrgMember`, `Seat`, `StudyDay`, `PassReport`, `Referral`, `EmailSubscriber`, `UserNote` |
| `flow-engine.ts` | `LearnerState`, `NextAction`, `NextActionResolver` |
| `exam.ts` | `ExamConfig`, `ExamAnswer`, `ExamSubmission`, `ExamResult`, `ExamTopicBreakdown` |
| `srs.ts` | `SrsGrade`, `SrsReviewInput/Output`, `SrsScheduler` |
| `tutor.ts` | `TutorRequest`, `TutorChatMessage`, `TutorCitation`, `MasteryDelta`, `TutorStreamEvent`, `TutorResponse`, `LearnerModelUpdate` |
| `mastery.ts` | `masteryTone()`, `clampMastery()`, `MASTERY_TONE_COLOR` |
| `payments.ts` | `Entitlement`, `EntitlementSet`, `AccessCheck`, `AccessResolver` |

## 4. Data access convention

- **Raw rows** are `snake_case`, typed by the generated
  `src/lib/supabase/database.types.ts` (run `npm run db:types`). It is a
  placeholder until first generated.
- **Domain models** are `camelCase` (`src/contracts/entities.ts`).
- Each module **maps row ↔ domain at its data boundary** (a small `mappers.ts`).
  Keep mapping at the edge; pass domain models around internally.
- **Reads/writes go through `@/lib/supabase/server` (server) or `/client`
  (browser)** under RLS. The **service-role** `admin` client bypasses RLS and is
  server-only (RAG ingest, webhooks, admin authoring).

## 5. Design system (`src/components/ui` + tokens)

- Tokens live as CSS variables in `src/app/globals.css` (semantic `--color-*`
  seam) and are mapped into Tailwind in `tailwind.config.ts`. Values are taken
  verbatim from the prototype. Dark is the default theme; a light theme is a
  one-line `[data-theme="light"]` remap.
- **Phase 1 primitives:** `GaugeDial` (signature), `Button`, `Card`, `Badge`,
  `ProgressBar`, `ProgressRing`, `Stat`, `Eyebrow`, `Callout`, `Skeleton`,
  `Input`. Import from `@/components/ui`.
- **`GaugeDial`** is the brand-signature analog mastery dial, ported faithfully
  from the prototype `gauge()` with `role="meter"` + aria values and
  reduced-motion-safe animation. Color zones come from `masteryTone()`.
- **Quality bar:** WCAG 2.1 AA (focus-visible rings, ARIA, contrast), 60fps with
  full `prefers-reduced-motion` (global rule neutralizes all motion).
- **Module A (Phase 2)** completes the library (Tabs, Accordion, Dialog/Sheet,
  Tooltip, Select, Toast/Banner, NavBar + thumb-zone BottomNav,
  NextBestActionButton, OptionButton, ChatBubble) on Radix + Framer Motion.

## 6. Key interface contracts (do not break)

### Flow engine — `NextActionResolver` (module E)
`(state: LearnerState) => NextAction`. Pure, deterministic, **always returns an
action** (CLAUDE.md §6, §12). Decision order: no diagnostic → `diagnostic`;
reviews due → `review`; exam soon + weak topics → `drill_weak`; high mastery +
exam soon → `exam_sim`; else → `next_topic`; fallback → `explore_catalog`. The
dashboard's primary button and `NextBestActionButton` render the result.

### Exam simulator (module D)
Use `ExamConfig` (defaults `passMark = PASS_MARK = 0.65`). The client receives
only `PublicQuestion` (answer/explanation stripped) until submit — **no feedback
until submit** (§5.5). Grading returns `ExamResult` with per-topic `breakdown`
and `passed = score >= passMark`.

### Spaced repetition — `SrsScheduler` (module D)
`(SrsReviewInput) => SrsReviewOutput` implementing SM-2 with `SM2` constants
(min ease 1.3, default 2.5, first/second interval 1/6 days). Grade ≥ `SM2.PASS_GRADE`
advances; below resets interval and increments `lapses`.

### AI instructor (module D-AI, Phase 3)
Server-only service on the Anthropic API, **streaming**, keys server-only,
usage-metered (`ai_usage`, `TUTOR_FAIR_USE` caps). Speaks `TutorRequest` →
`TutorStreamEvent` (SSE) with a non-streaming `TutorResponse` fallback. Emits
`assessment` + `MasteryDelta`s and `citations` into the verified KB
(`match_kb_chunks`). The **same contract** drives the deterministic
offline-coach fallback (`TutorMode = 'offline_coach'`). Model is config
(`ANTHROPIC_MODEL`), never hardcoded. Hard guardrails: never fabricate
safety-critical facts; defer to verified content; cite the SOPEEC syllabus.

### Mastery — `masteryTone()` (shared)
The one place mastery 0–100 → `'good' | 'mid' | 'low' | 'empty'` (gauge zones).
All status surfaces (gauge, rings, weak-area bars, quiz verdicts) use it for
consistent thresholds (≥80 / ≥45).

### Payments / entitlements — `AccessResolver` (module F)
`(EntitlementSet, courseId) => AccessCheck`. `EntitlementSet.allAccess` is true
for active `all_access`/`corporate` subs; otherwise check per-course
`enrollments`. Mirrors the DB `has_course_access()` used by RLS. Tiers: Free /
Level Pass (one-time per class) / All-Access ($39/mo, $349/yr) / Corporate.

## 7. Module responsibilities (CLAUDE.md §9)

| Module | Owns | Public surface |
| --- | --- | --- |
| **A** Design System | Complete component library + HMI shell, motion, nav | `@/components/ui/*` |
| **B** Auth/Onboarding | Auth, profiles, onboarding + diagnostic | `profiles`, diagnostic → `mastery` |
| **C** Catalog | Courses, syllabus tree, lessons | `courses/papers/topics/lessons` reads |
| **D** Practice | Practice engine, exam sim, SRS | `exam.ts`, `srs.ts` contracts |
| **E** Dashboard | Mastery dashboard, analytics, study plan, **flow engine** | `flow-engine.ts` |
| **F** Payments | Stripe Checkout/Billing/webhooks, B2B seats | `payments.ts`, `subscriptions`, `enrollments` |
| **G** Marketing | Landing, SEO, MDX blog, founder page, referral, email | `app/(marketing)`, `email_subscribers`, `referrals` |
| **D-AI** Tutor | The AI instructor + RAG + eval harness | `tutor.ts` contract |

Dependencies: A + the schema/contracts exist before B–G parallelize. The tutor
depends on the content pipeline's KB + the contracts. Test/deploy last.

## 8. Security model

- **RLS on every table** (`0012_rls_policies.sql`). User-owned tables are
  owner-only (`user_id = auth.uid()`); catalog is public-read when published;
  lessons/questions require `has_course_access()` + published/verified;
  `kb_chunks`/billing/subscriptions/enrollments are written server-side only.
- **Keys:** anon key client-side (RLS-enforced); **service-role key server-only**
  (`env.server.ts`, `supabase/admin.ts`, guarded by `server-only` + an ESLint
  rule). Stripe webhooks verified; AI usage metered/capped.
- **Content safety:** nothing safety-critical ships unless `human_verified`
  (§4.4, §13). Authoring pipeline (`question_drafts` → review → `questions`).

## 9. Conventions

- **Server vs client components:** presentational primitives are shared (no
  directive); interactive/stateful ones use `'use client'` (e.g. `Input`).
  Prefer server components; push interactivity to leaves.
- **Validation:** parse external input with the Zod contract at the boundary.
- **Testing:** Vitest (unit, colocated `*.test.ts(x)`) + Playwright (`tests/e2e`)
  + the tutor eval harness (Phase 3). CI in `.github/workflows/ci.yml`.
- **A11y/motion:** WCAG AA; all motion behind the global reduced-motion rule.

## 10. Changing a contract

1. Edit the schema in `src/contracts/`.
2. Update this doc + any affected DB migration/enums (keep labels in sync).
3. Run `npm run typecheck` / `build` — the type system surfaces every break.
4. Notify dependent modules before merging.
