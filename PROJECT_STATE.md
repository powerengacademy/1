# Power Eng Academy — PROJECT STATE (pause snapshot)

> Consolidated state so the build survives the pause. Authoritative as of 2026-06-24. Main build resumes next week. Founder: Nidal (4th-class power engineer). One editor at a time.

## Product
Guided, science-based exam prep for Canadian SOPEEC power-engineering certification (4th + 3rd class, scaling toward 1st). Wedge: competitors sell **materials** (textbook + practice exams, $600+/paper); we sell **teaching** — guided, adaptive, with an adaptive tutor. Positioning: "science-based guided learning + an ADAPTIVE tutor." **NEVER** "AI tutor" / "personal/human instructor"; **NO** superlatives ("first/best/definitive") without cited proof. Hero price: **$149/mo All-Access** (or $99/mo billed annually at $1,188/year).

Stack: Next.js 14 App Router · TypeScript · Tailwind · Radix/shadcn · Framer Motion · Supabase (Postgres + Auth + RLS + pgvector). Route groups: `(marketing)` public · `(auth)` · `(app)` authed.

## Content state (do NOT "fix" this)
- 227 lessons + ~2,900 source questions, grounded in PanGlobal (`C:\Users\nidal\course-content`), originally fact-checked (1 wrong key in 1,830, fixed).
- Restructured to an **8-element instructional template**: ORIENT (plant-floor stakes + authored outcome) → one-idea beats → worked-example-before-any-calc-check → faded practice → concept-tagged questions matched to the beat that taught them → consolidation/misconception beat → elaborated feedback (why-right + why-each-distractor-wrong) → varied retrieval.
- Rendering: authed `LessonRunner` at `/learn/[objectiveId]` is the full 8-element experience (chunked beats); the **public** lesson route is a plain markdown+KaTeX reading view. Lesson bodies use native KaTeX (`$$...$$`); question stems/explanations are **PLAIN TEXT** (question renderer does NOT do LaTeX). Options **shuffle** at render.
- **Cycle-1 perfection loop**: deliberate **distractor-parity fix** (correct option intentionally NOT the longest — kills a "pick-the-longest" exploit) + densification + multi-angle questions.

### Going-live content state (KNOWN + INTENTIONAL)
- **118 of 227** lessons are cycle-1 parity-fixed. The remaining **109** are restructured + enriched but still carry the length-tell; a handful have thin banks (<10 Q). Cycle 1 resumes on those 109 next week. **Do NOT** regenerate content, "fix" short correct-answers, or touch parity work.
- Per-lesson resume state: `peu-audit-tmp\loopfix-done.json` (done slugs) + `loop-briefs.json` (all 227).

## Promotion (done, verified, reversible)
- All draft `restructure:v2` content PROMOTED to published. State: **227 published lessons** (overwritten in place — slugs/ids/URLs stable), **3,487 served questions** (published + human_verified), **0** remaining v2 drafts.
- **S7 reorder applied for 4A Chapter A only** (topics.sort_order: motion-terms precede F=ma). NOT yet applied: 3A2 Ch9/Ch10, 3B1 prereq, 4B thermo bridge, 4A obj-8 ↔ 4F obj-1 de-dup.

## Backups / rollback (the ONLY rollback path — git does NOT restore DB content)
- Git checkpoint: `120b095` on branch `fix/integrity-batch-phase1`.
- DB snapshot: `C:\Users\nidal\peu-audit-tmp\SNAPSHOT_content_2026-06-24T00-48-10-967Z.json`.
- Content rollback: `cd C:\Users\nidal\peu-audit-tmp && node restore-from-snapshot.mjs SNAPSHOT_content_2026-06-24T00-48-10-967Z.json --write` (re-inserts 1,830 deleted Qs, reverts 3,487 to draft, restores lesson bodies + topic sort_order).
- Code rollback: `git checkout 120b095`.

## "Do now" status (this week)
1. **Founder access — DONE (2026-06-24).** Inserted ONE row into `public.subscriptions` for `nidalqamer01@gmail.com` (user_id `5341a215-7f5e-43af-b3fc-f48c62157153`): `tier='all_access'`, `status='active'`, `current_period_end=null`, `cancel_at_period_end=false` (row id `406ca977-4923-4f61-85f7-6d46fc5332aa`). Verified: paywall `hasAnyAccess`=true AND RLS `has_course_access(4th)`=true → all 227 published lessons + 3,487 questions readable for him; paid surfaces (exam sim, mocks) unlocked. No paywall logic or other user touched. Reverse: delete that subscription row. (Final browser walk is Nidal's, with his own login.)
2. **ALIGNMENT_SPEC.md — see that file** (read-only diagnosis of how the app layer consumes the new content; fix nothing; next week's spec).
3. **PROJECT_STATE.md — this file.**

## Next week (resume plan — do NOT start now)
- **A) CONTENT:** resume cycle 1 on the 109 remaining lessons (pipeline in `peu-audit-tmp\`: `cycle1-body.js`, `inject-cycle1-wave.mjs`, parity-extract/parityfix scripts; read `loopfix-done.json` for the remaining set; **backup first**). Terminate at clean — NO cycle 2. Then a **critical-only** read-only audit (critical = wrong key / safety-factual error / gameable mastery path / broken lesson). Fix critical only. Then two founder docs: `DISTRACTOR_FAIRNESS_SAMPLE.md` (20 Q for human eyeball) + `STUDENT_READY_REPORT.md`.
- **B) APP-LAYER ALIGNMENT** (from ALIGNMENT_SPEC.md): ONE coherent **serial** foundation pass on progress → checkpoints → adaptive engine (most coupled layer — NOT a swarm), then organization (apply remaining reorders + practice-by-paper), then UI polish LAST.

## Governing rules (hold all)
- Content changes are **DRAFT-only + git checkpoint + Supabase snapshot BEFORE any write**. One editor at a time. **Restructure, never regenerate.** Flag-don't-fabricate; source-grounded + exact SOPEEC/ASME terminology + original prose (never reproduce source passages). No slug splits / new lesson rows (founder-gated). No superlatives in shipped copy.
- Do NOT touch engine/auth/paywall/tutor logic blind — **diagnose before changing; most "broken" things are mislabeled, not broken.**
- **STILL OWED before any real/public user** (not done, not optional): RLS on every table + **SERVER-SIDE paywall enforcement** (current paywall is UI-tier only); per-fact **human verification of safety-critical content** (the 3,487 were flipped to `human_verified` by batch authorization, NOT line-by-line safety review).

## Known issue surfaced during diagnosis (logged, NOT fixed)
- **Anon RLS gap:** `lessons_read` + `questions_read` policies (migration 0012) are `to authenticated` only — there is no `anon` read policy. Anon CAN read `courses`/`papers`/`topics` (catalog/SEO tree) but every lesson body + question 404s for logged-out users. So the public lesson reading route (`src/app/(marketing)/courses/[slug]/lessons/[lessonSlug]/page.tsx`) returns "not found" for anon. This is a real RLS/policy gap, NOT data loss and NOT the paywall. A naive "anon SELECT all published lessons" fix would expose the entire paid library — the free/SEO-preview policy needs a free-tier/preview flag. **Design + fix next week.**
