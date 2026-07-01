# Power Eng Academy — Launch Readiness + Wakeup Checklist

_Autonomous overnight run, 2026-07-01. Prod: powerengacademy.com · Supabase project cewemlneczypgwhzypbh · Vercel project "1" (prj_rEvpC5GknIxYTul6P6dCnHzNnoXt) · GitHub powerengacademy/1._

---

## TL;DR verdict

The product's **money path and access-control core are now launch-grade and fail closed**, the site builds and deploys green, transactional email is wired and ready, and the brand is fully Power Eng Academy. What remains is (a) the structural redesign build (in progress — see the redesign section) and (b) a short list of **founder-only actions that need your live secret keys / dashboard access** — none of which I can do for you. Those are in **THE WAKEUP CHECKLIST** below and should take well under 30 minutes.

---

## What I did tonight (all committed + pushed to main, all deploys green)

### Security + correctness (adversarial audit → fix → verify)
The audit found the access-control core genuinely solid (RLS on all 33 tables, server-side gating on every protected route, the paper-switch invariant, and the free-preview boundary all PASS). The launch-blockers were concentrated in the **money and cost** path. All fixed:

- **P0-1 — Stripe fulfillment could resurrect paid access after cancel/refund.** Fulfillment was idempotent-by-key but NOT monotonic and had no event dedup, so a normal Stripe retry/out-of-order redelivery could re-activate a canceled subscription or a refunded enrollment. Fixed with a `webhook_events` idempotency ledger + `last_event_at` monotonic guards on subscriptions/enrollments (migration 0032, applied to prod + verified). Each event now fulfills at most once, and an older event can never overwrite newer state.
- **P0-2 — rate-limit/AI-cost defense could fail OPEN if the service-role key was missing.** Now `lib/security/rate-limit.ts` fails **closed** (denies) in production when unconfigured, covering every abuse surface (tutor burst, the new atomic tutor-daily backstop, exam-grade, auth throttle, analytics). `env.server` logs a loud alarm (deliberately not a hard throw — that would black out the whole site over one missing env var).
- **P0-3 — rate-limiter RPCs were callable by anon** (could 429-lock a paying user + bloat the counter table). Revoked EXECUTE from anon/authenticated (migration 0033, service_role only). _I explicitly did NOT revoke the RLS predicate helpers the audit also named — I proved on the live DB that revoking a function used inside an RLS policy throws `permission denied` for the querying role and would break every logged-in read. See residual #1._
- **P1 — analytics spoofing:** the public `/api/analytics` bridge now rejects server-authoritative events (checkout_*, signup/signin, tutor_*, pass_reported, …) so a signed-in user can't forge your revenue/acquisition/north-star telemetry.
- **P1 — tutor daily-cap TOCTOU:** added an atomic daily backstop (24h window aligned to 00:00 UTC) so a concurrent burst can't exceed the paid daily cap.
- **P1 — email_subscribers INSERT** could inject an arbitrary victim `user_id`; tightened to `user_id is null or user_id = auth.uid()` (migration 0034). **P1 — weekly-report cron** read via the anon client (would silently email nobody); switched to the service-role client.
- **P3 hardening:** pinned `search_path` on `set_updated_at` + `match_kb_chunks`.

Toolchain green after every batch: `tsc` + `eslint` + **541 vitest tests** + `next build`.

### Infrastructure + integrations (wired as far as possible without your live keys)
- **Vercel:** deploy pipeline confirmed healthy (20+ READY deploys); latest commit builds + serves on powerengacademy.com. Nothing to fix.
- **Resend:** domain powerengacademy.com **verified** (SPF/DKIM/DMARC pass, sending enabled). Built the reusable `sendEmail` primitive and wired the weekly-report cron end-to-end (env-guarded — no-ops safely until the key is set).
- **Cloudflare:** DMARC record live on powerengacademy.com; alt-domain redirects still need the dashboard (API token lacked Rulesets scope — checklist).
- **Supabase:** migrations 0032–0034 applied + verified on prod.
- **Admin account:** `powerengacademy@gmail.com` is the **sole admin**; `nidalqamer01@gmail.com` and `powerengineerpro@gmail.com` are non-privileged `student` (no elevated access). Nothing to change — just log in (checklist).

---

## ⏰ THE WAKEUP CHECKLIST (founder-only — needs your keys/dashboards, <30 min)

Do these in order. Everything else is done.

### 1. Rotate the exposed Resend key (2 min) — do this FIRST
A Resend API key was pasted in our chat earlier and must be considered compromised.
- Resend → **API Keys** → revoke the old key → **Create API Key** (full access) → copy the new one.
- You'll paste it into Vercel in step 2.

