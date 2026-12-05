# Power Eng Academy

Canada's AI-native power-engineering academy — **powerengacademy.com**.
Learn power engineering with an AI instructor built to be the best teacher in the
world, inside an Apple-grade, instrument-panel interface. North-star metric:
verified student **pass rate**.

> **Source of truth:** [`CLAUDE.md`](./CLAUDE.md) (also in `docs/BUILD_BRIEF.md`).
> Visual reference: [`reference/prototype.html`](./reference/prototype.html).
> Module contracts: [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Status — Phase 1 (Foundation & contracts)

Scaffold + schema + shared contracts + design system. **No features yet.**

## Stack

Next.js 14 (App Router) · TypeScript · Tailwind · Supabase (Postgres + Auth +
RLS + pgvector) · Stripe · Anthropic Claude (tutor) · Vitest + Playwright · Vercel.

## Getting started

```bash
nvm use                 # Node 20 (see .nvmrc)
npm install
cp .env.example .env.local   # fill in keys as phases require (Supabase first)
npm run dev                  # http://localhost:3000
```

### Database (Supabase)

```bash
supabase start          # local stack (Docker); or use a hosted project
supabase db reset       # apply supabase/migrations/* + seed.sql
npm run db:types        # regenerate src/lib/supabase/database.types.ts
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `start` | Production build / serve (build also type-checks) |
| `npm run lint` | ESLint (next/core-web-vitals + boundary rules) |
| `npm run typecheck` | `tsc --noEmit` (run after a build so next types exist) |
| `npm run test` / `test:watch` | Vitest unit tests |
| `npm run test:e2e` | Playwright E2E |
| `npm run format` | Prettier |
| `npm run db:types` / `db:reset` / `db:push` | Supabase helpers |

## Project layout

```
src/
  app/            # Next App Router: (marketing) public, (auth), (app) authed
  components/ui/  # design-system primitives (incl. the GaugeDial)
  contracts/      # shared TS types + Zod schemas + constants (source of truth)
  lib/            # env, supabase clients, analytics
  modules/        # feature modules (see src/modules/README.md)
  middleware.ts   # Supabase auth session refresh
supabase/migrations/   # Postgres schema (pgvector + RLS)
tests/                 # Playwright E2E
scripts/               # seed/migration/content tooling; scripts/qa/ = local QA harnesses
content/blog/          # MDX blog posts
content-verification/  # content audit + verification records
docs/                  # specs, plans, state snapshots (index: docs/README.md)
reference/             # prototype.html (visual reference)
public/                # static assets
```

Local-only (gitignored, never committed):

```
course-content/   # source textbooks + SOPEEC material (copyrighted)
workbench/        # question-bank pipelines, competitor screenshots, scratch archive
                  # (see workbench/README.md)
```

## Where the human is required

Supabase / Stripe / Anthropic keys; **verifying all safety-critical content**
(an AI must never ship unverified power-engineering safety facts); approving
brand/legal copy. Power Eng Academy is independent and not affiliated with SOPEEC or
any provincial authority.
