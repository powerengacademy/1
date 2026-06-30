# Launch Gates — Power Engineer Pro

The checklist that must be true before the public site is live and taking real money.
Code is green (tsc / lint / tests / build); these are the **operational + content + safety**
gates that only the founder can clear.

---

## How to access the admin site

`/admin` is hard-gated to `profiles.role = 'admin'` (a non-admin gets a 404, and the
0023/0024 triggers stop anyone from self-promoting).

1. **Sign up** a normal account with your email.
2. **Mint the first admin** (service-role, bypasses the trigger):
   ```
   node scripts/make-admin.mjs you@example.com
   ```
   (or in the Supabase SQL editor: `update public.profiles set role='admin' where id =
   (select id from auth.users where email='you@example.com');`)
3. Open **`/admin`** directly, or use the account menu → **Admin**.

The admin dashboard shows revenue/MRR, the verified pass rate, the funnel, tutor cost,
content-verification counts, and the **Emergency stop**.

## Emergency stop (kill switch)

On `/admin`, the **Emergency stop** card takes the public site offline **instantly**
(no redeploy):
- **Take the site offline** → the public sees a 503 maintenance page. You keep access
  via `/login` → `/admin` (both stay reachable) and can bring it back any time.
- **Bypass password (optional)** → turns the lock into a private password wall (visitors
  who know the password get in). Requires `SITE_LOCK_SECRET` set in the environment.
- Leave the password blank for a **hard maintenance** page for everyone but admins.

Fail-safe: a database read error never locks the site by accident (fails open).

---

## Pre-launch gates (founder)

### 1. Database — apply all migrations
Apply `supabase/migrations/0001` … **`0028`** to the production database (the live DB
ref is in `.env.local`). Notably:
- **0027** — locks `pass_reports.verified` to admins (north-star integrity).
- **0028** — the emergency-stop `site_settings` table.
Then regenerate `database.types.ts` from the live schema (`npm run db:types`).

### 2. Stripe — create 6 Prices (test mode first)
Create a Price for each, with the **exact** `lookup_key`:

| lookup_key | type | CAD |
|---|---|---|
| `paper_pass_4th` | one-time | 399 |
| `paper_pass_3rd` | one-time | 449 |
| `class_pass_4th` | one-time | 699 |
| `class_pass_3rd` | one-time | 1,499 |
| `practice_monthly` | recurring / month | 149 |
| `corporate_seat` | recurring / year | (per seat) |

Set the webhook endpoint to `/api/stripe/webhook` (events: `checkout.session.completed`,
`checkout.session.async_payment_succeeded`, `customer.subscription.*`, `charge.refunded`,
`charge.dispute.created`). Walk the funnel with a **100%-off promo code** in TEST mode
before going live.

### 3. Environment
- `NEXT_PUBLIC_SITE_URL=https://powerengineerpro.ca`
- Supabase URL + anon + **service-role** keys; `ANTHROPIC_API_KEY`; Stripe pub/secret/webhook.
- **`ALLOW_DRAFT_CONTENT` OFF (unset) in production** — on, it bypasses the lesson paywall.
- `SITE_LOCK_SECRET` (for the emergency-stop password wall).
- Embeddings key (`OPENAI_API_KEY` or `VOYAGE_API_KEY`) only when grounding the tutor RAG.

### 4. Content + safety (the big one)
- **Safety sign-off**: the 3,487 questions + 227 lessons went through a deep AI QA
  pipeline (0 wrong answer keys after the source-fidelity pass), but **final
  safety-critical verification is the founder's** (you are the certified PE; CLAUDE.md
  §11/§13). Use the admin content-verification view + the source-grounded audit
  (`docs/CONTENT_AUDIT_PLAN.md`) to clear the deferred residue before launch.
- The 1,000-row serving cap is fixed, so all objectives now serve their own questions.

### 5. Marketing honesty / legal (founder decisions)
- The **"100% pass rate"** stat has no sample size yet — drive it from `pass_reports`
  or soften the copy until there is a credible verified N (misleading-ad risk).
- Confirm the **"team of engineers / 1st-class reviewer"** claims are literally true.
- Re-verify `EXTERNAL_REFERENCE_FEES` (PanGlobal / ABSA) and bump `verifiedOn`.
- Legal entity + GST + ToS/Privacy + privacy@ mailbox + the pass-guarantee terms.

### 6. Definition of done
WCAG 2.1 AA · Core Web Vitals green (compress the hero video) · RLS verified · payments
tested in Stripe test mode · the flow engine always returns a sensible next action ·
nothing safety-critical ships unverified.