### 2. Set Vercel production env vars (10 min)
Vercel → project **1** → Settings → Environment Variables → **Production**. Add/confirm:
- `SUPABASE_SERVICE_ROLE_KEY` — from Supabase → Project Settings → API → `service_role` secret. **Required** (without it, abuse endpoints fail closed/deny and you'll see the env.server alarm in logs). **Verify this is present.**
- `RESEND_API_KEY` — the **new** rotated key from step 1.
- `EMAIL_FROM` — e.g. `Power Eng Academy <chief@powerengacademy.com>`.
- `STRIPE_SECRET_KEY` — `sk_test_…` (TEST mode).
- `STRIPE_WEBHOOK_SECRET` — `whsec_…` (from step 3's webhook).
- `CRON_SECRET` — any strong random string (authorizes the weekly-report cron).
- `ANTHROPIC_API_KEY` — for the Chief (tutor).
- Confirm `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL=https://powerengacademy.com` are set.
- After saving, **redeploy** (Vercel → Deployments → ⋯ → Redeploy) so the new env is picked up.

### 3. Stripe TEST-mode commerce (10 min) — keep the TEST toggle ON
- Create **7 Prices** (CAD) with these EXACT `lookup_key`s (the code resolves by lookup_key and fails closed if missing):
  - `paper_pass_4th` — $399 one-time
  - `paper_pass_3rd` — $449 one-time
  - `practice_monthly` — $149/mo recurring
  - `class_pass_4th` — one-time (Class Pass 4th)
  - `class_pass_3rd` — one-time (Class Pass 3rd)
  - `corporate_seat` — recurring/seat
  - `practice_paper_switch` — $49 one-time
- Create a **webhook endpoint** → URL `https://powerengacademy.com/api/stripe/webhook`, events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`, `charge.dispute.created`. Copy its **Signing secret** → `STRIPE_WEBHOOK_SECRET` (step 2).
- **First test charge:** on /pricing, buy a Paper Pass with test card `4242 4242 4242 4242` (any future expiry, any CVC). Confirm access is granted (you land on /account with access). Then **refund** that charge in Stripe and confirm access is revoked. This end-to-end test validates the whole fixed money path.

### 4. Supabase Auth hardening (5 min)
Supabase → Authentication:
- **SMTP** (recommended): point at Resend so magic-link/reset/OTP emails send branded from powerengacademy.com — host `smtp.resend.com`, port 465, user `resend`, password = a Resend **SMTP** key; sender = your `EMAIL_FROM`.
- **Rate limits:** set email-send + signup limits (this is the authoritative throttle — the app IP-throttle alone can be bypassed by hitting GoTrue directly).
- **Passwords:** enable **Leaked password protection** (HaveIBeenPwned).

### 5. Log into your admin account (1 min)
`powerengacademy@gmail.com` is already the sole admin. Use the login page → magic link (or "forgot password") to get in; then set a password in Account settings. (No credential was minted for you — this is the safe path.)

### 6. Cloudflare alt-domain redirects (3 min)
Cloudflare → the alt domains (powerengineeracademy.com, powerengacademy.ca) → **Rules → Redirect Rules** → 301 to `https://powerengacademy.com/$1` (my API token lacked the scope to do this).

### Before you turn ON the weekly-report cron (not launch-blocking)
- Build a **tokenized `/unsubscribe`** route — the weekly email links to it (CASL). The cron is currently guarded off until `RESEND_API_KEY` + `CRON_SECRET` are set, so there's no live dead link today.

---

## Accepted residuals (documented, non-blocking — no live content/money/access leak)

1. **Authz-oracle (low):** `is_admin(uuid)` / `has_topic_access(uuid,uuid)` etc. remain callable via PostgREST RPC and return a boolean about arbitrary UUIDs. They CANNOT be revoked without breaking RLS (empirically proven on the live DB — functions used inside a policy have EXECUTE checked against the querying role). It's a minor info-disclosure, not a content/money hole.
2. **exam-grade entitlement is coarse** (`loadAnyAccess` + client courseId) but currently backstopped by RLS returning zero unowned rows in prod — no live leak. Per-paper tightening is a defense-in-depth follow-up.
3. **Free-preview invariants** are data-convention, not policy-enforced. Anon gets exactly one preview lesson/paper and zero questions today; adding an `is_free` flag + sync trigger is hardening.
4. **profiles.target_paper is client-settable** — cosmetic (only moves the view pointer; no other paper's progress/mastery is mutated; all gated reads still call loadAccessForPaper).
5. **Practice paper-switch replay:** the dedup ledger covers the common replay; an extreme failed-then-reordered switch could mis-point focus (self-correctable, no access escalation).

---

## Redesign status
_(Structural/layout/coherence/mobile redesign — see the next section, appended after the build.)_
