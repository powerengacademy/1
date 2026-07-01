# Founder action log — items only you can clear

Logged per the guardrails (don't auto-fix safety controls / content; surface them).
Dated 2026-06-22.

## ✅ 1. Content verification — RESOLVED 2026-06-22
Founder authorized + confirmed the scope; promoted the reviewed 4th + 3rd class bank
in the live DB: **227 lessons → published**, **1,830 questions → human_verified +
published** (4th: 107 lessons / 850 q; 3rd: 120 lessons / 980 q). Verified on the real
RLS path (anon key + entitled user JWT, not service role): entitled student sees
850/980 questions + 227 lessons; an unentitled user sees 0 (paywall intact). Real
students on the production RLS/verified path now receive content. Original finding
below for the record.

### (original) Content was unverified in the live DB — production = empty app
The live Supabase project has **0 published lessons** (all 227 are `draft`) and
**0 human-verified questions** (all 1,830 are `verification_status='draft'`), and
**0 kb_chunks** (tutor RAG empty). The content gate (`resolveContentGate`) correctly
refuses unverified content in production, so **a real student on the prod path
would receive nothing** — empty lessons, empty practice, empty tutor grounding.
Everything renders locally only because `ALLOW_DRAFT_CONTENT=true` in `.env.local`.

- The brief states "content is verified=true and LOCKED" — the DB contradicts this.
- Promoting `draft → published` / `human_verified` is **your non-delegable safety
  review** (CLAUDE.md §4.4/§11/§13). I did **not** auto-promote anything.
- Until this is done, Phase C's goal ("prove real students receive content on the
  RLS/verified path, not founder-preview") proves the opposite. The hardening/UI
  work is real and valuable regardless, but the app is not student-ready without it.

## 🟠 2. Email confirmation is ON — "Start free" can't start immediately
`mailer_autoconfirm: false` on the project. So signup returns a "check your email"
message with no session; a new user cannot reach class selection until they confirm.
This is a likely source of perceived "nothing happens" at signup. Decide one of:
auto-confirm, magic-link/OTP onboarding, or a clear "confirm your email" interstitial.
(Not changed — it's an auth/config decision.)

## 🟠 3. E2E user has no entitlement
`e2e@powerengacademy.test` has 0 enrollments / 0 subscriptions, so it can't exercise the
real paywalled content path. Phase C needs a seeded entitlement (Level Pass or
All-Access) for that user to prove the verified/RLS path once content is published.

## 🟡 4. Auth-layer change shipped this session — please review
Commit `e8b9e8e` changed the session plumbing to kill the `refresh_token_already_used`
flood + zombie sessions. It does **not** touch JWT signature validation (RLS still
validates server-side), but it is auth-adjacent, so flagging for your review:
- data client → static bearer (no refresh token; can't poison)
- middleware → clears *definitively* dead sessions (already-used/revoked) → `/login`
- signout route → uses the cookie-writing client so logout actually clears
- deleted dead `src/lib/supabase/middleware.ts` (`updateSession` footgun)
Verified: 20/20 E2E + 321 unit green; isolated RLS probes pass; you confirmed login works.

## 🟡 5. Mock-exam grading is slow (perf, not correctness)
Grading a full 100-question mock takes ~20-25s because the grade route
(`src/app/api/learning/mock-exam/grade/route.ts`) persists a review card per missed
answer with a **sequential** `await intakeReviewCard(...)` in a loop (and a mastery
upsert), all before returning the result. Functionally correct + best-effort
(wrapped in try/catch), but a real student who misses many questions waits too long.
Low-risk fix later: batch the review-card intake / parallelize the per-question
writes, or return the result before persisting. Left untouched here (engine path,
per guardrails) — surfaced via the now-entitled E2E mock walk.

## 🟠 6. Tutor grounding — KB is empty; PanGlobal is a do-NOT-copy line
The tutor grounds in the CURRENT lesson body + the learner's mastery (adaptive,
pedagogical — working). But the RAG knowledge base `kb_chunks` is EMPTY (0 rows), so
it is not yet "comprehensive" across the curriculum — it can't retrieve from your
other lessons/references. **To make it comprehensive, seed `kb_chunks` with your
verified ORIGINAL content** (the Phase-4 RAG ingest). Until then it teaches from the
current lesson + Claude's general knowledge and DEFERS on exact figures (safe).

**⚠️ IP line — do NOT reference/ingest the PanGlobal textbooks.** They are copyrighted
commercial material; reproducing them (or putting their text in `kb_chunks`) is
infringement and contradicts the "100% original content" positioning (CLAUDE.md §13).
The tutor teaches the same SOPEEC concepts/standards from YOUR original content and
cites the SOPEEC syllabus — never PanGlobal's wording.

## 🟠 7. Content (for the verification pass): thin banks + answer_index skew
Surfaced while root-causing the "100% mastered" report (the code is fixed; these are
DATA issues, untouched per guardrails):
- **answer_index is skewed to option B**: of 1000 sampled questions, 62% sit at
  index 1 (option B) — **75% in 4th class** (302/402). The keying is valid (option B
  is genuinely correct per the explanations), but the position is predictable
  (gameable: "always pick B") and signals the generator didn't randomize the correct
  slot. The content pass should shuffle correct-answer positions (and re-verify).
- **Thin question banks**: many objectives have so few questions that the lesson
  flow floors the mastery check to a SINGLE question (`nMastery = 1`). One question
  is too weak to gate mastery. The completion no longer over-claims off it (fixed),
  but objectives need enough verified questions (~10-12) for a real ≥2-question check.

## No safety-control bugs found to fix
The content gate, paywall/entitlement enforcement, and JWT validation were reviewed
and left intact. No issues requiring a safety-control change were found beyond the
above (which are config/content decisions, not code defects).
