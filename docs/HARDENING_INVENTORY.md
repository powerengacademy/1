# Hardening Sweep — Inventory & Disjoint Worklist

Phase A coordinating output. Lanes below are **disjoint by directory** so a
parallel swarm has zero file collisions. The **onboarding/diagnostic surface is
OWNED by the `onboarding-redesign` worktree** and is explicitly EXCLUDED from
every lane here.

## Shared building blocks (Phase A — built, green, reuse everywhere)
- `@/components/ui` → `LoadingState`, `EmptyState`, `ErrorState` (≥44px actions, live regions).
- `@/lib/monitoring/report` → `reportError` (client) + `reportServerError` (server).
- Error boundaries: `app/global-error.tsx`, `app/not-found.tsx`, `app/(app)/error.tsx`,
  `app/(app)/loading.tsx`, `app/(marketing)/error.tsx`.
- `@/components/feedback/report-problem` `ReportProblem` + `@/modules/feedback` action +
  `content_reports` table (migration 0013, applied + RLS-verified).

## The standard (every lane works to this)
1. Real **loading / empty / error** states on every route — no white screens. Define behavior for:
   failed fetch, dropped network, missing/null data, declined payment, unauthorized access.
2. Edge/boundary cases: no-progress, nothing-due, all-mastered, invalid input, session expiry
   mid-action, concurrent use, slow connections.
3. A11y + mobile: keyboard operable, focus management, AA contrast, ≥44px targets, small-screen correct.
4. Each end-to-end flow has an E2E asserting the **end state** (not just "renders").
5. `npm run build` + `lint` + `test` + the lane's E2E green before merge.

## Lanes (disjoint)

| Lane | Owns (dirs/files) | Key work | Known-bug items |
| --- | --- | --- | --- |
| **M — Marketing** | `app/(marketing)/**` (landing, pricing, blog, founder) | states; SEO pages render; email/referral failure states | **pricing mobile overflow** |
| **N — Nav/Shell + design-system a11y** | `components/shell/**`, `components/ui/option-button.tsx` | thumb-zone nav; focus | **restore Tutor/Exam/Courses to mobile `BOTTOM_NAV`**; **radiogroup arrow-key nav** in `OptionGroup` |
| **D — Dashboard/Account/Billing** | `app/(app)/{dashboard,account,billing}/**`, `modules/dashboard/**` | empty states (no progress/all-mastered), error/loading, declined-payment + unauthorized | billing decline/return states |
| **L — Learn/Courses/Lessons** | `app/(app)/{courses,curriculum,learn}/**` (NOT onboarding), `modules/catalog/**`, `modules/learning/components/lesson-runner.tsx` | wire `ReportProblem kind="lesson"`; empty catalog; states | lesson loading/empty |
| **P — Practice/Exam/Review/SRS** | `app/(app)/{practice,exam,review}/**`, `modules/practice/**` | wire `ReportProblem kind="question"`; empty/nothing-due states; **fix runner unit tests** for the wired control | **exam-navigator ≥44px targets** |
| **T — Tutor** | `app/(app)/tutor/**`, `modules/tutor/**` | states; offline-coach fallback surfaced; streaming error state | **chat-bubble contrast → AA** |
| **API — Server error monitoring** | `app/api/**` route handlers | wrap handlers with `reportServerError`; correct error status + JSON shape | tutor/stripe/learning route error paths |

### E2E to add (Phase C nets these)
- Mock-exam walk (readiness instrument) — `learn/mock`.
- "Report a problem" submit asserts the queue row (authed).
- Each lane adds/asserts its flow's end state.

### Cross-lane shared files (touch minimally to limit merge conflicts)
- `components/ui/index.ts` (append exports only)
- `vitest.setup.ts` (a `next/navigation` mock may be needed once runners use `usePathname`)
