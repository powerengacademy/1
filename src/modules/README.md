# `src/modules/` — feature module boundaries

Phase 1 ships **no features**. This directory documents the strict module
boundaries the Phase 2 parallel agents build into. Each module owns a folder and
**imports shared shapes only from `@/contracts`** and primitives from
`@/components/ui` — never reaching into another module's internals.

| Folder | Agent | Scope (CLAUDE.md §9) |
| --- | --- | --- |
| `design-system/` | A | Complete the component library + HMI shell on top of `@/components/ui` |
| `auth/` | B | Auth, accounts, profiles, onboarding + diagnostic |
| `catalog/` | C | Courses, SOPEEC syllabus tree, lessons |
| `practice/` | D | Adaptive practice, exam simulator, SM-2 review |
| `dashboard/` | E | Mastery dashboard, analytics, study plan, flow engine |
| `payments/` | F | Stripe Checkout/Billing/webhooks, B2B seats |
| `marketing/` | G | Landing, SEO, MDX blog, referral, email |
| `tutor/` | Tutor | The instructor (Phase 3) |

See `docs/ARCHITECTURE.md` for the exact interface contracts each module must honor.
